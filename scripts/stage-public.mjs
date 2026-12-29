/* Stage browser assets only; Vercel builds /api functions from source separately. */
import { readdir, mkdir, copyFile, rm, lstat, readFile, writeFile, cp } from 'node:fs/promises';
import { join, extname } from 'node:path';
// Keep Deno source out of the Vercel Node bundle. Only a boolean is staged server-side.
try{
 const edge=await readFile('supabase/functions/admin-command/index.ts','utf8');
 await writeFile('api/_orb-build.json',JSON.stringify({edgeGuard:edge.includes('[EGRESS_GUARD] Direct Supabase PDF upload blocked')}));
}catch{console.warn('[health] upload guard source unavailable')}
const out='public';
const dirs=new Set(['assets','features','shared','admin','chat','music-library','data','HTML CODE']);
const ext=new Set(['.html','.css','.js','.mjs','.json','.webmanifest','.png','.webp','.jpg','.jpeg','.gif','.svg','.ico','.woff','.woff2','.ttf','.otf','.mp3','.ogg','.wav','.m4a','.aac','.mp4','.webm','.avif','.pdf','.xml','.txt']);
const rootExt=new Set([...ext].filter(x=>!['.json','.txt','.mjs'].includes(x)));
let count=0;
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
async function copy(path){
 const stat=await lstat(path);if(stat.isSymbolicLink())return;
 if(stat.isDirectory()){await mkdir(join(out,path),{recursive:true});for(const item of await readdir(path))if(!item.startsWith('.'))await copy(join(path,item));return;}
 if(!stat.isFile()||!ext.has(extname(path).toLowerCase()))return;
 await copyFile(path,join(out,path));count++;
}
for(const item of await readdir('.',{withFileTypes:true})){
 if(item.isDirectory()&&dirs.has(item.name))await copy(item.name);
 else if(item.isFile()&&(rootExt.has(extname(item.name).toLowerCase())||item.name==='robots.txt'))await copy(item.name);
}
for(const path of ['index.html','sw.js','features/aura-local-runtime.js','admin.html','admin/admin.bundle.js','data/school-calendar.json'])await lstat(join(out,path));
console.log('[performance] staged',count,'public browser assets; server sources excluded');

// Discover final versioned browser assets from the public HTML files at build time.
// Never precache private admin or chat pages, API data, or arbitrary external URLs.
const publicPages=['pdf-reader.html','index.html','about.html','mocktest.html','pdf-explorer.html','school-calendar.html','exam-hub.html','school-inbox.html','messages.html','music-player.html','HTML CODE.HTML','pdf.html','tasks.html','settings.html','chatbot.html','features/limited-aura.html'];
const discovered=new Set();
for(const page of publicPages){
 const html=await readFile(join(out,page),'utf8');
 for(const match of html.matchAll(/<(?:link|script|img)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)){
  try{
   const url=new URL(match[1].replace(/&amp;/g,'&'),'https://offline.invalid/'+page);
   if(url.origin!=='https://offline.invalid'||!/\.(?:css|js|png|webp|svg|ico|woff2?|json|webmanifest)$/i.test(url.pathname)||/^\/(?:admin|chat|api)\b/.test(url.pathname))continue;
   if(!(await lstat(join(out,decodeURIComponent(url.pathname).slice(1)))).isFile())continue;
   discovered.add(url.pathname+url.search);
  }catch{}
 }
}
for(const path of ['/data/school-calendar-days.json','/shared/school-calendar-core.js','/shared/school-inbox.js','/features/legacy-music-panel.js?v=1','/assets/study-landscape-light.webp']){
 try{if((await lstat(join(out,path.split('?')[0].slice(1)))).isFile())discovered.add(path)}catch{}
}
// Self-host a pinned PDF.js legacy browser build, with all offline decoder/font assets.
const pdfSource='node_modules/pdfjs-dist',pdfDest='assets/pdfjs-5.4.149';
await mkdir(join(out,pdfDest),{recursive:true});
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs'])await copyFile(join(pdfSource,'legacy/build',file),join(out,pdfDest,file));
await copyFile(join(pdfSource,'LICENSE'),join(out,pdfDest,'LICENSE'));
for(const folder of ['cmaps','standard_fonts','wasm','iccs']){
 try{await lstat(join(pdfSource,folder))}catch{if(folder==='iccs')continue;throw Error('Missing PDF.js '+folder)}
 await cp(join(pdfSource,folder),join(out,pdfDest,folder),{recursive:true});
}
async function discoverPdfAssets(dir){
 for(const item of await readdir(join(out,dir),{withFileTypes:true})){
  const path=join(dir,item.name);
  if(item.isDirectory())await discoverPdfAssets(path);
  else if(!/LICENSE|README|\.map$/i.test(item.name))discovered.add('/'+path.split('\\').join('/'));
 }
}
await discoverPdfAssets(pdfDest);
console.log('[offline] self-hosted PDF.js 5.4.149 with worker, fonts and decoders');
const workerPath=join(out,'sw.js'),worker=await readFile(workerPath,'utf8');
await writeFile(workerPath,worker.replace('const ASSETS=[','const ASSETS=['+[...discovered].map(JSON.stringify).join(',')+','));
console.log('[offline] discovered',discovered.size,'public dependencies');

// Fresh anonymous public snapshots, generated during deployment only. A failed
// Supabase read never blocks deployment or overwrites a production database.
const {loadPublicMaterials,loadPublicAnnouncements}=await import('../shared/public-study-index.js');
await Promise.all([['materials',loadPublicMaterials],['announcements',loadPublicAnnouncements]].map(async ([kind,load])=>{
 try{
  const items=await load();
  await writeFile(join(out,'data','public-'+kind+'-index.json'),JSON.stringify({items,generatedAt:items.generatedAt||new Date().toISOString(),stale:Boolean(items.stale)}));
  console.log('[public-index]',kind,items.length,'published records',items.stale?'(verified fallback)':'(fresh)');
 }catch{console.warn('[public-index]',kind,'unavailable; runtime cache/device fallback will be used')}
}));
