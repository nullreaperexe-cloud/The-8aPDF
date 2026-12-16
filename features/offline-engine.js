/* Device-local, public offline data. Never store authentication/session/chat data. */
(()=>{'use strict';
const DATA='8apdf-public-catalogue-v1',PDF='8apdf-public-pdfs-v1',MAX_FILE=32*1024*1024,MAX_PDFS=12;
const origin=location.origin,key=kind=>origin+'/__8apdf_offline/data/'+kind,pdfKey=url=>origin+'/__8apdf_offline/pdf?url='+encodeURIComponent(url);
const supported=()=>isSecureContext&&'caches' in window&&'serviceWorker' in navigator;
const safePdf=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&((u.hostname==='xudhjwojgxblbsebkzso.supabase.co'&&u.pathname.startsWith('/storage/v1/object/public/study-pdfs/'))||(u.hostname==='edusecure.org'&&/\.pdf$/i.test(u.pathname)));}catch{return false}};
const allow={materials:['id','title','subject','description','pdfUrl','className','chapter','language','tags','order','createdAt','uploadedAt'],announcements:['id','title','subject','category','description','published','createdAt','messageDate','originalMessage','message','attachmentUrl','hasAttachment','sourceMessageId','priority']};
function clean(kind,items){return items.map(item=>Object.fromEntries(allow[kind].filter(k=>item[k]!==undefined).map(k=>[k,item[k]])))}
async function read(kind){if(!supported()||!allow[kind])return null;try{const cache=await caches.open(DATA),response=await cache.match(key(kind));const data=await response?.json();return data&&Array.isArray(data.items)?data:null}catch{return null}}
async function write(kind,items){if(!supported()||!allow[kind]||!Array.isArray(items))return false;try{const json=JSON.stringify({savedAt:Date.now(),items:clean(kind,items)});if(new Blob([json]).size>12*1024*1024)return false;const cache=await caches.open(DATA);await cache.put(key(kind),new Response(json,{headers:{'Content-Type':'application/json'}}));return true}catch{return false}}
let busy=false,retryTimer=0,retryDelay=10000,latestTargets=[],lastFailed=0;
const MAX_PARALLEL=2;
// Do not let speculative PDF transfers contend with navigation, fonts or user actions.
let engaged=false,idleTimer=0,idleHandle=0,pageLoaded=document.readyState==='complete';
const canSync=()=>pageLoaded&&engaged&&!document.hidden&&navigator.onLine&&!navigator.connection?.saveData&&!/^(slow-2g|2g)$/.test(navigator.connection?.effectiveType||'');
function scheduleSync(delay=12000){
 clearTimeout(idleTimer);if(idleHandle&&window.cancelIdleCallback)cancelIdleCallback(idleHandle);idleHandle=0;
 if(!canSync()||busy||!latestTargets.length)return;
 idleTimer=setTimeout(()=>{idleTimer=0;if(!canSync())return;
  if(window.requestIdleCallback)idleHandle=requestIdleCallback(()=>{idleHandle=0;runSync().catch(()=>{})},{timeout:5000});
  else runSync().catch(()=>{});
 },delay);
}
function interaction(event){if(event.isTrusted===false)return;engaged=true;scheduleSync();}
for(const event of ['pointerdown','keydown','touchstart','scroll'])window.addEventListener(event,interaction,{passive:true});
window.addEventListener('load',()=>{pageLoaded=true;scheduleSync()},{once:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(idleTimer);if(idleHandle&&window.cancelIdleCallback)cancelIdleCallback(idleHandle);idleHandle=0;}else scheduleSync()});
navigator.connection?.addEventListener?.('change',()=>scheduleSync());
function selectTargets(items,saved=[]){
 const seen=new Set(),urls=[],ids=new Set(saved.map(String));let count=0;
 const add=item=>{const url=item?.pdfUrl;if(!safePdf(url)||seen.has(url))return false;seen.add(url);urls.push(url);return true};
 // Latest twelve unique PDF files first, then all bookmarked PDFs, without duplicates.
 for(const item of items){if(add(item)&&++count>=MAX_PDFS)break}
 for(const item of items)if(ids.has(String(item.id)))add(item);
 return urls;
}
async function cachePdf(url,cache){
 if(!safePdf(url)||!navigator.onLine)return false;
 if(await cache.match(pdfKey(url)))return true;
 // EduSecure often does not expose its PDF bytes to cross-origin browser fetches.
 // Use the existing same-origin download endpoint only for the trusted public URLs above.
 const proxy='/api/download?url='+encodeURIComponent(url)+'&filename=study-material.pdf';
 const edu=new URL(url).hostname==='edusecure.org';
 for(const endpoint of edu?[proxy,url]:[url,proxy]){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),45000);
  try{
   const response=await fetch(endpoint,{credentials:'omit',cache:'no-store',signal:abort.signal,redirect:'error',priority:'low'});
   if(!response.ok||response.type==='opaque'||!response.body||Number(response.headers.get('content-length')||0)>MAX_FILE)continue;
   const reader=response.body.getReader(),chunks=[];let size=0,oversize=false;
   while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_FILE){await reader.cancel();oversize=true;break}chunks.push(value)}
   if(oversize||!size)continue;
   const blob=new Blob(chunks);const first=new Uint8Array(await blob.slice(0,1024).arrayBuffer());
   if(!new TextDecoder().decode(first).includes('%PDF-'))continue;
   await cache.put(pdfKey(url),new Response(blob,{headers:{'Content-Type':'application/pdf','Content-Length':String(size),'X-8aPDF-Saved-At':String(Date.now())}}));return true;
  }catch{}finally{clearTimeout(timer)}
 }
 return false;
}
function queueRetry(){clearTimeout(retryTimer);if(canSync()&&latestTargets.length&&lastFailed){retryTimer=setTimeout(()=>scheduleSync(0),retryDelay);retryDelay=Math.min(retryDelay*2,60000)}}
async function syncPdfs(items,saved=[]){
 if(Array.isArray(items)){const selected=selectTargets(items,saved);if(selected.join('\n')!==latestTargets.join('\n'))retryDelay=10000;latestTargets=selected}
 scheduleSync();
}
async function runSync(){
 if(!supported()||busy||!canSync()||!latestTargets.length)return;
 busy=true;clearTimeout(retryTimer);lastFailed=0;const targets=latestTargets.slice();
 try{
  const cache=await caches.open(PDF),keep=new Set(targets.map(pdfKey));
  for(const request of await cache.keys())if(!keep.has(request.url))await cache.delete(request);
  const checks=await Promise.all(targets.map(async url=>await cache.match(pdfKey(url))?null:url));
  const queue=checks.filter(Boolean);
  // Reuse existing bytes, transfer only missing files and fill all available worker slots.
  const parallel=Math.min(MAX_PARALLEL,queue.length);
  await Promise.all(Array.from({length:parallel},async()=>{while(queue.length&&canSync()){const url=queue.shift();try{if(!await cachePdf(url,cache))lastFailed++}catch{lastFailed++}}}));
  if(queue.length)lastFailed+=queue.length;
 }catch{lastFailed=Math.max(1,lastFailed)}finally{
  busy=false;
  if(targets.join('\n')!==latestTargets.join('\n')&&navigator.onLine)scheduleSync();
  else if(lastFailed)queueRetry();else retryDelay=10000;
 }
}
function offlineUrl(url,download=false){return '/__8apdf_offline/pdf?url='+encodeURIComponent(url)+(download?'&download=1':'')}
// Intentionally silent: no download, readiness, or offline-status popups.
function updateStatus(){document.getElementById('offlineEngineStatus')?.remove()}
window.__8apdfOffline={read,write,syncPdfs,safePdf,offlineUrl,updateStatus};
window.addEventListener('online',()=>{retryDelay=10000;scheduleSync()});
updateStatus();
})();