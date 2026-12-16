/* Build-time critical CSS only. Keep the checked-in app and all dynamic CSS intact. */
import Beasties from 'beasties';
import { readFile,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const root=process.cwd(),file=resolve(root,'index.html');
const source=await readFile(file,'utf8');
const targets=new Set(['/features/study-chat.css','/features/ai/composer-polish.css','/features/feature-controls.css','/music-launch.css']);
const headEnd=source.indexOf('</head>');
const rootTag=source.match(/<html\b[^>]*>/i)?.[0];
const body=source.match(/<body\b[^>]*>[\s\S]*<\/body>/i)?.[0]?.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
if(!rootTag||!body||headEnd<0)throw Error('Cannot identify app document');
let output=source,processed=0,criticalBytes=0,externalBytes=0;
const tags=[...source.slice(0,headEnd).matchAll(/<link\b[^>]*>/gi)].map(m=>m[0]);
for(const tag of tags){
 const href=tag.match(/\bhref=["']([^"']+)["']/i)?.[1];
 const path=href?.split('?')[0];
 if(!targets.has(path)||!(/\brel=["']stylesheet["']/i.test(tag))||/\bmedia=|\bonload=/.test(tag))continue;
 const css=await readFile(resolve(root,'.'+path),'utf8');
 const beasties=new Beasties({path:root,publicPath:'/',remote:false,pruneSource:false,reduceInlineStyles:false,mergeStylesheets:false,preload:'media',noscriptFallback:true,inlineFonts:false,preloadFonts:false,compress:true,logLevel:'warn'});
 try{
  // Process a disposable DOM; do not serialize the original app HTML or inline JS.
  // Preserve the complete external stylesheet at its original cascade position.
  const probe='<!doctype html>'+rootTag+'<head><link rel="stylesheet" href="'+path+'"></head>'+body+'</html>';
  const result=await beasties.process(probe);
  const resultHead=result.slice(0,result.indexOf('</head>'));
  const critical=[...resultHead.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map(m=>m[1]).join('\n');
  const bytes=Buffer.byteLength(critical),size=Buffer.byteLength(css);
  if(bytes>=size*.85||/<\/style/i.test(critical)){console.log('[performance] retaining blocking stylesheet',path);continue;}
  const replacement=(critical?'<style data-8apdf-critical="'+path+'">'+critical+'</style>':'')+
   tag.replace(/>$/,' media="print" onload="this.media=\'all\'">')+'<noscript>'+tag+'</noscript>';
  output=output.replace(tag,replacement);processed++;criticalBytes+=bytes;externalBytes+=size;
  console.log('[performance] Beasties',path,bytes,'critical /',size,'external bytes');
 }catch(error){console.warn('[performance] preserving original stylesheet',path,error.message);}
}
if(processed){await writeFile(file,output);}
console.log('[performance] deferred',processed,'stylesheets;',criticalBytes,'critical bytes;',externalBytes,'external bytes retained');
