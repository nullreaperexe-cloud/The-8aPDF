
(()=>{'use strict';
 const root=document.documentElement, host=document.getElementById('limitedAura');
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 const active=()=>root.dataset.uiMode==='studio'&&root.dataset.tone==='dark';
 const canAnimate=()=>active()&&!media.matches&&root.dataset.motion!=='off'&&root.dataset.ultraLow!=='on';
 let frame,observer;
 const update=()=>{
  if(canAnimate()&&!frame&&host){frame=document.createElement('iframe');frame.title='Decorative animated background';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.setAttribute('sandbox','allow-scripts');frame.src='/features/limited-aura.html';host.append(frame)}
  if(!canAnimate()&&frame){frame.remove();frame=null}
  if(!canAnimate()){delete root.dataset.limitedMotion;observer?.disconnect();observer=null;return}
  if(observer||!('IntersectionObserver' in window))return;
  observer=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){e.target.classList.add('animate');observer.unobserve(e.target)}}},{threshold:.15,rootMargin:'0px 0px -10% 0px'});
  const targets=[...document.querySelectorAll('.limited-hero-intro .animate-on-scroll')];
  targets.forEach(el=>observer.observe(el));root.dataset.limitedMotion='on';
  // Never leave content invisible if viewport geometry or an observer fails.
  setTimeout(()=>targets.forEach(el=>el.classList.add('animate')),1800);
 };
 document.querySelector('.limited-nav')?.addEventListener('click',e=>{const target=e.target.closest('[data-limited-click]');if(target)document.getElementById(target.dataset.limitedClick)?.click()});
 document.addEventListener('click',e=>{const target=e.target.closest('[data-go]');if(!target)return;const go=target.dataset.go;document.querySelectorAll('.limited-pill [data-go]').forEach(el=>{const selected=el.dataset.go===go;el.classList.toggle('active',selected);if(selected)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')})});
 new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['data-tone','data-ui-mode','data-motion','data-ultra-low']});
 media.addEventListener?.('change',update);update();
})();
