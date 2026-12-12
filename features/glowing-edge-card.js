/* One delegated, frame-smoothed pointer effect. No React or per-card timers. */
(()=>{
'use strict';
const root=document.documentElement;
const selector='#pdfGrid>.pdf-card,#announcementGrid>.notice-card';
const fine=matchMedia('(hover:hover) and (pointer:fine)');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const disabled=()=>!fine.matches||reduced.matches||root.dataset.motion==='off'||root.dataset.ultraLow==='on'||root.hasAttribute('data-ap-motion-disabled');
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
let active=null,layer=null,bounds=null,frame=0,last=0,current=null,target=null;
function mount(card){
 let node=card.querySelector(':scope > .ap-glowing-edge');
 if(!node){
  node=document.createElement('span');
  node.className='ap-glowing-edge';
  node.setAttribute('aria-hidden','true');
  card.append(node);
 }
 return node;
}
// Mount the decorative layer only when a pointer actually enters a card.
// Focus rings are still supplied by the existing native button styles.
for(const id of ['pdfGrid','announcementGrid']){
 const grid=document.getElementById(id);
 if(grid)new MutationObserver(()=>{if(active&&!active.isConnected)settle()}).observe(grid,{childList:true});
}
function settle(){
 if(frame)cancelAnimationFrame(frame);
 frame=0;last=0;
 if(active)active.classList.remove('ap-edge-tracking');
 active=layer=bounds=current=target=null;
}
function position(e){
 const x=clamp((e.clientX-bounds.left)/bounds.width);
 const y=clamp((e.clientY-bounds.top)/bounds.height);
 const edge=Math.max(Math.abs(x-.5)*2,Math.abs(y-.5)*2);
 return {x,y,power:.22+.78*Math.pow(edge,.68)};
}
function draw(){
 layer.style.setProperty('--edge-x',(current.x*100).toFixed(2)+'%');
 layer.style.setProperty('--edge-y',(current.y*100).toFixed(2)+'%');
 layer.style.setProperty('--edge-power',current.power.toFixed(3));
}
function paint(now){
 frame=0;
 if(!active?.isConnected||disabled()||!target){settle();return}
 if(last&&now-last<32){frame=requestAnimationFrame(paint);return}
 const dt=last?Math.min(now-last,80):33.3;last=now;
 const a=1-Math.exp(-dt/65);
 for(const key of ['x','y','power'])current[key]+=(target[key]-current[key])*a;
 const distance=Math.max(...['x','y','power'].map(k=>Math.abs(target[k]-current[k])));
 if(distance<.008){current={...target};draw();last=0;return}
 draw();
 frame=requestAnimationFrame(paint);
}
function track(e){
 if(e.pointerType!=='mouse'||e.buttons||disabled()){settle();return}
 const card=e.target.closest?.(selector);
 if(!card||card.closest('[hidden]')){settle();return}
 if(card!==active){
  settle();
  bounds=card.getBoundingClientRect();
  if(!bounds.width||!bounds.height)return;
  active=card;layer=mount(card);
  target=position(e);current={...target};draw();
  active.classList.add('ap-edge-tracking');
 }else target=position(e);
 if(!frame)frame=requestAnimationFrame(paint);
}
document.addEventListener('pointermove',track,{passive:true});
document.addEventListener('focusin',e=>{const card=e.target.closest?.(selector);if(card&&!disabled())mount(card)},{passive:true});
document.addEventListener('pointerout',e=>{if(!e.relatedTarget||!e.relatedTarget.closest?.(selector))settle()},{passive:true});
window.addEventListener('scroll',settle,{capture:true,passive:true});
window.addEventListener('resize',settle,{passive:true});
window.addEventListener('blur',settle);
document.addEventListener('visibilitychange',()=>{if(document.hidden)settle()});
fine.addEventListener?.('change',settle);reduced.addEventListener?.('change',settle);
new MutationObserver(()=>{if(disabled())settle()}).observe(root,{attributes:true,attributeFilter:['data-motion','data-ultra-low','data-ap-motion-disabled']});
})();
