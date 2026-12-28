/* Device-local, public offline data. Never store authentication/session/chat data. */
(()=>{'use strict';
const DATA='8apdf-public-catalogue-v1',PDF='8apdf-public-pdfs-v1',MAX_FILE=32*1024*1024,MAX_PDFS=15;
const origin=location.origin,key=kind=>origin+'/__8apdf_offline/data/'+kind,pdfKey=url=>origin+'/__8apdf_offline/pdf?url='+encodeURIComponent(url);
const supported=()=>isSecureContext&&'caches' in window&&'serviceWorker' in navigator;
const safePdf=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&((u.hostname==='xudhjwojgxblbsebkzso.supabase.co'&&u.pathname.startsWith('/storage/v1/object/public/study-pdfs/'))||(['8apdf.me','www.8apdf.me'].includes(u.hostname)&&u.port===''&&/^\/assets\/study-pdfs\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i.test(u.pathname))||(u.hostname==='edusecure.org'&&/\.pdf$/i.test(u.pathname)));}catch{return false}};
const allow={materials:['id','title','subject','description','pdfUrl','className','chapter','language','tags','order','createdAt','uploadedAt'],announcements:['id','title','subject','category','description','published','createdAt','messageDate','originalMessage','message','fullMessage','eventDate','attachmentUrl','hasAttachment','sourceMessageId','priority']};
function clean(kind,items){return items.map(item=>Object.fromEntries(allow[kind].filter(k=>item[k]!==undefined).map(k=>[k,item[k]])))}
async function read(kind){if(!supported()||!allow[kind])return null;try{const cache=await caches.open(DATA),response=await cache.match(key(kind));const data=await response?.json();return data&&Array.isArray(data.items)?data:null}catch{return null}}
async function write(kind,items){if(!supported()||!allow[kind]||!Array.isArray(items))return false;try{const json=JSON.stringify({savedAt:Date.now(),items:clean(kind,items)});if(new Blob([json]).size>12*1024*1024)return false;const cache=await caches.open(DATA);await cache.put(key(kind),new Response(json,{headers:{'Content-Type':'application/json'}}));return true}catch{return false}}
let busy=false,latestTargets=[];
const parallelLimit=()=>2;
const isSupabase=url=>new URL(url).hostname.endsWith('.supabase.co');
const COOLDOWN=3600000;
const attempted=new Map();
function retryAt(url){
 try{return Number(localStorage.getItem('8apdf_pdf_retry:'+url)||0)||0}catch{return attempted.get(url)||0}
}
function rememberFailure(url){
 const until=Date.now()+COOLDOWN;attempted.set(url,until);
 try{localStorage.setItem('8apdf_pdf_retry:'+url,String(until))}catch{}
}
async function readPdf(url){
 if(!supported()||!safePdf(url))return null;
 try{const cache=await caches.open(PDF);return await (await cache.match(pdfKey(url)))?.blob()||null}catch{return null}
}
async function savePdf(url,value){
 if(!supported()||!safePdf(url))return false;
 try{
  const blob=value instanceof Blob?value:new Blob([value]);
  if(!blob.size||blob.size>MAX_FILE||!(await blob.slice(0,1024).text()).includes('%PDF-'))return false;
  const cache=await caches.open(PDF);
  await cache.put(pdfKey(url),new Response(blob,{headers:{'Content-Type':'application/pdf','Content-Length':String(blob.size),'X-8aPDF-Saved-At':String(Date.now())}}));return true;
 }catch{return false}
}
// Start as soon as the catalogue is available; no load/idle/user-interaction gate.
let syncTimer=0;
const canSync=()=>navigator.onLine;
function scheduleSync(delay=0){
 clearTimeout(syncTimer);syncTimer=0;
 if(!canSync()||busy||!latestTargets.length)return;
 if(delay>0){syncTimer=setTimeout(()=>runSync().catch(()=>{}),delay);return;}
 runSync().catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)scheduleSync()});
