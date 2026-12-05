/* 8aPDF Crimson V6 interaction layer — progressive enhancement only.
   Does not replace original PDF, announcement, filter, timetable, chat or music handlers. */
(()=>{'use strict';
const root=document.documentElement;
if(root.dataset.crimsonUi!=='on')return;
const $=id=>document.getElementById(id);
const reduceMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||root.dataset.motion==='off'||root.dataset.ultraLow==='on';
const finePointer=()=>matchMedia('(pointer:fine) and (hover:hover)').matches&&!reduceMotion();
if(!$('crimsonSky')){
 const sky=document.createElement('div');
 sky.id='crimsonSky';sky.setAttribute('aria-hidden','true');
 sky.innerHTML='<i class="crimson-grid"></i><i class="crimson-orb"></i><i class="crimson-star"></i><i class="crimson-star two"></i>';
 document.body.insertBefore(sky,document.body.firstChild);
}
/* Floating, screen-reader-friendly theme switch, synced to the existing preference engine. */
const toggle=document.createElement('button');
toggle.id='crimsonThemeToggle';toggle.type='button';
toggle.setAttribute('aria-label','Switch to light theme');
toggle.title='Switch to light theme';
const sun='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
const moon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.1 15.4A8.6 8.6 0 0 1 8.6 3.9a8.7 8.7 0 1 0 11.5 11.5Z"/></svg>';
function updateThemeButton(){
 const isLight=root.dataset.tone==='light';
 toggle.innerHTML=(isLight?moon:sun);
 toggle.setAttribute('aria-label',isLight?'Switch to dark theme':'Switch to light theme');
 toggle.setAttribute('title',isLight?'Switch to dark theme':'Switch to light theme');
 toggle.setAttribute('aria-pressed',String(isLight));
}
toggle.addEventListener('click',()=>{
 const next=root.dataset.tone==='light'?'pure-black':'light';
 if(typeof window.__8apdfSetWorkspaceTheme==='function'){
   window.__8apdfSetWorkspaceTheme(next);
 }else{
   try{
    const key='8apdf_ws_v4_preferences';
    const old=JSON.parse(localStorage.getItem(key)||'{}');
    old.theme=next;localStorage.setItem(key,JSON.stringify(old));
   }catch{}
   root.dataset.tone=next==='light'?'light':'dark';
   root.dataset.theme=next;
 }
 updateThemeButton();
});
document.body.appendChild(toggle);
const themeObserver=new MutationObserver(updateThemeButton);
themeObserver.observe(root,{attributes:true,attributeFilter:['data-tone']});
updateThemeButton();
/* Cards and controls are visible immediately. Do not hide or replay entrance animations on refresh or catalogue replacement. CSS hover motion remains below. */
/* CSS owns the transform transition on both themes; no inline transform jumps. */
// Cache the card's rest-sized bounds: reading its moving transform every
// pointer event creates a feedback loop and makes the tilt jitter.
let current=null,bounds=null,last=null,frame=0;
const keys=['--crimson-rotate-x','--crimson-rotate-y','--crimson-pointer-x','--crimson-pointer-y'];
const clamp=n=>Math.max(-.5,Math.min(.5,n));
function settle(){
 if(frame)cancelAnimationFrame(frame);
 frame=0;
 if(current)for(const key of keys)current.style.removeProperty(key);
 current=null;bounds=null;last=null;
}
function enter(card){
 settle();current=card;
 const b=card.getBoundingClientRect(),width=card.offsetWidth,height=card.offsetHeight;
 bounds={left:b.left+(b.width-width)/2,top:b.top+(b.height-height)/2,width,height};
}
function paint(){
 frame=0;
 if(!current||!last||!bounds||!current.isConnected||!finePointer()){settle();return}
 if(bounds.width<20||bounds.height<20)return;
 const x=clamp((last.x-bounds.left)/bounds.width-.5),y=clamp((last.y-bounds.top)/bounds.height-.5);
 current.style.setProperty('--crimson-rotate-x',(-y*5).toFixed(2)+'deg');
 current.style.setProperty('--crimson-rotate-y',(x*5).toFixed(2)+'deg');
}
document.addEventListener('pointermove',event=>{
 if(event.pointerType!=='mouse'||!finePointer()){settle();return}
 const card=event.target.closest?.('#pdfGrid>.pdf-card,#announcementGrid>.notice-card');
 if(!card){settle();return}
 if(current!==card)enter(card);
 last={x:event.clientX,y:event.clientY};
 if(!frame)frame=requestAnimationFrame(paint);
},{passive:true});
document.addEventListener('pointerout',event=>{
 if(current&&(!event.relatedTarget||!current.contains(event.relatedTarget)))settle();
},{passive:true});
addEventListener('scroll',settle,{passive:true,capture:true});
addEventListener('resize',settle,{passive:true});
addEventListener('blur',settle);
document.addEventListener('visibilitychange',()=>{if(document.hidden)settle()});
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',settle);
new MutationObserver(()=>{if(!finePointer())settle()}).observe(root,{attributes:true,attributeFilter:['data-motion','data-ultra-low']});
})();
