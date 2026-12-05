/* Pointer tilt with a stable hit area and one scheduled update per frame. */
(()=>{'use strict';
const root=document.documentElement;
const fine=matchMedia('(hover:hover) and (pointer:fine)');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let preferenceRoot=root;
try{if(parent!==window&&parent.document?.documentElement)preferenceRoot=parent.document.documentElement}catch{}
const catalogue='#pdfGrid>.pdf-card,#announcementGrid>.notice-card';
const surfaces=catalogue+',.feature,.widget,.experience-tile,.planner-task,.todo-section,.limited-tool .explorer-card,.limited-tool .calendar-date,.limited-tool .calendar-summary,.limited-tool .calendar-selection,.ap-about .grid article';
let active=null,bounds=null,point=null,frame=0,pressed=null;
const disabled=()=>reduced.matches||preferenceRoot.dataset.motion==='off'||preferenceRoot.dataset.ultraLow==='on';
function settle(){
 if(pressed)return;
 if(frame)cancelAnimationFrame(frame);frame=0;
 if(active){active.classList.remove('ap-motion-hover');active.style.removeProperty('--crimson-rotate-x');active.style.removeProperty('--crimson-rotate-y')}
 active=null;bounds=null;point=null;
}
function sync(){
 root.toggleAttribute('data-ap-motion-disabled',disabled());
 if(disabled()||!fine.matches)settle();
}
const inside=(p,b,pad=6)=>p.x>=b.left-pad&&p.x<=b.left+b.width+pad&&p.y>=b.top-pad&&p.y<=b.top+b.height+pad;
function enter(el){
 settle();active=el;
 const box=el.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
 bounds={left:box.left+(box.width-w)/2,top:box.top+(box.height-h)/2,width:w,height:h};
 active.classList.add('ap-motion-hover');
}
const clamp=n=>Math.max(-.5,Math.min(.5,n));
function paint(){
 frame=0;if(!active||!active.isConnected||!point||!bounds||disabled()||!fine.matches){settle();return}
 if(!bounds.width||!bounds.height)return;
 const x=clamp((point.x-bounds.left)/bounds.width-.5),y=clamp((point.y-bounds.top)/bounds.height-.5);
 const magnitude=active.matches(catalogue)?3.6:3.2;
 active.style.setProperty('--crimson-rotate-x',(-y*magnitude).toFixed(2)+'deg');
 active.style.setProperty('--crimson-rotate-y',(x*magnitude).toFixed(2)+'deg');
}
function track(e){
 if(pressed||e.buttons)return;
 if(e.pointerType!=='mouse'||disabled()||!fine.matches){settle();return}
 const p={x:e.clientX,y:e.clientY};
 let next=e.target.closest?.(surfaces);
 if(next?.closest('#workspacePage[hidden],#settingsPanel:not(.open),[hidden]'))next=null;
 // Ignore transformed-edge pointerout events: retain the current card until
 // the cursor actually leaves its original rectangle, with a tiny tolerance.
 if(active?.isConnected&&bounds&&inside(p,bounds)&&(!next||next===active||next.contains(active)))next=active;
 if(!next){settle();return}
 if(next!==active)enter(next);
 point=p;if(!frame)frame=requestAnimationFrame(paint);
}
document.addEventListener('pointermove',track,{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget)settle()},{passive:true});
// Keep the clicked element exactly where the pointer pressed it. The old
// pointerdown reset moved a lifted card before pointerup, losing clicks.
document.addEventListener('pointerdown',e=>{
 if(!active||pressed||!active.matches(catalogue)||!active.contains(e.target)||e.pointerType!=='mouse')return;
 if(frame)cancelAnimationFrame(frame);frame=0;
 const el=active;
 const matrix=getComputedStyle(el).transform;
 pressed={el,transform:el.style.getPropertyValue('transform'),transformPriority:el.style.getPropertyPriority('transform'),transition:el.style.getPropertyValue('transition'),transitionPriority:el.style.getPropertyPriority('transition')};
 el.style.setProperty('transition','none','important');
 el.style.setProperty('transform',matrix,'important');
},{passive:true,capture:true});
function release(){
 if(!pressed)return;
 const {el,transform,transformPriority,transition,transitionPriority}=pressed;
 pressed=null;
 if(transform)el.style.setProperty('transform',transform,transformPriority);else el.style.removeProperty('transform');
 if(transition)el.style.setProperty('transition',transition,transitionPriority);else el.style.removeProperty('transition');
 if(disabled()||!el.isConnected)settle();
}
let releaseTimer=0;
function afterPointer(){clearTimeout(releaseTimer);releaseTimer=setTimeout(release,0)}
document.addEventListener('pointerup',afterPointer,{passive:true,capture:true});
document.addEventListener('pointercancel',()=>{release();settle()},{passive:true,capture:true});
window.addEventListener('blur',()=>{release();settle()});
window.addEventListener('scroll',settle,{passive:true,capture:true});
window.addEventListener('resize',settle,{passive:true});
window.addEventListener('blur',settle);
document.addEventListener('visibilitychange',()=>{if(document.hidden)settle()});
reduced.addEventListener?.('change',sync);fine.addEventListener?.('change',sync);
new MutationObserver(sync).observe(preferenceRoot,{attributes:true,attributeFilter:['data-motion','data-ultra-low']});
sync();
})();
