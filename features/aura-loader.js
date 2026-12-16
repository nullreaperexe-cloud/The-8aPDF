/* Adaptive original aura: keep the original shader when available, never cover the local fallback until ready. */
(()=>{'use strict';
 const BUNDLE='/features/aura-local-runtime.js?v=scene-1.4.31';
 let loading=null,sourceElement=null,sequence=0;
 function loadBundle(){
  if(window.UnicornStudio?.addScene&&window.__8apdfOriginalScene?.id==='vTTCp5g4cVl9nwjlT56Z')return Promise.resolve();
  if(loading)return loading;
  loading=new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src=BUNDLE;tag.async=true;
   const timeout=setTimeout(()=>{tag.remove();reject(Error('Original aura bundle timed out'))},10000);
   tag.onload=()=>{clearTimeout(timeout);if(window.UnicornStudio?.addScene&&window.__8apdfOriginalScene?.id==='vTTCp5g4cVl9nwjlT56Z')resolve();else reject(Error('Original aura bundle incomplete'))};
   tag.onerror=()=>{clearTimeout(timeout);tag.remove();reject(Error('Original aura bundle unavailable'))};document.head.append(tag);
  }).catch(e=>{loading=null;throw e});return loading;
 }
 function sceneSource(){if(sourceElement?.isConnected)return sourceElement.id;sourceElement=document.createElement('script');sourceElement.type='application/json';sourceElement.id='8apdf-original-scene-data';sourceElement.textContent=JSON.stringify(window.__8apdfOriginalScene);document.head.append(sourceElement);return sourceElement.id}
 function mount(host){
  if(!host)return ()=>{};
  host.classList.remove('local-aura');host.dataset.auraState='loading';
  let alive=true,failed=false,scene=null,layer=null,raf=0,timer=0,observer=null,inView=true,started=0,frameCount=0;
  const mobile=matchMedia('(max-width:810px)').matches;
  const weak=(navigator.hardwareConcurrency>0&&navigator.hardwareConcurrency<=4)||(navigator.deviceMemory>0&&navigator.deviceMemory<=4)||mobile;
  const sync=()=>{const visible=!document.hidden&&inView;host.dataset.auraVisible=visible?'on':'off';if(scene)scene.paused=!visible};
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{inView=entries.some(e=>e.isIntersecting);sync()},{threshold:0});observer.observe(host)}
  sync();
  function release(){clearTimeout(timer);cancelAnimationFrame(raf);try{scene?.destroy?.()}catch{}scene=null;layer?.remove();layer=null}
  const fail=error=>{if(!alive||failed)return;failed=true;host.dataset.auraState='error';release();console.warn('8aPDF aura fallback:',error?.message||error)};
  async function start(){
   try{
    await loadBundle();if(!alive||failed||!host.isConnected)return;
    const bounds=host.getBoundingClientRect();
    if(!bounds.width||!bounds.height)throw Error('Aura host has no render area');
    const dpi=Math.min(weak?.55:1,Math.max(.30,Math.sqrt((weak?280000:850000)/(bounds.width*bounds.height))),window.devicePixelRatio||1);
    layer=document.createElement('div');layer.id='8apdf-original-aura-'+(++sequence);layer.className='8apdf-original-canvas';layer.setAttribute('aria-hidden','true');layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden';
    host.append(layer);
    timer=setTimeout(()=>fail(Error('Shader initialization timed out')),9000);
    const current=await window.UnicornStudio.addScene({element:layer,filePath:sceneSource(),projectId:'vTTCp5g4cVl9nwjlT56Z',dpi,fps:weak?24:30,scale:1,lazyLoad:false,interactivity:{mouse:{disabled:true}}});
    if(!alive||failed){try{current?.destroy?.()}catch{}return}scene=current;
    if(!scene?.curtain?.gl)throw Error('WebGL context unavailable');
    const canvas=scene.curtain.canvas||layer.querySelector('canvas');
    if(!canvas)throw Error('Original canvas unavailable');
    canvas.style.pointerEvents='none';canvas.setAttribute('aria-hidden','true');
    canvas.addEventListener('webglcontextlost',()=>{fail(Error('WebGL context lost'))},{once:true});
    function verify(){
     if(!alive||failed||!scene)return;
     if(scene.initialized&&canvas.width>0&&canvas.height>0){
      scene.renderFrame?.();clearTimeout(timer);host.dataset.auraState='ready';sync();
      // Measure main-thread responsiveness over multiple visible windows. Avoid keeping
      // an expensive shader alive on a device that cannot sustain smooth interaction.
      let poor=0;
      function monitor(now){
       if(!alive||failed||!scene)return;
       if(document.hidden||!inView){started=0;frameCount=0;poor=0;}
       else if(!started){started=now;frameCount=0;}
       else{frameCount++;if(now-started>=3000){const rate=frameCount*1000/(now-started);poor=rate<18?poor+1:0;started=now;frameCount=0;if(poor>=2){fail(Error('Device cannot sustain shader playback'));return}}}
       raf=requestAnimationFrame(monitor);
      }
      raf=requestAnimationFrame(monitor);return;
     }
     raf=requestAnimationFrame(verify);
    }
    verify();
   }catch(e){fail(e)}
  }
  start();
  return ()=>{alive=false;release();observer?.disconnect();document.removeEventListener('visibilitychange',sync);delete host.dataset.auraState;delete host.dataset.auraVisible};
 }
 window.__8apdfAura={mount,preload:loadBundle};
})();
