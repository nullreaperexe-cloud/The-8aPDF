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
let current=null,last=null,frame=0;
function settle(){if(!current)return;for(const key of ['--crimson-rotate-x','--crimson-rotate-y','--crimson-pointer-x','--crimson-pointer-y'])current.style.removeProperty(key);current=null;}
function paint(){frame=0;if(!current||!last||!current.isConnected)return;const b=current.getBoundingClientRect();if(b.width<20||b.height<20)return;const x=Math.max(-.5,Math.min(.5,(last.x-b.left)/b.width-.5)),y=Math.max(-.5,Math.min(.5,(last.y-b.top)/b.height-.5));current.style.setProperty('--crimson-pointer-x',((x+.5)*100).toFixed(2)+'%');current.style.setProperty('--crimson-pointer-y',((y+.5)*100).toFixed(2)+'%');current.style.setProperty('--crimson-rotate-x',(-y*5).toFixed(2)+'deg');current.style.setProperty('--crimson-rotate-y',(x*5).toFixed(2)+'deg');}
document.addEventListener('pointermove',event=>{if(!finePointer()){settle();return}const card=event.target.closest('#pdfGrid>.pdf-card,#announcementGrid>.notice-card');if(current!==card){settle();current=card}if(!current)return;last={x:event.clientX,y:event.clientY};if(!frame)frame=requestAnimationFrame(paint);},{passive:true});
document.addEventListener('pointerout',event=>{if(current&&!current.contains(event.relatedTarget))settle();},{passive:true});
addEventListener('blur',settle);
})();
