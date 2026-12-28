/* Public, anonymous read-only catalogue. Never include auth, raw records or private admin fields. */
import {fetchAllStudyMaterials} from '../supabase-materials.js';
import {fetchAllSupabaseAnnouncements,normalizeSupabaseAnnouncement} from '../supabase-announcements.js';
import '../announcement-format.js';
import {staticPdfUrl} from './static-pdf-urls.js';
import {PUBLIC_SNAPSHOTS} from '../public-catalogue-snapshot.mjs';

export const PUBLIC_INDEX_TTL=600_000;
const scalar=value=>typeof value==='string'||typeof value==='number'||typeof value==='boolean'?value:undefined;
const keys=(row,names)=>Object.fromEntries(names.filter(k=>scalar(row[k])!==undefined).map(k=>[k,row[k]]));
function date(value){
 if(typeof value==='string'||typeof value==='number')return value;
 if(value&&typeof value==='object'&&Number.isFinite(Number(value.seconds??value._seconds)))return {seconds:Number(value.seconds??value._seconds),nanoseconds:Number(value.nanoseconds??value._nanoseconds)||0};
 return undefined;
}
function publicUrl(value){
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?String(value):''}catch{return ''}
}
export function publicMaterials(rows){
 return rows.filter(row=>row&&row.published!==false&&publicUrl(row.pdf_url)).map(row=>{
  const out=keys(row,['id','title','name','subject','subject_name','description','summary','class_name','className','chapter','chapter_name','language','order','published']);
  out.pdf_url=staticPdfUrl(publicUrl(row.pdf_url));
  for(const key of ['source_date','date_iso','date_display','created_at','createdAt','uploaded_at','uploadDate','uploadedAt','inserted_at']){const v=date(row[key]);if(v!==undefined)out[key]=v}
  const raw={};for(const key of ['source_date','date_iso','createdAt','date','uploadedAt']){const v=date(row.raw?.[key]);if(v!==undefined)raw[key]=v}
  if(Object.keys(raw).length)out.raw=raw;
  if(Array.isArray(row.tags))out.tags=row.tags.filter(v=>typeof v==='string');
  return out;
 });
}
export function publicAnnouncements(rows){
 return rows.filter(row=>row?.published===true).map(normalizeSupabaseAnnouncement).filter(row=>!globalThis.__8aPDFAnnouncementFormat.blocked(row)).map(row=>{
  const out=keys(row,['id','title','subject','category','description','published','originalMessage','message','fullMessage','hasAttachment','sourceMessageId','priority']);
  out.attachmentUrl=staticPdfUrl(publicUrl(row.attachmentUrl));
  for(const key of ['createdAt','messageDate','eventDate']){const v=date(row[key]);if(v!==undefined)out[key]=v}
  const points=row.keyPoints||row.raw?.keyPoints;
  if(Array.isArray(points))out.keyPoints=points.filter(v=>typeof v==='string');
  return out;
 });
}
export function cachedLoader(load,{ttl=PUBLIC_INDEX_TTL,now=Date.now}={}){
 let value,expires=0,pending;
 return async()=>{
  if(value!==undefined&&now()<expires)return value;
  if(!pending)pending=Promise.resolve().then(load).then(result=>{value=result;expires=now()+(result?.stale?Math.min(ttl,60000):ttl);return result}).finally(()=>{pending=null});
  return pending;
 };
}
// On upstream failure only, serve the last published anonymous snapshot.
export function withPublicSnapshot(kind,load){
 let lastGood=PUBLIC_SNAPSHOTS[kind];
 return async()=>{
  try{const items=await load();lastGood={items,generatedAt:new Date().toISOString()};return items}
  catch(error){
   if(!lastGood?.items?.length)throw error;
   console.warn('[public-index] '+kind+' upstream unavailable; serving last verified public snapshot');
   return Object.assign([...lastGood.items],{stale:true,generatedAt:lastGood.generatedAt});
  }
 };
}
export const loadPublicMaterials=cachedLoader(withPublicSnapshot('materials',async()=>publicMaterials(await fetchAllStudyMaterials())));
export const loadPublicAnnouncements=cachedLoader(withPublicSnapshot('announcements',async()=>publicAnnouncements(await fetchAllSupabaseAnnouncements())));
