import {loadPublicMaterials,loadPublicAnnouncements} from '../shared/public-study-index.js';
export async function publicStudyIndex(req,res,kind){
 if(req.method!=='GET'||req.query?.view!=='public-index'||req.headers?.authorization||req.headers?.['x-admin-token'])return false;
 res.setHeader('Content-Type','application/json; charset=utf-8');
 res.setHeader('X-Content-Type-Options','nosniff');
 try{
  const items=await (kind==='materials'?loadPublicMaterials():loadPublicAnnouncements());
  res.statusCode=200;
  res.setHeader('Cache-Control','public, max-age=60');
  res.setHeader('Vercel-CDN-Cache-Control',items.stale?'public, s-maxage=60':'public, s-maxage=600, stale-while-revalidate=300');
  res.end(JSON.stringify({items,generatedAt:items.generatedAt||new Date().toISOString(),stale:Boolean(items.stale)}));
 }catch{
  res.statusCode=503;
  res.setHeader('Cache-Control','no-store');
  res.end(JSON.stringify({error:'Public catalogue temporarily unavailable'}));
 }
 return true;
}
