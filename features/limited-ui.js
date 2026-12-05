
(()=>{'use strict';
const root=document.documentElement,host=document.getElementById('limitedAura'),media=matchMedia('(prefers-reduced-motion: reduce)');
const active=()=>root.dataset.uiMode==='studio'&&root.dataset.tone==='dark';
const canAnimate=()=>active()&&!media.matches&&root.dataset.motion!=='off'&&root.dataset.ultraLow!=='on';
let frame,observer,raf=0,auraScheduled=false;
const revealed=new Set();
const tracked=new WeakSet(),pending=new Set();
const targetSelector='#home .feature-strip>.feature,#crimsonLiveSummary>.crimson-live-stat,#library .section-heading,#library .school-term-toolbar,#announcements .section-heading,#experienceHub .experience-heading,#experienceHub .experience-tile,#newSchoolPlanner>.widget,#pdfGrid>.pdf-card,#announcementGrid>.notice-card,.studio-preview-links,.footer-grid>div';
function identity(el){const action=el.querySelector('[data-pdf][data-id],[data-ann],[data-bookmark]');const id=action&&[action.dataset.id,action.dataset.ann,action.dataset.bookmark].find(Boolean);return id?(el.classList.contains('notice-card')?'notice:':'pdf:')+id:null}
function reveal(el){el.classList.add('animate');const k=identity(el);if(k)revealed.add(k);observer?.unobserve(el);pending.delete(el)}
function scan(){
 raf=0;if(!observer)return;
 for(const el of pending)if(!el.isConnected){observer.unobserve(el);pending.delete(el)}
 const groups=new Map();
 for(const el of document.querySelectorAll(targetSelector)){
  if(tracked.has(el))continue;tracked.add(el);
  if(el.matches('.limited-hero-intro .animate-on-scroll'))el.classList.remove('animate-on-scroll');
  const key=identity(el);
  // Each new card gets an entrance, even when the catalogue was repainted before scrolling.
  if(key&&revealed.has(key)){el.classList.add('animate');continue;}
  const parent=el.parentElement;const n=groups.get(parent)||0;groups.set(parent,n+1);
  el.style.setProperty('--limited-delay',Math.min(.12,.04*n)+'s');
  el.classList.add('limited-reveal');pending.add(el);observer.observe(el);
 }
}
function schedule(){if(!raf&&observer)raf=requestAnimationFrame(scan)}
function update(){
 if(host)host.classList.toggle('local-aura',canAnimate()&&!navigator.onLine);
 if(!navigator.onLine&&frame){frame.remove();frame=null}
 if(canAnimate()&&navigator.onLine&&!frame&&host&&!auraScheduled){auraScheduled=true;const start=()=>{auraScheduled=false;if(!canAnimate()||!navigator.onLine||frame)return;const next=document.createElement('iframe');next.title='Decorative animated background';next.tabIndex=-1;next.setAttribute('aria-hidden','true');next.setAttribute('sandbox','allow-scripts');next.style.background='#000';next.addEventListener('load',()=>{next.dataset.loaded='true'},{once:true});next.src='/features/limited-aura.html?v=offline-aura-20261205'+(navigator.onLine?'':'&offline=1');frame=next;host.append(next)};requestAnimationFrame(()=>requestAnimationFrame(()=>{if('requestIdleCallback' in window)requestIdleCallback(start,{timeout:700});else setTimeout(start,100)}))}
 if(!canAnimate()&&frame){frame.remove();frame=null}
 if(!canAnimate()){delete root.dataset.limitedMotion;observer?.disconnect();observer=null;document.querySelectorAll('.limited-reveal').forEach(reveal);return}
 if(observer||!('IntersectionObserver' in window))return;
 observer=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting)reveal(e.target)},{threshold:.01,rootMargin:'0px 0px 70px 0px'});
 root.dataset.limitedMotion='on';scan();
}
const nav=document.querySelector('.limited-nav'), menu=nav?.querySelector('[data-limited-click="studioSidebarToggle"]');
function syncMenu(){const open=matchMedia('(max-width:810px)').matches?root.dataset.studioMobileMenu==='open':root.dataset.studioNav!=='closed';menu?.setAttribute('aria-expanded',String(open));menu?.setAttribute('aria-label',open?'Close full navigation':'Open full navigation')}
nav?.addEventListener('click',e=>{const t=e.target.closest('[data-limited-click]');if(t){document.getElementById(t.dataset.limitedClick)?.click();syncMenu()}if(e.target.closest('[data-limited-tests]')){const link=document.getElementById('testsLink');if(link)link.click();else location.assign('/tests')}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-go]');if(!t)return;const go=t.dataset.go;nav?.querySelectorAll('.limited-pill [data-go]').forEach(el=>{const selected=el.dataset.go===go;el.classList.toggle('active',selected);if(selected)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')})});
document.addEventListener('focusin',e=>{const el=e.target.closest('.limited-reveal');if(el)reveal(el)});
new MutationObserver(()=>{update();syncMenu()}).observe(root,{attributes:true,attributeFilter:['data-tone','data-ui-mode','data-motion','data-ultra-low','data-studio-nav','data-studio-mobile-menu']});
// Avoid whole-page reveal scans for chat text, toasts, timers and unrelated mutations.
new MutationObserver(records=>{if(records.some(record=>{const target=record.target;return target.nodeType===1&&(target.closest('#pdfGrid,#announcementGrid,#newSchoolPlanner,#experienceHub,.feature-strip,#crimsonLiveSummary,.footer-grid')||[...record.addedNodes,...record.removedNodes].some(node=>node.nodeType===1&&(node.matches(targetSelector)||node.querySelector(targetSelector))))}))schedule()}).observe(document.body,{childList:true,subtree:true});
function networkChanged(){if(frame){frame.remove();frame=null}update()}
window.addEventListener('online',networkChanged);window.addEventListener('offline',networkChanged);media.addEventListener?.('change',update);window.addEventListener('resize',syncMenu,{passive:true});syncMenu();update();
})();
