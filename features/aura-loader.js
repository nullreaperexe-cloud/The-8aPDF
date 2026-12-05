/* Original published Unicorn scene + pinned SDK, persisted on the first online visit.
 * A sandboxed srcdoc renders the cached scene without making an iframe network navigation.
 * A failed load never paints a browser error document. */
(()=>{'use strict';
 const PROJECT='vTTCp5g4cVl9nwjlT56Z',CACHE='8apdf-original-aura-v1';
 const SOURCE='/features/aura-source.json',RUNTIME='/features/aura-runtime.js';
 const REMOTE_SOURCE='https://storage.googleapis.com/unicornstudio-production/embeds/'+PROJECT;
 const REMOTE_RUNTIME='https://cdn.jsdelivr.net/gh/hiunicornstudio/unicornstudio.js@v2.1.4/dist/unicornStudio.umd.js';
 let pending;
 const canCache=()=>typeof caches!=='undefined';
 const validScene=x=>x&&typeof x==='object'&&x.options&&(Array.isArray(x.layers)||Array.isArray(x.history));
 const validRuntime=x=>typeof x==='string'&&x.length>40000&&x.length<2500000&&x.includes('UnicornStudio')&&x.includes('addScene');
 async function read(path){try{if(!canCache())return null;return await (await caches.open(CACHE)).match(location.origin+path)}catch{return null}}
 async function save(path,text,type){try{if(canCache())await (await caches.open(CACHE)).put(location.origin+path,new Response(text,{headers:{'Content-Type':type}}))}catch{}}
 async function requestText(path,remote,validate){for(const url of [path,remote]){const c=new AbortController(),timer=setTimeout(()=>c.abort(),12000);try{const res=await fetch(url,{credentials:'omit',cache:'no-store',signal:c.signal});if(!res.ok)continue;const raw=await res.text();if(raw.length<15000000&&validate(raw))return raw}catch{}finally{clearTimeout(timer)}}throw Error('Original aura asset unavailable')}
 const sceneCheck=t=>{try{return validScene(JSON.parse(t))}catch{return false}};
 // Only public, explicitly allowed scene media is embedded. Never request private data or credentials.
 const allowedMedia=u=>{try{const x=new URL(u);return x.protocol==='https:'&&!x.username&&!x.password&&['assets.unicorn.studio','storage.googleapis.com','cdn.jsdelivr.net','images.unsplash.com'].includes(x.hostname)&&(/\.(?:png|jpe?g|webp|avif|gif|svg|woff2?|glb|gltf|mp4|webm)(?:$|\?)/i.test(x.pathname)||x.hostname==='assets.unicorn.studio'&&x.pathname.startsWith('/media/'))}catch{return false}};
 async function inlineMedia(scene){const urls=new Set();function collect(x){if(typeof x==='string'){if(allowedMedia(x))urls.add(x);return}if(x&&typeof x==='object')for(const v of Object.values(x))collect(v)}collect(scene);const map=new Map();let total=0;for(const url of [...urls].slice(0,24)){const c=new AbortController(),timer=setTimeout(()=>c.abort(),9000);try{const r=await fetch(url,{credentials:'omit',signal:c.signal});if(!r.ok||Number(r.headers.get('content-length')||0)>6000000)continue;const b=await r.blob();if(b.size>6000000||total+b.size>16000000||!/^(image\/|font\/|video\/|model\/|application\/(?:octet-stream|font|gltf))/.test(b.type))continue;const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(b)});map.set(url,data);total+=b.size}catch{}finally{clearTimeout(timer)}}function rewrite(x){if(typeof x==='string')return map.get(x)||x;if(Array.isArray(x))return x.map(rewrite);if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).map(([k,v])=>[k,rewrite(v)]));return x}return rewrite(scene)}
 async function getBundle(){
  if(pending)return pending;
  pending=(async()=>{const [sr,rr]=await Promise.all([read(SOURCE),read(RUNTIME)]);let sceneText=await sr?.text(),sdk=await rr?.text();if(sceneCheck(sceneText)&&validRuntime(sdk))return {sceneText,sdk};
   const [original,script]=await Promise.all([sceneCheck(sceneText)?sceneText:requestText(SOURCE,REMOTE_SOURCE,sceneCheck),validRuntime(sdk)?sdk:requestText(RUNTIME,REMOTE_RUNTIME,validRuntime)]);
   const local=JSON.stringify(await inlineMedia(JSON.parse(original)));await Promise.all([save(SOURCE,local,'application/json'),save(RUNTIME,script,'application/javascript')]);return {sceneText:local,sdk:script};
  })().catch(e=>{pending=null;throw e});return pending;
 }
 const scriptSafe=s=>s.replace(/<\/script/gi,'<\\/script');
 function documentFor(bundle){
  const data=bundle.sceneText.replace(/</g,'\\u003c');
  const runner="(async()=>{try{const mobile=matchMedia('(max-width:810px)').matches;const scene=await UnicornStudio.addScene({elementId:'scene',filePath:'original-scene',dpi:mobile?1:1.5,fps:mobile?30:60,lazyLoad:false});const canvas=document.querySelector('#scene canvas');if(!scene||!canvas||!canvas.width||!canvas.height)throw Error('Canvas unavailable');requestAnimationFrame(()=>requestAnimationFrame(()=>parent.postMessage({type:'8apdf:aura-rendered'},'*')));canvas.addEventListener('webglcontextlost',()=>parent.postMessage({type:'8apdf:aura-failed'},'*'))}catch(e){parent.postMessage({type:'8apdf:aura-failed'},'*')}})();";
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><style>html,body,#scene{width:100%;height:100%;margin:0;overflow:hidden;background:#000}canvas{display:block}</style></head><body><div id="scene"></div><script type="application/json" id="original-scene">'+data+'</script><script>'+scriptSafe(bundle.sdk)+'</script><script>'+runner+'</script></body></html>';
 }
 function mount(host){
  if(!host)return ()=>{};
  host.classList.remove('local-aura');
  let alive=true,ready=false,timer=0,legacy=false;
  const frame=document.createElement('iframe');
  frame.title='Original 8aPDF animated background';frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.setAttribute('sandbox','allow-scripts');
  frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none;background:#000;visibility:hidden;opacity:0;z-index:1';
  function remove(){clearTimeout(timer);window.removeEventListener('message',receive);frame.remove()}
  function fallback(){if(!alive)return;clearTimeout(timer);ready=false;delete frame.dataset.auraReady;frame.style.visibility='hidden';frame.style.opacity='0';if(!legacy&&navigator.onLine){legacy=true;frame.removeAttribute('srcdoc');frame.src='/features/limited-aura.html?v=original-aura-20261205';timer=setTimeout(remove,25000)}else remove()}
  function receive(event){if(!alive||event.source!==frame.contentWindow||event.origin!=='null')return;if(event.data?.type==='8apdf:aura-failed'){fallback();return}if(event.data?.type!=='8apdf:aura-rendered'||ready)return;ready=true;clearTimeout(timer);frame.dataset.auraReady='true';frame.style.visibility='visible';frame.style.opacity='1'}
  window.addEventListener('message',receive);frame.addEventListener('error',fallback);host.append(frame);
  getBundle().then(bundle=>{if(!alive)return;frame.srcdoc=documentFor(bundle);timer=setTimeout(fallback,25000)}).catch(fallback);
  return ()=>{alive=false;remove()};
 }
 window.__8apdfAura={mount,preload:getBundle};
 // Warm the exact scene even when a user temporarily disables motion.
 if(navigator.onLine){const warm=()=>getBundle().catch(()=>{});if('requestIdleCallback'in window)requestIdleCallback(warm,{timeout:2500});else setTimeout(warm,1000)}
})();