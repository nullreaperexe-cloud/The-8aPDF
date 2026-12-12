/* Exact original shader scene. No external network, remote iframe, or substitute gradient.
 * The original scene and matching SDK are bundled together and precached by the service worker. */
(()=>{'use strict';
 const BUNDLE='/features/aura-local-runtime.js?v=scene-1.4.31';
 let loading=null,sourceElement=null,sequence=0;
 function loadBundle(){
  if(window.UnicornStudio?.addScene&&window.__8apdfOriginalScene?.id==='vTTCp5g4cVl9nwjlT56Z')return Promise.resolve();
  if(loading)return loading;
  loading=new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src=BUNDLE;tag.async=true;
   tag.onload=()=>{if(window.UnicornStudio?.addScene&&window.__8apdfOriginalScene?.id==='vTTCp5g4cVl9nwjlT56Z')resolve();else reject(Error('Original aura bundle incomplete'))};
   tag.onerror=()=>{tag.remove();reject(Error('Original aura bundle unavailable'))};document.head.append(tag);
  }).catch(e=>{loading=null;throw e});return loading;
 }
 function sceneSource(){if(sourceElement?.isConnected)return sourceElement.id;sourceElement=document.createElement('script');sourceElement.type='application/json';sourceElement.id='8apdf-original-scene-data';sourceElement.textContent=JSON.stringify(window.__8apdfOriginalScene);document.head.append(sourceElement);return sourceElement.id}
 function mount(host){
  if(!host)return ()=>{};
  host.classList.remove('local-aura');host.dataset.auraState='loading';
  let alive=true,scene=null,layer=null,raf=0,timer=0,scrollTimer=0,scrolling=false,inView=true,observer=null;
  const sync=()=>{if(scene)scene.paused=document.hidden||scrolling||!inView};
  const onScroll=()=>{if(!scene||!inView)return;scrolling=true;sync();clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{scrolling=false;sync()},150)};
  document.addEventListener('visibilitychange',sync);window.addEventListener('scroll',onScroll,{passive:true,capture:true});
  if('IntersectionObserver' in window){observer=new IntersectionObserver(entries=>{inView=entries.some(e=>e.isIntersecting);sync()},{threshold:0});observer.observe(host)}
  const fail=error=>{if(!alive)return;host.dataset.auraState='error';console.warn('8aPDF original aura:',error?.message||error);if(scene){try{scene.destroy()}catch{}scene=null}layer?.remove();layer=null};
  async function start(){
   try{
    await loadBundle();if(!alive)return;
    if(!host.isConnected)return;
    layer=document.createElement('div');layer.id='8apdf-original-aura-'+(++sequence);layer.className='8apdf-original-canvas';layer.setAttribute('aria-hidden','true');layer.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden';
    host.append(layer);
    const mobile=matchMedia('(max-width:810px)').matches;
    const current=await window.UnicornStudio.addScene({element:layer,filePath:sceneSource(),projectId:'vTTCp5g4cVl9nwjlT56Z',dpi:mobile?.8:Math.min(1,window.devicePixelRatio||1),fps:mobile?24:30,scale:1,lazyLoad:false,interactivity:{mouse:{disabled:true}}});
    if(!alive){current?.destroy?.();return}scene=current;sync();
    if(!scene?.curtain?.gl)throw Error('WebGL context unavailable');
    const canvas=scene.curtain.canvas||layer.querySelector('canvas');
    if(!canvas)throw Error('Original canvas unavailable');
    canvas.style.pointerEvents='none';canvas.setAttribute('aria-hidden','true');
    canvas.addEventListener('webglcontextlost',()=>{if(alive)host.dataset.auraState='context-lost'});
    const started=performance.now();
    function verify(){if(!alive||!scene)return;if(scene.initialized&&canvas.width>0&&canvas.height>0){scene.renderFrame?.();host.dataset.auraState='ready';return}if(performance.now()-started>20000){fail(Error('Shader initialization timed out'));return}raf=requestAnimationFrame(verify)}
    verify();
   }catch(e){fail(e)}
  }
  start();
  return ()=>{alive=false;cancelAnimationFrame(raf);clearTimeout(timer);clearTimeout(scrollTimer);observer?.disconnect();document.removeEventListener('visibilitychange',sync);window.removeEventListener('scroll',onScroll,true);try{scene?.destroy?.()}catch{}layer?.remove();if(host.dataset.auraState)delete host.dataset.auraState};
 }
 window.__8apdfAura={mount,preload:loadBundle};
 // Load the shader only when a visible scene actually requests it.
})();