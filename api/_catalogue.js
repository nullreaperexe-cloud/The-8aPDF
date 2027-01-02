/* Shared JSON API helpers. Both collections now use the dedicated 8aPDF Supabase project. */
import {timingSafeEqual} from 'node:crypto';
import {supabaseMaterialsHandler} from './_supabase_materials.js';
import {supabaseAnnouncementsHandler} from './_supabase_announcements.js';
import {PUBLIC_SNAPSHOTS} from '../public-catalogue-snapshot.mjs';

export const collections={materials:'study_materials',announcements:'announcements'};
export function reply(res,status,obj){
 res.statusCode=status;
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.end(JSON.stringify(obj,null,2)+'\n');
}
export function auth(req){
 const expected=process.env.ADMIN_API_TOKEN||'';
 const supplied=String(req.headers?.authorization||'').replace(/^Bearer\s+/i,'')||String(req.headers?.['x-admin-token']||'');
 if(!expected||!supplied)return false;
 const a=Buffer.from(expected),b=Buffer.from(supplied);
 return a.length===b.length&&timingSafeEqual(a,b);
}
const banned=/^(?:password|secret|private.?key|access.?token|auth(?:orization)?|credential|api.?key)$/i;
export function clean(value){
 if(value===null||value===undefined)return value;
 if(typeof value?.toDate==='function')return value.toDate().toISOString();
 if(value instanceof Date)return value.toISOString();
 if(Array.isArray(value))return value.map(clean);
 if(typeof value==='object'){
  const out={};for(const [k,v] of Object.entries(value))if(!banned.test(k))out[k]=clean(v);
  return out;
 }
 return value;
}
export function parseBody(req){
 let value=req.body;
 if(typeof value==='string'){
  if(value.length>100000)throw Object.assign(new Error('Request too large'),{status:413});
  try{value=JSON.parse(value)}catch{throw Object.assign(new Error('Invalid JSON body'),{status:400})}
 }
 if(!value||typeof value!=='object'||Array.isArray(value))throw Object.assign(new Error('JSON object required'),{status:400});
 if(JSON.stringify(value).length>100000)throw Object.assign(new Error('Request too large'),{status:413});
 if(Object.keys(value).some(k=>['id','__proto__','constructor','prototype'].includes(k)))throw Object.assign(new Error('Invalid record fields'),{status:400});
 return value;
}
export function validation(res,e){
 return reply(res,e.status||400,{success:false,error:{code:e.status===413?'PAYLOAD_TOO_LARGE':'VALIDATION_ERROR',message:e.message}});
}
// Keep anonymous read-only routes available during an egress quota outage.
// Use the existing reviewed public snapshot, never privileged or raw records.
// Missing snapshot IDs must not be reported as definitively deleted.
export function quotaFallback(req,res,kind,id,error,size,offset){
 const method=req.method||'GET';
 if(method!=='GET'||req.headers?.authorization||req.headers?.['x-admin-token']||
    !/\bHTTP 402\b/.test(String(error?.message||'')))return false;
 const snapshot=PUBLIC_SNAPSHOTS[kind];
 if(!snapshot?.items?.length)return false;
 const stale={stale:true,generatedAt:snapshot.generatedAt,backupSource:'public_snapshot'};
 if(id){
  const row=snapshot.items.find(item=>String(item.id)===String(id));
  if(!row)return false;
  res.setHeader('X-8aPDF-Data-Status','stale');
  reply(res,200,{success:true,data:clean(row),...stale});
  return true;
 }
 if(!Number.isSafeInteger(size)||size<1||size>200||!Number.isSafeInteger(offset)||offset<0||offset>1000000)return false;
 const items=kind==='materials'?[...snapshot.items].sort((a,b)=>String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0):snapshot.items;
 const data=items.slice(offset,offset+size).map(clean),hasMore=offset+size<items.length;
 res.setHeader('X-8aPDF-Data-Status','stale');
 reply(res,200,{success:true,data,count:data.length,nextCursor:hasMore?String(offset+size):null,hasMore,source:collections[kind],...stale});
 return true;
}
export async function handler(req,res,kind,id){
 const deps={auth,reply,clean,parseBody,validation,quotaFallback};
 if(kind==='materials')return supabaseMaterialsHandler(req,res,id,deps);
 if(kind==='announcements')return supabaseAnnouncementsHandler(req,res,id,deps);
 return reply(res,404,{success:false,error:{code:'NOT_FOUND',message:'Unknown resource'}});
}
