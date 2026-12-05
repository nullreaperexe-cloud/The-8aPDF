/* Install/update the public offline worker on the first supported visit. No permission prompts. */
(()=>{'use strict';
 if(!window.isSecureContext||!('serviceWorker' in navigator))return;
 async function register(){try{const r=await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'});if(navigator.onLine)r.update().catch(()=>{});await navigator.serviceWorker.ready;document.dispatchEvent(new Event('8apdf:offline-worker-ready'))}catch{}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',register,{once:true});else register();
 window.addEventListener('online',()=>navigator.serviceWorker.getRegistration('/').then(r=>r?.update()).catch(()=>{}));
})();