navigator.connection?.addEventListener?.('change',()=>scheduleSync());
function selectTargets(items,saved=[]){
 const seen=new Set(),urls=[],ids=new Set(saved.map(String));let count=0;
 const add=item=>{const url=item?.pdfUrl;if(!safePdf(url)||seen.has(url))return false;seen.add(url);urls.push(url);return true};
 // Latest fifteen unique PDF files first, then ALL bookmarked PDFs, without duplicates.
 for(const item of items){if(safePdf(item?.pdfUrl)&&!isSupabase(item.pdfUrl)&&add(item)&&++count>=MAX_PDFS)break}
 for(const item of items)if(ids.has(String(item.id))&&safePdf(item?.pdfUrl)&&!isSupabase(item.pdfUrl))add(item);
 return urls;
}
async function cachePdf(url,cache){
 if(!safePdf(url)||!navigator.onLine)return false;
 if(await cache.match(pdfKey(url)))return true;
 if(retryAt(url)>Date.now())return false;
 // EduSecure often does not expose its PDF bytes to cross-origin browser fetches.
 // Use the existing same-origin download endpoint only for the trusted public URLs above.
 const proxy='/api/download?url='+encodeURIComponent(url)+'&filename=study-material.pdf';
 const edu=new URL(url).hostname==='edusecure.org';
 for(const endpoint of edu?[proxy,url]:[url,proxy]){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),45000);
  try{
   const response=await fetch(endpoint,{credentials:'omit',signal:abort.signal,redirect:'error',priority:'auto'});
   if([402,403,429].includes(response.status))break;
   if(!response.ok||response.type==='opaque'||!response.body||Number(response.headers.get('content-length')||0)>MAX_FILE)continue;
   const reader=response.body.getReader(),chunks=[];let size=0,oversize=false;
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_FILE){await reader.cancel();oversize=true;break}chunks.push(value)}
   if(oversize||!size)continue;
   const blob=new Blob(chunks);const first=new Uint8Array(await blob.slice(0,1024).arrayBuffer());
   if(!new TextDecoder().decode(first).includes('%PDF-'))continue;
   await cache.put(pdfKey(url),new Response(blob,{headers:{'Content-Type':'application/pdf','Content-Length':String(size),'X-8aPDF-Saved-At':String(Date.now())}}));return true;
  }catch{}finally{clearTimeout(timer)}
 }
 rememberFailure(url);return false;
}
async function syncPdfs(items,saved=[]){
 if(Array.isArray(items))latestTargets=selectTargets(items,saved);
 scheduleSync();
}
async function runSync(){
 if(!supported()||busy||!canSync()||!latestTargets.length)return;
 busy=true;const targets=latestTargets.slice();
 try{
  const cache=await caches.open(PDF);
  const existing=new Set((await cache.keys()).map(request=>request.url));
  const checks=targets.map(url=>existing.has(pdfKey(url))?null:url);
  const queue=checks.filter(url=>url&&retryAt(url)<=Date.now());
  // Reuse existing bytes, transfer only missing files and fill all available worker slots.
  const parallel=Math.min(parallelLimit(),queue.length);
  await Promise.all(Array.from({length:parallel},async()=>{while(queue.length&&canSync()){const url=queue.shift();try{await cachePdf(url,cache)}catch{rememberFailure(url)}}}));
  // Keep previously cached user PDFs; browser storage quota may evict them.
 }catch{}finally{
  busy=false;
  if(targets.join('\n')!==latestTargets.join('\n')&&navigator.onLine)scheduleSync();

 }
}
function offlineUrl(url,download=false){return '/__8apdf_offline/pdf?url='+encodeURIComponent(url)+(download?'&download=1':'')}
// Intentionally silent: no download, readiness, or offline-status popups.
function updateStatus(){document.getElementById('offlineEngineStatus')?.remove()}
async function readiness(){const cache=await caches.open(PDF);const present=new Set((await cache.keys()).map(request=>request.url));const cached=latestTargets.filter(url=>present.has(pdfKey(url))).length;return {target:latestTargets.length,cached,busy,ready:latestTargets.length>0&&cached===latestTargets.length}}
window.__8apdfOffline={read,write,syncPdfs,safePdf,offlineUrl,updateStatus,readiness,readPdf,savePdf};
window.addEventListener('online',()=>scheduleSync());
updateStatus();
})();