/* Keep local aura visible until the actual background document proves it rendered.
 * iframe load also fires for Chrome's internal network error page; never trust it. */
(()=>{'use strict';
 function mount(host){
  if(!host)return ()=>{};
  host.classList.add('local-aura');
  if(!navigator.onLine)return ()=>{host.classList.remove('local-aura')};
  let alive=true,ready=false,timer=0;
  const frame=document.createElement('iframe');
  frame.title='Decorative animated background';frame.tabIndex=-1;
  frame.setAttribute('aria-hidden','true');frame.setAttribute('sandbox','allow-scripts');
  frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none;background:#000;visibility:hidden;opacity:0;z-index:1';
  const fallback=()=>{if(!alive)return;ready=false;delete frame.dataset.auraReady;frame.style.visibility='hidden';frame.style.opacity='0';host.classList.add('local-aura');frame.remove();window.removeEventListener('message',receive);clearTimeout(timer)};
  function receive(event){
   if(!alive||event.source!==frame.contentWindow||event.origin!=='null')return;
   if(event.data?.type==='8apdf:aura-failed'){fallback();return}
   if(event.data?.type!=='8apdf:aura-rendered'||ready)return;
   ready=true;clearTimeout(timer);frame.dataset.auraReady='true';frame.style.visibility='visible';frame.style.opacity='1';host.classList.remove('local-aura');
  }
  window.addEventListener('message',receive);
  frame.addEventListener('error',fallback,{once:true});
  frame.src='/features/limited-aura.html?v=verified-aura-20261205';
  host.append(frame);timer=setTimeout(()=>{if(!ready)fallback()},10000);
  return ()=>{alive=false;clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();host.classList.remove('local-aura')};
 }
 window.__8apdfAura={mount};
})();