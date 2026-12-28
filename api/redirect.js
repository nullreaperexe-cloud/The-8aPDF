import '../shared/title-clarity.js';
import '../shared/pdf-title-routes.js';
import {loadPublicMaterials} from '../shared/public-study-index.js';
import {staticPdfUrl} from '../shared/static-pdf-urls.js';
import {SHORT_LINK_SNAPSHOT} from '../public-catalogue-snapshot.mjs';
const routes=globalThis.__8apdfPdfRoutes;
import {get} from '@vercel/blob';
const EDGE='https://xudhjwojgxblbsebkzso.supabase.co/functions/v1/apdf_short_links';
const ROOT='short-links/v1/';
const VALID=/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;
function safeURL(value){
 try{
  const url=new URL(String(value||''));
  if(url.protocol!=='https:'||!url.hostname.includes('.')||url.username||url.password)return null;
  return url.toString();
 }catch{return null}
}
async function fromSupabase(slug){
 let response;
 try{
  response=await fetch(EDGE,{
   method:'POST',headers:{'Content-Type':'application/json'},
   body:JSON.stringify({action:'resolve',slug}),
   cache:'no-store',signal:AbortSignal.timeout(12000)
  });
 }catch{return {status:503,url:null}}
 if(response.status!==200)return {status:response.status,url:null};
 try{
  const data=await response.json();
  return {status:200,url:data.slug===slug?safeURL(data.url):null,title:data.title,documentId:data.documentId};
 }catch{return {status:503,url:null}}
}
async function fromOldBlob(slug){
 if(!process.env.BLOB_READ_WRITE_TOKEN)return null;
 for(const access of ['private','public']){
  try{
   const item=await get(ROOT+slug+'.json',{access});
   if(item?.statusCode!==200||!item.stream)continue;
   const record=JSON.parse(await new Response(item.stream).text());
   if(record.slug===slug){
    const url=safeURL(record.url);
    if(url)return {url,title:record.title,documentId:record.documentId};
   }
  }catch{/* Keep old slugs recoverable if the original Blob connection returns. */}
 }
 return null;
}
export async function resolveShortLink(slug){
 if(!VALID.test(slug)||slug.includes('--'))return {status:404,url:null};
 const historic=await fromOldBlob(slug);
 if(historic)return {status:200,...historic,url:staticPdfUrl(historic.url)};
 const current=await fromSupabase(slug);
 if(current.url)return {...current,url:staticPdfUrl(current.url)};
 // A 404 is authoritative, never resurrect an intentionally removed alias.
 if(current.status===402||current.status>=500||current.status===429){
  const cached=Object.hasOwn(SHORT_LINK_SNAPSHOT,slug)?SHORT_LINK_SNAPSHOT[slug]:null;
  if(cached)return {status:200,...cached,stale:true};
 }
 return current;
}
export async function resolvePdfLink(path,{load=loadPublicMaterials,alias=resolveShortLink}={}){
 const name=routes.route(path);
 if(!name)return {status:404};
 let rows;
 try{rows=await load()}catch{if(!routes.shortValid(name))return {status:503}}
 let item=routes.build(rows||[]).bySlug.get(name);
 if(!item&&name.includes('--pdf-')){try{const id=Buffer.from(name.split('--pdf-').pop(),'base64url').toString('utf8');item=rows?.find(x=>x.published!==false&&String(x.id)===id&&x.pdf_url)}catch{}}
 if(item)return {status:200,item:{id:String(item.id),title:globalThis.__8apdfTitleClarity.display(item),pdfUrl:item.pdf_url||item.pdfUrl}};
 if(routes.shortValid(name)){
  const result=await alias(name);
  if(result.url)return {status:200,item:{id:String(result.documentId||''),title:result.title||'School PDF',pdfUrl:result.url}};
  if(result.status!==404||!rows)return {status:503};
 }
 return {status:rows?404:503};
}
export default async function handler(req,res){
 if(req.method!=='GET'&&req.method!=='HEAD'){
  res.setHeader('Allow','GET, HEAD');return res.status(405).end();
 }
 if(typeof req.query.path==='string'){
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
  if(req.query.path.length>3000)return res.status(400).json({error:'Invalid link'});
  try{const result=await resolvePdfLink(req.query.path);if(req.method==='HEAD')return res.status(result.status).end();return res.status(result.status).json(result.item?{item:result.item}:{error:result.status===404?'PDF not found':'PDF temporarily unavailable'})}catch{return res.status(503).json({error:'PDF temporarily unavailable'})}
 }
 const slug=typeof req.query.slug==='string'?req.query.slug.trim().toLowerCase():'';
 if(!VALID.test(slug)||slug.includes('--'))return res.status(404).send('8aPDF short link not found.');
 // A historical alias must retain its original target if its old Blob
 // store is reconnected: never silently hijack an already-shared old URL.
 const record=await resolveShortLink(slug);
 const url=record.url;
 if(!url){
  if(record.status!==404)return res.status(503).send('Short link is temporarily unavailable. Try again later.');
  return res.status(404).send('8aPDF short link not found.');
 }
 res.setHeader('Cache-Control','no-store, max-age=0');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method==='HEAD')return res.status(200).end();
 return res.status(200).json({slug,url,title:record.title||'School PDF',documentId:record.documentId||null});
}
