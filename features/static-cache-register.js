/* Install/update the public offline worker on the first supported visit. No permission prompts. */
(()=>{'use strict';
 if(!window.isSecureContext||!('serviceWorker' in navigator))return;
 async function register(){try{const r=await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'});if(navigator.onLine)r.update().catch(()=>{});await navigator.serviceWorker.ready;document.dispatchEvent(new Event('8apdf:offline-worker-ready'))}catch{}}
 // Register after first paint; avoid competing with initial navigation for asset bandwidth.
 function schedule(){if(window.requestIdleCallback)requestIdleCallback(register,{timeout:5000});else setTimeout(register,1500)}
 if(document.readyState==='complete')schedule();else window.addEventListener('load',schedule,{once:true});
 window.addEventListener('online',()=>navigator.serviceWorker.getRegistration('/').then(r=>r?.update()).catch(()=>{}));
})();