import '../shared/title-clarity.js';
import '../shared/pdf-title-routes.js';
import {fetchAllStudyMaterials} from '../supabase-materials.js';
import {resolveShortLink} from './redirect.js';
const routes=globalThis.__8apdfPdfRoutes;
export async function resolvePdfLink(path,{load=fetchAllStudyMaterials,alias=resolveShortLink}={}){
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
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='GET'&&req.method!=='HEAD'){res.setHeader('Allow','GET, HEAD');return res.status(405).end()}
 const path=typeof req.query.path==='string'?req.query.path:'';
 if(path.length>3000)return res.status(400).json({error:'Invalid link'});
 try{const result=await resolvePdfLink(path);if(req.method==='HEAD')return res.status(result.status).end();return res.status(result.status).json(result.item?{item:result.item}:{error:result.status===404?'PDF not found':'PDF temporarily unavailable'})}catch{return res.status(503).json({error:'PDF temporarily unavailable'})}
}
