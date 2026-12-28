/* 8aPDF local reader: cached bytes -> dedicated PDF.js worker -> visible page canvases and selectable text. */
const ROOT='/assets/pdfjs-5.4.149/';
const CACHE='8apdf-public-pdfs-v1';
let libraryPromise,dialog,scroller,pages,status,closeButton,toolbar,zoomLabel,zoomOut,zoomIn,fitButton,downloadButton,downloadLabel,active,serial=0;
const desktop=matchMedia('(hover:hover) and (pointer:fine)');
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const weak=()=>navigator.deviceMemory>0&&navigator.deviceMemory<=4;
const maxPixels=()=>weak()?3500000:8000000;
function engine(){
 return libraryPromise||=(import(ROOT+'pdf.min.mjs').then(lib=>{lib.GlobalWorkerOptions.workerSrc=ROOT+'pdf.worker.min.mjs';return lib}).catch(error=>{libraryPromise=null;throw error}));
}
export function preloadPdfEngine(){return engine()}
async function getBytes(url,signal){
 // CacheStorage is read directly. Airplane mode does not require an HTTP request,
 // an active service-worker controller, a browser PDF plugin, or a new tab.
 const offline=window.__8apdfOffline;
 if('caches' in window&&offline?.safePdf(url)){
  try{const cache=await caches.open(CACHE);const key=location.origin+offline.offlineUrl(url);
   const cached=await cache.match(key);if(cached)return new Uint8Array(await cached.arrayBuffer())}catch{}
 }
 if(!navigator.onLine)throw Error('This PDF has not finished downloading for offline use. Connect once, then try again.');
 const proxy='/api/download?url='+encodeURIComponent(url)+'&filename=preview.pdf';
 const trusted=offline?.safePdf(url);
 const isStatic=(()=>{try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&!u.hash&&(['8apdf.me','www.8apdf.me'].includes(u.hostname)&&u.port===''&&/^\/assets\/study-pdfs\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i.test(u.pathname))}catch{return false}})();
 const endpoints=isStatic?[url]:trusted&&new URL(url).hostname==='edusecure.org'?[proxy,url]:trusted?[url,proxy]:[url];
 for(const endpoint of endpoints){
  if(signal.aborted)throw new DOMException('Closed','AbortError');
  try{
   const response=await fetch(endpoint,{signal,credentials:'omit',priority:'high'});
   if([402,403,429].includes(response.status))break;
   if(!response.ok||response.type==='opaque')continue;
   const bytes=new Uint8Array(await response.arrayBuffer());
   if(new TextDecoder().decode(bytes.subarray(0,1024)).includes('%PDF-')){await offline?.savePdf?.(url,bytes);return bytes}
  }catch(error){if(signal.aborted)throw error}
 }
 throw Error('Unable to open this PDF. Check your connection or wait for its offline download.');
}
function message(text,loading=false){status.textContent=text;status.hidden=!text;status.toggleAttribute('data-loading',loading)}
function mount(){
 if(dialog)return;
 dialog=document.createElement('dialog');dialog.id='apPdfPreview';dialog.setAttribute('aria-label','PDF preview');
 dialog.innerHTML='<div class="ap-preview-scroll" tabindex="0" aria-label="PDF pages"><div class="ap-preview-pages"></div></div><div class="ap-preview-status" role="status" aria-live="polite" hidden></div><div class="ap-preview-tools" role="group" aria-label="PDF zoom controls"><button type="button" data-zoom="out" aria-label="Zoom out" title="Zoom out">−</button><output class="ap-preview-zoom" aria-live="polite">100%</output><button type="button" data-zoom="in" aria-label="Zoom in" title="Zoom in">+</button><span class="ap-preview-tool-divider" aria-hidden="true"></span><button type="button" data-zoom="fit" aria-label="Fit PDF to screen width" title="Fit to width"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4v16M21 4v16M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3"/></svg></button></div><button class="ap-preview-download" type="button" aria-label="Download PDF" title="Download PDF" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg><span aria-live="polite">Download</span></button><button class="ap-preview-close" type="button" aria-label="Close PDF preview">×</button>';
 document.body.append(dialog);scroller=dialog.querySelector('.ap-preview-scroll');pages=dialog.querySelector('.ap-preview-pages');status=dialog.querySelector('.ap-preview-status');closeButton=dialog.querySelector('.ap-preview-close');downloadButton=dialog.querySelector('.ap-preview-download');downloadLabel=downloadButton.querySelector('span');
 toolbar=dialog.querySelector('.ap-preview-tools');zoomLabel=toolbar.querySelector('output');zoomOut=toolbar.querySelector('[data-zoom="out"]');zoomIn=toolbar.querySelector('[data-zoom="in"]');fitButton=toolbar.querySelector('[data-zoom="fit"]');
 toolbar.addEventListener('click',e=>{
  const action=e.target.closest('button')?.dataset.zoom,s=active;if(!action||!s?.doc)return;
  if(action==='fit'){fitPage(s);return}
  zoom(s,s.zoom*(action==='in'?1.25:1/1.25),scroller.clientWidth/2,scroller.clientHeight/2);
 });
 downloadButton.addEventListener('click',()=>downloadPdf(active));
 document.addEventListener('8apdf:features-changed',()=>{if(active)updateControls(active)});
 closeButton.addEventListener('click',()=>close());dialog.addEventListener('cancel',e=>{e.preventDefault();close()});dialog.addEventListener('close',()=>{if(!dialog.open&&active)close()});
 scroller.addEventListener('scroll',()=>{if(active)schedule(active)},{passive:true});
 scroller.addEventListener('wheel',e=>{const s=active;if(!s?.doc||(!e.ctrlKey&&!e.metaKey))return;e.preventDefault();zoom(s,s.zoom*Math.exp(-e.deltaY*.012),e.clientX,e.clientY)},{passive:false});
 scroller.addEventListener('dblclick',e=>{const s=active;if(s?.doc&&!e.target.closest('.ap-preview-text span'))zoom(s,s.zoom>1.1?1:2.2,e.clientX,e.clientY)});
 dialog.addEventListener('keydown',e=>{const s=active;if(!s?.doc)return;if(['+','=','-','0'].includes(e.key)){e.preventDefault();if(e.key==='0'&&desktop.matches)fitPage(s);else zoom(s,e.key==='0'?1:s.zoom*(e.key==='-'?1/1.25:1.25),scroller.clientWidth/2,scroller.clientHeight/2)}});
 let pinch=null,tap=null;
 const dist=t=>Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY);
 scroller.addEventListener('touchstart',e=>{
  if(e.touches.length===2&&active?.doc){pinch={s:active,d:Math.max(1,dist(e.touches)),z:active.zoom};tap=null;e.preventDefault()}
 },{passive:false});
 scroller.addEventListener('touchmove',e=>{
  if(!pinch||pinch.s!==active||e.touches.length!==2)return;
  e.preventDefault();const t=e.touches;zoom(pinch.s,pinch.z*dist(t)/pinch.d,(t[0].clientX+t[1].clientX)/2,(t[0].clientY+t[1].clientY)/2,true)
 },{passive:false});
 scroller.addEventListener('touchend',e=>{
  if(pinch){if(e.touches.length<2){const s=pinch.s;pinch=null;if(s===active)finishZoom(s)}return}
  if(e.changedTouches.length!==1||e.touches.length)return;
  if(e.target.closest?.('.ap-preview-text span')){tap=null;return}
  const t=e.changedTouches[0],now=performance.now();
  if(tap&&now-tap.time<280&&Math.hypot(t.clientX-tap.x,t.clientY-tap.y)<30&&active?.doc){e.preventDefault();zoom(active,active.zoom>1.1?1:2.2,t.clientX,t.clientY);tap=null}
  else tap={time:now,x:t.clientX,y:t.clientY};
 },{passive:false});
 scroller.addEventListener('touchcancel',()=>{if(pinch?.s===active)finishZoom(active);pinch=null;tap=null});
 const resize=()=>{const s=active;if(s?.doc){layout(s);finishZoom(s)}else dialog.toggleAttribute('data-desktop',desktop.matches)};
 window.addEventListener('resize',resize,{passive:true});desktop.addEventListener?.('change',resize);
}
function valid(s){return active===s&&!s.controller.signal.aborted}
function pageBase(s,ratio){
 return !s.isDesktop&&s.doc?.numPages===1&&!s.singleFit ? Math.max(s.fitWidth,s.fitHeight*ratio) : s.fitWidth;
}
function downloadFilename(item){
 const title=String(window.__8apdfTitleClarity?.display(item)||item.title||'study-material');
 let stem=title.trim().replace(/\.pdf$/i,'').replace(/[\\\/:*?"<>|\u0000-\u001f\u007f]/g,'-').replace(/[. ]+$/g,'').trim()||'study-material';
 if(/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(stem))stem='_'+stem;
 const encoder=new TextEncoder();while(encoder.encode(stem).length>240)stem=Array.from(stem).slice(0,-1).join('');
 return stem+'.pdf';
}
function updateDownload(s){
 const enabled=window.__8apdfFeatures?.enabled('download')!==false;
 downloadButton.hidden=!enabled;downloadButton.disabled=!s?.doc||!!s.downloading;
 const label=s?.downloading?'Downloading…':s?.downloadFailed?'Retry download':'Download';
 downloadLabel.textContent=label;
 downloadButton.setAttribute('aria-label',s?.downloadFailed?'Retry PDF download':'Download PDF');
 downloadButton.title=s?.downloadFailed?'Download failed. Click to retry.':'Download PDF';
 downloadButton.setAttribute('aria-busy',String(!!s?.downloading));
}
async function downloadPdf(s){
 if(!s?.doc||!valid(s)||s.downloading||window.__8apdfFeatures?.enabled('download')===false)return;
 s.downloading=true;s.downloadFailed=false;updateDownload(s);
 let objectUrl;
 try{
  // The PDF.js document owns the original bytes, even when it came from the offline cache.
  const bytes=await s.doc.getData();if(!valid(s))return;
  const blob=new Blob([bytes],{type:'application/pdf'});
  objectUrl=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=objectUrl;link.download=downloadFilename(s.item);link.hidden=true;
  // Keep the link in the modal's active top layer instead of its inert background.
  dialog.append(link);try{link.click()}finally{link.remove()}
 }catch(error){if(valid(s)){console.warn('8aPDF preview download:',error);s.downloadFailed=true}}
 finally{if(objectUrl)setTimeout(()=>URL.revokeObjectURL(objectUrl),60000);if(valid(s)){s.downloading=false;updateDownload(s)}}
}
function updateControls(s){
 const ready=!!s?.doc,z=s?.zoom||1;
 zoomLabel.textContent=Math.round(z*100)+'%';
 zoomOut.disabled=!ready||z<=(0.25)+.001;zoomIn.disabled=!ready||z>=4.999;fitButton.disabled=!ready;updateDownload(s);
}
function layout(s){
 const w=scroller.clientWidth||innerWidth,h=scroller.clientHeight||innerHeight;
 s.isDesktop=desktop.matches;
 // Fit the entire available content width; vertical scrolling preserves the PDF aspect ratio.
 s.fitWidth=Math.max(1,w);s.fitHeight=Math.max(1,h);
 s.base=pageBase(s,s.ratio);
 pages.style.setProperty('--ap-pdf-width',Math.max(1,s.base*s.zoom)+'px');
 pages.style.setProperty('--ap-pdf-fit-width',s.fitWidth+'px');
 pages.style.setProperty('--ap-pdf-fit-height',s.fitHeight+'px');
 pages.style.setProperty('--ap-pdf-zoom',String(s.zoom));
 dialog.toggleAttribute('data-desktop',s.isDesktop);dialog.toggleAttribute('data-single',s.doc?.numPages===1);
 updateControls(s);
}
function fitPage(s){
 if(!valid(s)||!s.doc)return;
 const view=scroller.getBoundingClientRect(),middle=(view.top+view.bottom)/2;
 let current=s.records[0],distance=Infinity;
 for(const p of s.records){const r=p.el.getBoundingClientRect(),d=Math.abs((r.top+r.bottom)/2-middle);if(d<distance){distance=d;current=p}}
 s.singleFit=!s.isDesktop&&s.doc.numPages===1;s.zoom=1;layout(s);finishZoom(s);
 if(current){const r=current.el.getBoundingClientRect();scroller.scrollTop+=r.top-view.top;}
 scroller.scrollLeft=0;
}
function zoom(s,value,x,y,pinching=false){
 if(!valid(s)||!s.doc)return;const next=clamp(value,0.25,5);if(Math.abs(next-s.zoom)<.003)return;
 const before=s.base*s.zoom,oldTop=scroller.scrollTop,oldLeft=scroller.scrollLeft,oldMargin=Math.max(0,(scroller.clientWidth-before)/2);
 const ratio=next/s.zoom,anchorX=(oldLeft+x-oldMargin)/before;
 s.zoom=next;s.zooming=true;layout(s);
 for(const p of s.records){if(p.textEl&&p.page){const raw=p.page.getViewport({scale:1});p.textEl.style.setProperty('--total-scale-factor',String(pageBase(s,raw.width/raw.height)*s.zoom/raw.width*(raw.userUnit||1)))}}
 const after=s.base*s.zoom,newMargin=Math.max(0,(scroller.clientWidth-after)/2);
 scroller.scrollLeft=Math.max(0,anchorX*after+newMargin-x);
 scroller.scrollTop=Math.max(0,(oldTop+y)*ratio-y);
 clearTimeout(s.zoomTimer);if(!pinching)s.zoomTimer=setTimeout(()=>finishZoom(s),140);
}
function finishZoom(s){if(!s||!valid(s))return;clearTimeout(s.zoomTimer);s.zooming=false;s.epoch++;for(const p of s.records){p.task?.cancel();p.textTask?.cancel();p.rendered=0}schedule(s)}
function schedule(s){if(!valid(s)||s.raf||s.zooming)return;s.raf=requestAnimationFrame(()=>{s.raf=0;pump(s)})}
function clearCanvas(p){
 if(p.task||p.loading)return;
 p.textEl?.remove();p.textEl=null;
 if(p.canvas){p.canvas.width=0;p.canvas.height=0;p.canvas.remove();p.canvas=null;p.rendered=0}
 try{p.page?.cleanup()}catch{}p.page=null;
}
function pump(s){
 if(!valid(s)||!s.doc||s.zooming)return;
 const viewport=scroller.getBoundingClientRect();
 const limit=Math.max(400,viewport.height*.8);
 const nearby=[];
 for(const p of s.records){
  const rect=p.el.getBoundingClientRect(),distance=Math.max(viewport.top-rect.bottom,rect.top-viewport.bottom,0);
  if(distance<=limit)nearby.push({p,distance});
  else if(distance>viewport.height*2.1){if(p.task)p.task.cancel();if(p.textTask)p.textTask.cancel();if(!p.task)clearCanvas(p)}
 }
 nearby.sort((a,b)=>a.distance-b.distance||a.p.number-b.p.number);
 const workers=weak()?1:2;
 for(const {p} of nearby){if(s.running>=workers)break;if(!p.loading&&!p.task&&p.rendered!==s.epoch&&!p.failed)render(s,p)}
}
async function render(s,p){
 const epoch=s.epoch;s.running++;p.loading=true;let canvas,task;
 try{
  const page=p.page||await s.doc.getPage(p.number);if(!valid(s)||epoch!==s.epoch)return;p.page=page;
  const raw=page.getViewport({scale:1});p.el.style.setProperty('--ap-pdf-ratio',raw.width/raw.height);
  const width=pageBase(s,raw.width/raw.height)*s.zoom,scale=width/raw.width,viewport=page.getViewport({scale});
  const density=Math.min(2,devicePixelRatio||1,Math.sqrt(maxPixels()/(viewport.width*viewport.height)),4096/Math.max(viewport.width,viewport.height));
  canvas=document.createElement('canvas');canvas.setAttribute('aria-label','PDF page '+p.number);
  canvas.width=Math.max(1,Math.floor(viewport.width*density));canvas.height=Math.max(1,Math.floor(viewport.height*density));
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable');
  p.loading=false;
  task=page.render({canvas,canvasContext:ctx,viewport,transform:[density,0,0,density,0,0],background:'#fff',annotationMode:1});p.task=task;
  await task.promise;
  if(!valid(s)||epoch!==s.epoch)return;
  if(p.canvas){p.canvas.width=0;p.canvas.height=0;p.canvas.remove()}
  p.canvas=canvas;p.el.append(canvas);p.rendered=epoch;canvas=null;
  if(!s.firstPaint){s.firstPaint=true;message('')}
  // Native selection/copy, using the same viewport as the visual canvas.
  const layer=document.createElement('div');layer.className='ap-preview-text textLayer';
  layer.style.setProperty('--total-scale-factor',String(viewport.scale*(viewport.userUnit||1)));
  layer.style.setProperty('--scale-round-x','1px');layer.style.setProperty('--scale-round-y','1px');
  p.textEl?.remove();p.textEl=layer;p.el.append(layer);
  try{
   const textTask=new s.lib.TextLayer({textContentSource:page.streamTextContent(),container:layer,viewport});
   p.textTask=textTask;await textTask.render();
   if(!valid(s)||epoch!==s.epoch){layer.remove();if(p.textEl===layer)p.textEl=null}
  }catch(error){layer.remove();if(p.textEl===layer)p.textEl=null;if(valid(s)&&epoch===s.epoch)console.warn('PDF text layer:',error)}
  finally{p.textTask=null}
 }catch(error){
  if(error?.name!=='RenderingCancelledException'&&valid(s)&&epoch===s.epoch){p.failed=true;console.warn('PDF page render:',error);if(!s.firstPaint)message('Unable to display this PDF page.')}
 }finally{
  if(canvas){canvas.width=0;canvas.height=0}
  if(p.task===task)p.task=null;p.loading=false;s.running--;if(valid(s))schedule(s);
 }
}
function dispose(s){
 s.controller.abort();cancelAnimationFrame(s.raf);clearTimeout(s.zoomTimer);
 for(const p of s.records){p.task?.cancel();p.textTask?.cancel();if(p.canvas){p.canvas.width=0;p.canvas.height=0}}
 try{Promise.resolve(s.task?.destroy()).catch(()=>{})}catch{}
}
function close(notify=true){
 const s=active;active=null;if(s)dispose(s);pages?.replaceChildren();message('');
 if(dialog?.open)dialog.close();document.documentElement.style.overflow=s?.previousOverflow||'';
 try{s?.focus?.focus({preventScroll:true})}catch{}
 if(s&&notify)document.dispatchEvent(new Event('8apdf:pdf-preview-closed'));
}
export function closePdfPreview(){if(active)close(false)}
export async function openPdfPreview(item){
 mount();if(active)close(false);
 const s={id:++serial,item,controller:new AbortController(),records:[],running:0,epoch:1,zoom:1,ratio:.707,base:1,raf:0,firstPaint:false,focus:document.activeElement,previousOverflow:document.documentElement.style.overflow};
 active=s;pages.replaceChildren();pages.style.removeProperty('--ap-pdf-width');dialog.toggleAttribute('data-desktop',desktop.matches);updateControls(s);message('Opening PDF…',true);
 dialog.showModal();document.documentElement.style.overflow='hidden';scroller.scrollTo(0,0);
 try{
  const [lib,data]=await Promise.all([engine(),getBytes(item.pdfUrl,s.controller.signal)]);if(!valid(s))return;
  // Render embedded PDF glyph outlines directly instead of browser font faces.
  // Bundled standard fonts and CMaps remain available offline for unembedded fonts.
  s.lib=lib;s.task=lib.getDocument({data,disableFontFace:true,useSystemFonts:false,cMapUrl:ROOT+'cmaps/',cMapPacked:true,standardFontDataUrl:ROOT+'standard_fonts/',wasmUrl:ROOT+'wasm/',iccUrl:ROOT+'iccs/',isEvalSupported:false,enableXfa:false,enableHWA:!weak(),stopAtErrors:false});
  s.doc=await s.task.promise;if(!valid(s))return;
  const first=await s.doc.getPage(1);if(!valid(s))return;const v=first.getViewport({scale:1});s.ratio=v.width/v.height;
  const fragment=document.createDocumentFragment();
  for(let n=1;n<=s.doc.numPages;n++){const el=document.createElement('div');el.className='ap-preview-page';el.style.setProperty('--ap-pdf-ratio',s.ratio);el.setAttribute('role','group');el.setAttribute('aria-label','Page '+n);const p={number:n,el,rendered:0,task:null,loading:false,failed:false,page:n===1?first:null,canvas:null,textEl:null,textTask:null};s.records.push(p);fragment.append(el)}
  layout(s);pages.append(fragment);scroller.scrollTo(s.isDesktop?0:Math.max(0,(scroller.scrollWidth-scroller.clientWidth)/2),0);schedule(s);
 }catch(error){if(valid(s)){console.warn('Local PDF preview:',error);message(error?.name==='PasswordException'?'This PDF is password protected.':error?.message||'Unable to open PDF.')}}
}
