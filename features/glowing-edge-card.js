/* One delegated edge effect: PDF hover orbits the rounded border; notices keep pointer tracking. */
(()=>{
'use strict';
const root=document.documentElement;
const selector='#pdfGrid>.pdf-card,#announcementGrid>.notice-card';
const fine=matchMedia('(hover:hover) and (pointer:fine)');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const disabled=()=>!fine.matches||reduced.matches||root.dataset.motion==='off'||root.dataset.ultraLow==='on'||root.hasAttribute('data-ap-motion-disabled');
const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
let active=null,layer=null,bounds=null,frame=0,last=0,current=null,target=null,orbit=null,orbitStart=0;
const ORBIT_MS=3600;
function perimeter(w,h,r){
 const a=w-2*r,b=h-2*r,q=Math.PI*r/2;
 return {w,h,r,a,b,q,length:2*a+2*b+4*q};
}
function point(p,distance){
 const {w,h,r,a,b,q,length}=p;
 let d=((distance%length)+length)%length;
 if(d<a)return [r+d,0];d-=a;
 if(d<q){const t=d/r;return [w-r+r*Math.sin(t),r-r*Math.cos(t)]}d-=q;
 if(d<b)return [w,r+d];d-=b;
 if(d<q){const t=d/r;return [w-r+r*Math.cos(t),h-r+r*Math.sin(t)]}d-=q;
 if(d<a)return [w-r-d,h];d-=a;
 if(d<q){const t=d/r;return [r-r*Math.sin(t),h-r+r*Math.cos(t)]}d-=q;
 if(d<b)return [0,h-r-d];d-=b;
 const t=r?d/r:0;return [r-r*Math.cos(t),r-r*Math.sin(t)];
}
function startDistance(p,x,y){
 const {w,h,r,a,b,q}=p;
 const distances=[y,w-x,h-y,x];
 const side=distances.indexOf(Math.min(...distances));
 const clampTo=(v,max)=>Math.max(0,Math.min(max,v));
 if(side===0)return clampTo(x-r,a);
 if(side===1)return a+q+clampTo(y-r,b);
 if(side===2)return a+b+2*q+clampTo(w-r-x,a);
 return 2*a+b+3*q+clampTo(h-r-y,b);
}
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
 active=layer=bounds=current=target=orbit=null;orbitStart=0;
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
 if(orbit){
  if(!orbitStart)orbitStart=now;
  if(!last||now-last>=30){
   const [x,y]=point(orbit,orbit.offset+(now-orbitStart)*orbit.length/ORBIT_MS);
   current={x:x/orbit.w,y:y/orbit.h,power:1};draw();last=now;
  }
  frame=requestAnimationFrame(paint);return;
 }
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
  target=position(e);current={...target};
  if(card.matches('#pdfGrid>.pdf-card')){
   const radius=Math.max(0,Math.min(parseFloat(getComputedStyle(card).borderTopLeftRadius)||0,bounds.width/2,bounds.height/2));
   orbit=perimeter(bounds.width,bounds.height,radius);
   orbit.offset=startDistance(orbit,target.x*bounds.width,target.y*bounds.height);
   const [x,y]=point(orbit,orbit.offset);current={x:x/orbit.w,y:y/orbit.h,power:1};
  }
  draw();
  active.classList.add('ap-edge-tracking');
 }else if(!orbit)target=position(e);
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
