/* Build-only critical CSS and minification. Never delete dynamic selectors. */
import Beasties from 'beasties';
import { transform } from 'lightningcss';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const root=process.cwd(),file=resolve(root,'index.html');
let output=await readFile(file,'utf8');
const targets=new Set(['/performance-home.css','/features/study-chat.css','/features/ai/composer-polish.css','/features/feature-controls.css','/music-launch.css']);
const headEnd=output.indexOf('</head>');
const rootTag=output.match(/<html\b[^>]*>/i)?.[0];
const body=output.match(/<body\b[^>]*>[\s\S]*<\/body>/i)?.[0]?.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
if(!rootTag||!body||headEnd<0)throw Error('Cannot identify app document');
const tags=[...output.slice(0,headEnd).matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]);
const cssPaths=new Set(tags.map(tag=>tag.match(/\bhref=["'](\/[^"'?]+\.css)(?:\?[^"']*)?["']/i)?.[1]).filter(Boolean));
let saved=0,processed=0;
for(const path of cssPaths){
 const filename=resolve(root,'.'+path);
 const css=await readFile(filename);
 try{
  const result=transform({filename,code:css,minify:true,errorRecovery:false});
  if(result.code.length<css.length){await writeFile(filename,result.code);saved+=css.length-result.code.length;}
 }catch(error){console.warn('[performance] unchanged CSS',path,error.message)}
}
console.log('[performance] Lightning CSS raw bytes saved:',saved);
// Homepage already requests Space Grotesk asynchronously. Remove only its duplicate
// blocking @import in a generated homepage-specific copy; keep other routes intact.
const generated=[];
async function asset(css){
 const hash=createHash('sha256').update(css).digest('hex').slice(0,16);
 const path='/features/performance/css-'+hash+'.css';
 await mkdir(resolve(root,'features/performance'),{recursive:true});
 await writeFile(resolve(root,'.'+path),css);generated.push(path);return path;
}
const fontPath='/site-unified-font.css';
const font=await readFile(resolve(root,'.'+fontPath),'utf8');
const fontLocal=font.replace(/@import\s+(?:url\()?["']?https:\/\/fonts\.googleapis\.com\/css2[^;]+;/i,'');
if(fontLocal!==font){
 const path=await asset(fontLocal);
 output=output.replace(/href="\/site-unified-font\.css\?v=[^"]+"/,'href="'+path+'"');
}
// Preserve exact stylesheet cascade: defer only rules identified as noncritical,
// leave full stylesheet unchanged at the same position and retain noscript fallback.
for(const tag of tags){
 const href=tag.match(/\bhref=["']([^"']+)["']/i)?.[1],path=href?.split('?')[0];
 if(!targets.has(path)||!(/\brel=["']stylesheet["']/i.test(tag))||/\bmedia=|\bonload=/.test(tag)||!output.includes(tag))continue;
 // A matching noscript fallback in source is not an independent screen sheet.
 if(path==='/performance-home.css'&&!tag.includes('id="8apdf-home-style-bundle"'))continue;
 const css=await readFile(resolve(root,'.'+path),'utf8');
 try{
  const beasties=new Beasties({path:root,publicPath:'/',remote:false,pruneSource:false,reduceInlineStyles:false,mergeStylesheets:false,preload:'media',noscriptFallback:true,inlineFonts:false,preloadFonts:false,compress:true,logLevel:'warn',allowRules:path==='/performance-home.css'?[/\.pdf-card\b/,/\.notice-card\b/,/#pdfGrid\b/,/#announcementGrid\b/,/#limitedAura\b/,/#studioSidebar\b/,/#nameModal\b/,/#welcomeScreen\b/,/\[data-tone=/,/\[data-theme=/]:[]});
  const probe='<!doctype html>'+rootTag+'<head><link rel="stylesheet" href="'+path+'"></head>'+body+'</html>';
  const result=await beasties.process(probe);
  const resultHead=result.slice(0,result.indexOf('</head>'));
  const critical=[...resultHead.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n');
  const bytes=gzipSync(critical).length,size=gzipSync(css).length;
  if(bytes>=size*.80||/<\/style/i.test(critical)||/@import/i.test(critical)||(path==='/performance-home.css'&&!critical)){console.log('[performance] retaining blocking stylesheet',path,bytes,'/',size);continue;}
  const replacement=(critical?'<style data-8apdf-critical="'+path+'">'+critical+'</style>':'')+
   tag.replace(/\s*\/?>$/,' media="print" onload="this.media=\'all\'">')+'<noscript>'+tag+'</noscript>';
  output=output.replace(tag,replacement);processed++;
  console.log('[performance] Beasties',path,bytes,'critical gzip /',size,'full gzip bytes');
 }catch(error){console.warn('[performance] preserving original stylesheet',path,error.message);}
}
// Bundle adjacent blocking local stylesheets only; never move rules across inline
// style/script tags, async links, IDs or external URLs. Keep original files for other routes.
const head=output.slice(0,output.indexOf('</head>'));
const runs=[...head.matchAll(/(?:<link\b[^>]*>\s*){2,}/gi)];
let bundled=0;
for(const run of runs.reverse()){
 const links=[...run[0].matchAll(/<link\b[^>]*>/gi)];
 let group=[];
 async function flush(){
  if(group.length<2){group=[];return;}
  const parts=await Promise.all(group.map(x=>readFile(resolve(root,'.'+x.path),'utf8')));
  if(parts.some(css=>/@import\b|@charset\b|url\(\s*["']?(?!\/|https?:|data:)[^"')]/i.test(css))){group=[];return;}
  const path=await asset(parts.join('\n'));
  const start=run.index+group[0].index,end=run.index+group.at(-1).index+group.at(-1).tag.length;
  // Store replacements and apply in reverse order to preserve original offsets.
  replacements.push({start,end,tag:'<link rel="stylesheet" href="'+path+'">'});
  bundled+=group.length-1;group=[];
 }
 const replacements=[];
 for(const link of links){
  const tag=link[0],path=tag.match(/\bhref=["'](\/[^"'?]+\.css)(?:\?[^"']*)?["']/i)?.[1];
  if(path&&/\brel=["']stylesheet["']/i.test(tag)&&!/\b(?:id|media|onload|integrity)=/.test(tag))group.push({tag,path,index:link.index});
  else await flush();
 }
 await flush();
 for(const item of replacements.reverse())output=output.slice(0,item.start)+item.tag+output.slice(item.end);
}
await writeFile(file,output);
if(generated.length){
 const swFile=resolve(root,'sw.js'),sw=await readFile(swFile,'utf8');
 // Generated content-hashed styles are available offline and can be reused without a network wait.
 const next=sw.replace('const ASSETS=[','const ASSETS=['+generated.map(x=>JSON.stringify(x)).join(',')+',');
 if(next===sw)throw Error('Unable to register generated stylesheets in offline manifest');
 await writeFile(swFile,next);
}
console.log('[performance] deferred',processed,'stylesheets; merged',bundled,'blocking requests; generated',generated.length,'assets');
