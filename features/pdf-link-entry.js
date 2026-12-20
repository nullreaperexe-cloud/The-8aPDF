/* Reader-only public links: no homepage, onboarding, animations or catalogue UI. */
import {openPdfPreview,preloadPdfEngine} from './pdf-preview.js?v=preview-download-20261220';
const boot=document.getElementById('readerBoot'),message=document.getElementById('readerMessage'),home=document.getElementById('readerHome');
function fail(text){boot.hidden=false;boot.dataset.error='true';message.textContent=text;home.hidden=false}
function valid(item){try{const u=new URL(item?.pdfUrl);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}}
async function cachedItem(name){
 const cached=await window.__8apdfOffline?.read('materials');
 const rows=cached?.items||[];
 let item=window.__8apdfPdfRoutes?.build(rows).bySlug.get(name);
 if(!item&&name.includes('--pdf-')){try{const id=new TextDecoder().decode(Uint8Array.from(atob(name.split('--pdf-').pop().replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));item=rows.find(x=>String(x.id)===id)}catch{}}
 if(!item){try{const cache=await caches.open('8apdf-public-link-map-v1');const r=await cache.match(location.origin+'/__8apdf_offline/link/'+encodeURIComponent(name));item=await r?.json()}catch{}}
 return valid(item)?item:null;
}
async function remember(name,item){if(!window.__8apdfOffline?.safePdf(item.pdfUrl))return;try{const cache=await caches.open('8apdf-public-link-map-v1');await cache.put(location.origin+'/__8apdf_offline/link/'+encodeURIComponent(name),new Response(JSON.stringify(item),{headers:{'Content-Type':'application/json'}}))}catch{}}
document.addEventListener('8apdf:pdf-preview-closed',()=>location.assign('/'),{once:true});
preloadPdfEngine().catch(()=>{});
async function main(){
 const name=window.__8apdfPdfRoutes?.route(location.pathname);
 if(!name){fail('PDF link not found.');return}
 let item=null,result;
 if(!navigator.onLine)item=await cachedItem(name);
 else {
  result=await window.__8apdfReaderLookup;
  if(result?.ok&&valid(result.data?.item)){item=result.data.item;remember(name,item)}
  else if(result?.status!==404)item=await cachedItem(name);
 }
 if(!item){fail(result?.status===404?'PDF link not found.':'Unable to open this PDF link. Check your connection.');return}
 document.title=item.title+' | 8aPDF';
 await openPdfPreview(item);
 boot.hidden=true;
}
main().catch(()=>fail('Unable to open PDF. Please try again.'));
