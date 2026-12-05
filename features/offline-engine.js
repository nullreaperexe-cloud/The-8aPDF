/* Device-local, public offline data. Never store authentication/session/chat data. */
(()=>{'use strict';
const DATA='8apdf-public-catalogue-v1',PDF='8apdf-public-pdfs-v1',MAX_FILE=32*1024*1024,MAX_PDFS=12;
const origin=location.origin,key=kind=>origin+'/__8apdf_offline/data/'+kind,pdfKey=url=>origin+'/__8apdf_offline/pdf?url='+encodeURIComponent(url);
const supported=()=>isSecureContext&&'caches' in window&&'serviceWorker' in navigator;
const safePdf=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&((u.hostname==='xudhjwojgxblbsebkzso.supabase.co'&&u.pathname.startsWith('/storage/v1/object/public/study-pdfs/'))||(u.hostname==='edusecure.org'&&/\.pdf$/i.test(u.pathname)));}catch{return false}};
const allow={materials:['id','title','subject','description','pdfUrl','className','chapter','language','tags','order','createdAt','uploadedAt'],announcements:['id','title','subject','category','description','published','createdAt','messageDate','originalMessage','message','attachmentUrl','hasAttachment','sourceMessageId','priority']};
function clean(kind,items){return items.map(item=>Object.fromEntries(allow[kind].filter(k=>item[k]!==undefined).map(k=>[k,item[k]])))}
async function read(kind){if(!supported()||!allow[kind])return null;try{const cache=await caches.open(DATA),response=await cache.match(key(kind));const data=await response?.json();return data&&Array.isArray(data.items)?data:null}catch{return null}}
async function write(kind,items){if(!supported()||!allow[kind]||!Array.isArray(items))return false;try{const json=JSON.stringify({savedAt:Date.now(),items:clean(kind,items)});if(new Blob([json]).size>12*1024*1024)return false;const cache=await caches.open(DATA);await cache.put(key(kind),new Response(json,{headers:{'Content-Type':'application/json'}}));updateStatus();return true}catch{return false}}
let busy=false,readyNotice=false,noticeTimer=0,retryTimer=0,latestTargets=[],syncCount=0,lastFailed=0;
function firstTwelve(items){const seen=new Set(),urls=[];for(const item of items){const url=item?.pdfUrl;if(!url||seen.has(url))continue;seen.add(url);urls.push(url);if(urls.length===MAX_PDFS)break}return urls}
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
   const response=await fetch(endpoint,{credentials:'omit',cache:'no-store',signal:abort.signal,redirect:'error'});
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
function queueRetry(){clearTimeout(retryTimer);if(navigator.onLine&&latestTargets.length&&lastFailed)retryTimer=setTimeout(()=>syncPdfs(),60000)}
async function syncPdfs(items){
 if(Array.isArray(items))latestTargets=firstTwelve(items);
 if(!supported()||busy||!navigator.onLine||!latestTargets.length)return;
 busy=true;clearTimeout(retryTimer);lastFailed=0;const targets=latestTargets.slice();
 try{
  const cache=await caches.open(PDF),keep=new Set(targets.filter(safePdf).map(pdfKey));
  // Never evict one of the first twelve just to download another of those twelve.
  for(const request of await cache.keys())if(!keep.has(request.url))await cache.delete(request);
  syncCount=0;for(const url of targets)if(safePdf(url)&&await cache.match(pdfKey(url)))syncCount++;
  await updateStatus();
  const queue=targets.slice();
  await Promise.all(Array.from({length:3},async()=>{while(queue.length&&navigator.onLine){const url=queue.shift();if(safePdf(url)&&await cache.match(pdfKey(url)))continue;const ok=await cachePdf(url,cache);if(ok)syncCount++;else lastFailed++;await updateStatus()}}));
 }catch{lastFailed=Math.max(1,lastFailed)}finally{
  busy=false;await updateStatus();
  if(targets.join('\n')!==latestTargets.join('\n')&&navigator.onLine)syncPdfs().catch(()=>{});
  else queueRetry();
 }
}
function offlineUrl(url,download=false){return '/__8apdf_offline/pdf?url='+encodeURIComponent(url)+(download?'&download=1':'')}
async function updateStatus(){
 const node=document.getElementById('offlineEngineStatus');if(!node)return;
 let count=0,snapshot=null,goal=latestTargets.length||MAX_PDFS;
 try{if(supported()){snapshot=await read('materials');const targets=latestTargets.length?latestTargets:firstTwelve(snapshot?.items||[]);goal=targets.length||MAX_PDFS;const cache=await caches.open(PDF);for(const url of targets)if(safePdf(url)&&await cache.match(pdfKey(url)))count++}}catch{}
 if(!navigator.onLine){clearTimeout(noticeTimer);noticeTimer=0;node.hidden=false;node.textContent=snapshot?'Offline mode · '+count+'/'+goal+' PDFs available':'Offline mode · Connect once to sync your study materials';return}
 if(busy){clearTimeout(noticeTimer);noticeTimer=0;node.hidden=false;node.textContent='Saving latest PDFs for offline · '+count+'/'+goal;return}
 if(snapshot&&latestTargets.length&&count<goal){node.hidden=false;node.textContent='Offline PDFs · '+count+'/'+goal+' saved · Retrying missing files';return}
 if(!readyNotice&&snapshot&&count===goal&&await read('announcements')&&navigator.serviceWorker.controller){readyNotice=true;node.hidden=false;node.textContent='Offline workspace ready · '+count+'/'+goal+' PDFs saved';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{noticeTimer=0;if(navigator.onLine&&!busy)node.hidden=true},6500)}
 else if(!noticeTimer){node.hidden=true;node.textContent=''}
}
function mount(){if(document.getElementById('offlineEngineStatus'))return;const n=document.createElement('div');n.id='offlineEngineStatus';n.hidden=true;n.setAttribute('role','status');document.body.append(n);updateStatus()}
window.__8apdfOffline={read,write,syncPdfs,safePdf,offlineUrl,updateStatus};
window.addEventListener('offline',updateStatus);window.addEventListener('online',()=>{updateStatus();syncPdfs().catch(()=>{})});document.addEventListener('8apdf:offline-worker-ready',updateStatus);navigator.serviceWorker?.addEventListener('controllerchange',updateStatus);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();