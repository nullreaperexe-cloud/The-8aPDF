/* Stage browser assets only; Vercel builds /api functions from source separately. */
import { readdir, mkdir, copyFile, rm, lstat } from 'node:fs/promises';
import { join, extname } from 'node:path';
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
