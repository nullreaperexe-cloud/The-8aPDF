/* Native Web Push + public study workspace offline support. Private admin/auth/chat routes are network-only. */
'use strict';
const PUSH_WORKER_VERSION = 'lockscreen-v2';
async function reportDisplay(token, stage, error) {
  if (typeof token !== 'string' || token.length > 1200) return;
  try {
    const response = await fetch('https://uumqvvsfqwpwtwerdylv.supabase.co/functions/v1/school-push', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'receipt', token, stage, error, workerVersion: PUSH_WORKER_VERSION }),
      signal: AbortSignal.timeout(8000)
    });
    await response.body?.cancel();
  } catch { /* Reporting must never prevent the notification from appearing. */ }
}
function safePath(value) {
  try {
    const url = new URL(value || '/', self.location.origin);
    return url.origin === self.location.origin ? url.pathname + url.search + url.hash : '/';
  } catch { return '/'; }
}
/* Offline engine: only public app shell, explicit public assets, normalized catalogue and validated public PDF bytes. */
const STATIC_ASSET_CACHE='8apdf-static-offline-v49';
const PDF_CACHE='8apdf-public-pdfs-v1';
const SHELL='/index.html',READER='/pdf-reader.html';
const pdfRoute=p=>{try{return /^[\p{L}\p{M}\p{N}-]+$/u.test(decodeURIComponent(p.replace(/^\/|\/$/g,'')))}catch{return false}};
const PAGES=new Set(['/','/index.html','/pdfs','/announcements','/updates','/settings','/tasks','/tests','/pdf-explorer','/school-calendar','/exam-dates','/subject-syllabus','/chatbot','/important-messages','/school-reminders','/html','/classic','/classic.html','/novaos.html','/Pdf.html','/Updates.html','/Tasks.html','/Settings.html']);
const TOOL_PAGES=new Set([READER,'/mocktest','/mocktest.html','/school-calendar.html','/exam-hub.html','/pdf-explorer.html','/features/limited-aura.html','/about','/about.html','/school-inbox.html','/messages.html','/music-player.html','/HTML%20CODE.HTML','/pdf.html','/tasks.html','/settings.html','/chatbot.html']);
const TOOL_ALIASES={'/mocktest':'/mocktest.html','/about':'/about.html','/features/limited-aura.html':'/features/limited-aura.html?v=local-original-aura-20261205'};
const REMOTE_STATIC=new Set(['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.58.0/dist/umd/supabase.min.js','https://cdn.jsdelivr.net/npm/iconify-icon@2.1.0/dist/iconify-icon.min.js']);
const ASSETS=["/features/exam-hub.css?v=20261217-premium2","/features/exam-hub.js?v=20261217-premium2","/features/pdf-link-entry.js?v=static-egress-20261228","/shared/pdf-title-routes.js?v=exam-hub-20261217","/features/website-visits.js?v=20261216-2","/features/pdf-preview.js?v=static-egress-20261228","/features/pdf-preview.css?v=preview-download-20261220","/features/glowing-edge-card.css?v=orbit-all-neutral-20261216","/features/glowing-edge-card.js?v=orbit-all-neutral-20261216","/features/light-appearance.css?v=20261206-1","/features/light-tools.css?v=20261206-1","/tool-theme.js?v=20261206-1","/performance-home.css?v=20261030-announcement-fit-v3","/premium-workspace.css?v=20261017-chat-fullbleed","/favicon.png?v=neon-brand-20261205","/manifest.webmanifest?v=launcher-fullbleed-20261205","/title-clarity.css?v=20261103-unlimited-v2","/assets/study-landscape.webp","/assets/study-landscape-mobile.webp","/name-onboarding.js?v=guest-pdf-20261217","/announcement-format.js?v=20261030","/site-unified-font.css?v=unified-20261030-v1","/crimson-v10-onboarding.css?v=red-onboarding-20261116-limited2","/crimson-v11-welcome.css?v=red-welcome-20261116-limited2","/features/study-chat.css?v=finder-preview-links-20261217","/music-launch.css?v=1","/crimson-redesign.css?v=crimson-feature-preserve-20261115-2-limited2","/crimson-redesign-v3.css?v=20261115-superdesign-reference-limited2","/crimson-v3-finishing.css?v=20261115-single-line-hero-limited2","/crimson-v4-no-topbar.css?v=20261115-no-header-limited2","/crimson-v5-hero-first.css?v=20261115-live-release-limited2","/crimson-v6-polish.css?v=20261115-light-motion-limited2","/crimson-v7-search.css?v=20261115-search-desktop-limited2","/crimson-v8-home.css?v=20261115-v8-stats-widgets-limited2","/crimson-v9-logo-motion.css?v=neon-brand-20261205","/features/student-polish.css?v=20261204-2","/features/limited-workspace.css?v=exam-hub-premium-20261217","/features/feature-controls.css?v=uiverse-switch-20261206","/features/ai/composer-polish.css?v=send-uiverse-20261206","/features/compact-study-ui.css?v=20261205-transparent","/features/premium-motion.css?v=20261205-visual-depth","/features/premium-motion.js?v=20261205-visual-depth","/features/orbital-welcome.css?v=20261205-1","/features/orbital-name.css?v=20261205-isolated2","/assets/brand-wordmark.webp?v=neon-brand-20261205","/features/ultra-low-mode.js?v=default-off-20261030","/shared/title-clarity.js?v=20261101-complete-v1","/features/catalogue-ui.js?v=20261204","/features/feature-controls.js?v=exam-hub-20261217","/features/study-experience.js?v=limited4","/features/studio-controls.js?v=limited4","/short-links-ui.js?v=title-links-20261217","/features/sidebar-toggle.js?v=mobile-drawer-20261205-1","/features/ai-chat-client.js?v=finder-preview-links-20261217","/features/study-chat.js?v=finder-preview-links-20261217","/features/workspace-navigation.js?v=limited4","/features/page-router.js?v=title-links-20261217","/features/mobile-ai-viewport.js?v=modular-20261204","/features/school-planner.js?v=performance-20261030","/timetable-tracker.js?v=approved-20261011v1","/compact-notices.js?v=20261013-cycle","/study-intelligence.js?v=compact-20261013","/workspace-upgrade.js?v=light-20261206","/site-polish.js?v=unread-stable-20261013","/test-recognition-client.js?v=20261013","/push-notifications.js?v=20261017-lockscreen-v2","/premium-workspace.js?v=limited4","/workspace-pages.js?v=exam-hub-premium-20261217","/drive-music.js?v=feature-controls-20261205","/music-launch.js?v=1","/features/static-cache-register.js?v=instant-register-20261216","/crimson-v6-motion.js?v=unified-motion-20261205","/crimson-v8-overview.js?v=live-status-20261205","/features/student-polish.js?v=20261204-2","/pdf-explorer.css","/tool-theme.js","/school-calendar-view.js","/features/limited-tools.css?v=4","/features/limited-tools.js?v=4","/pdf-explorer.css?v=20261013-cards","/pdf-explorer.js?v=feature-controls-20261205","/supabase-materials.js","/supabase-announcements.js","/shared/pdf-card.js","/assets/app-icon-192.png?v=neon-brand-20261205","/assets/app-icon-512.png?v=neon-brand-20261205","/assets/maskable-icon-192.png?v=launcher-fullbleed-20261205","/assets/maskable-icon-512.png?v=launcher-fullbleed-20261205","/features/limited-aura.html?v=local-original-aura-20261205","/features/offline-engine.js?v=static-egress-20261228","/school-calendar-client.js?v=offline-calendar-20261205","/shared/school-calendar-core.js?v=20261103-authoritative","/data/school-calendar.json?v=20261103-authoritative","/assets/apple-touch-icon-180.png?v=neon-brand-20261205","/features/limited-ui.css?v=local-original-aura-20261205","/features/app-core.js?v=static-egress-20261228","/features/aura-loader.js?v=adaptive-20261216","/features/limited-ui.js?v=light-20261206","/features/limited-workspace.js?v=local-original-aura-20261205","/assets/apple-touch-icon-180.png","/features/mocktest.css?v=local-original-aura-20261205","/features/mocktest.js?v=local-original-aura-20261205","/features/aura-local-runtime.js?v=scene-1.4.31"];
const assetPaths=new Set(ASSETS.map(p=>p.split('?')[0]));
const publicAsset=p=>assetPaths.has(p)||/^\/(?:features|shared)\/[a-zA-Z0-9_/-]+\.(?:js|css)$/.test(p)&&!p.includes('/admin');
const noCache=p=>/^\/(?:health(?:[/.]|$)|admin(?:[/.]|$)|api(?:\/|$)|chat(?:[/.]|$)|database(?:[/.]|$)|live-database(?:[/.]|$)|notification-settings(?:[/.]|$))/.test(p);
const absolute=p=>new URL(p,self.location.origin).href;
const pdfKey=url=>absolute('/__8apdf_offline/pdf?url='+encodeURIComponent(url));
const recoveryQuery=url=>['code','access_token','refresh_token','token','token_hash','error','invite'].some(k=>url.searchParams.has(k));
const safePdfUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&((u.hostname==='xudhjwojgxblbsebkzso.supabase.co'&&u.pathname.startsWith('/storage/v1/object/public/study-pdfs/'))||(['8apdf.me','www.8apdf.me'].includes(u.hostname)&&u.port===''&&/^\/assets\/study-pdfs\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i.test(u.pathname))||(u.hostname==='edusecure.org'&&/\.pdf$/i.test(u.pathname)));}catch{return false}};
async function fetchTimed(request,ms=8000){const c=new AbortController();const timer=setTimeout(()=>c.abort(),ms);try{return await fetch(request,{signal:c.signal})}finally{clearTimeout(timer)}}
async function cacheAsset(cache,path,previous=[]){try{
 const url=absolute(path);
 // Reuse explicitly versioned and content-hashed resources from compatible builds.
 if(/\?v=/.test(path)||/^\/features\/performance\/css-[a-f0-9]+\.css$/.test(path)){
  for(const old of previous){const saved=await old.match(url);if(saved?.ok){await cache.put(url,saved);return true}}
 }
 const response=await fetchTimed(new Request(url,{cache:'default',credentials:'same-origin',priority:'auto'}),12000);
 if(response.ok&&response.type!=='opaque'&&!response.redirected){await cache.put(url,response);return true}
}catch{}return false}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(STATIC_ASSET_CACHE);
 const previous=await Promise.all((await caches.keys()).filter(k=>k==='8apdf-static-offline-v37'||k==='8apdf-static-offline-v36').map(k=>caches.open(k)));
 if(!await cacheAsset(cache,SHELL))throw Error('Offline app shell unavailable');
 const queue=[...new Set([...TOOL_PAGES].filter(p=>!TOOL_ALIASES[p]).concat(Object.values(TOOL_ALIASES),ASSETS))];
 // Cache only pinned public CDN scripts, never private data.
 const remote=Promise.all([...REMOTE_STATIC].map(async url=>{try{
  for(const old of previous){const cached=await old.match(url);if(cached){await cache.put(url,cached);return}}
  const r=await fetchTimed(new Request(url,{mode:'no-cors',credentials:'omit'}),10000);if(r.ok||r.type==='opaque')await cache.put(url,r)
 }catch{}}));
 // Download static page dependencies in parallel while the document downloads PDFs.
 const slow=self.navigator?.connection?.saveData||/^(slow-2g|2g|3g)$/.test(self.navigator?.connection?.effectiveType||'');
 const failures=[];await Promise.all([remote,...Array.from({length:slow?4:8},async()=>{while(queue.length){const path=queue.shift();if(!await cacheAsset(cache,path,previous))failures.push(path)}})]);
 const required=[READER,'/exam-hub.html','/school-calendar.html','/features/exam-hub.css','/features/exam-hub.js','/features/pdf-link-entry.js','/features/light-appearance.css','/features/light-tools.css','/tool-theme.js','/features/catalogue-ui.js','/features/app-core.js?v=static-egress-20261228','/features/offline-engine.js?v=static-egress-20261228','/announcement-format.js','/features/feature-controls.js','/features/limited-workspace.js','/features/limited-ui.js','/features/aura-loader.js','/features/aura-local-runtime.js'];
 if(failures.some(p=>required.includes(p.split('?')[0])||p.startsWith('/assets/pdfjs-5.4.149/')||p.startsWith('/features/pdf-preview.')))throw Error('Required offline assets unavailable');
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('8apdf-static-')&&k!==STATIC_ASSET_CACHE).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
function offlineMessage(message,status=503){return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>8aPDF Offline</title><body style="background:#09090b;color:#fff;font:16px system-ui;padding:32px"><h1>8aPDF Offline</h1><p>'+message+'</p><a style="color:#93c5fd" href="/">Back to study workspace</a></body>',{status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})}
async function navigation(request,url){
 const cache=await caches.open(STATIC_ASSET_CACHE);
 const p=url.pathname.replace(/\/$/,'')||'/';
 const key=PAGES.has(p)?SHELL:TOOL_ALIASES[p]||(TOOL_PAGES.has(p)?p:pdfRoute(p)?READER:p);
 try{const response=await fetchTimed(request,5500);if(response.ok&&response.headers.get('content-type')?.includes('text/html')&&!response.redirected){try{if(key===SHELL||key===READER){const reader=(await response.clone().text()).includes('data-pdf-reader-only="true"');if(reader===(key===READER))await cache.put(absolute(key),response.clone())}else await cache.put(absolute(key),response.clone())}catch{}}return response}catch{return await cache.match(absolute(key))||offlineMessage('Connect once to finish downloading the offline workspace.')}
}
async function staticAsset(request){const cache=await caches.open(STATIC_ASSET_CACHE);try{const res=await fetchTimed(request,5000);if(res.ok&&res.type!=='opaque'&&!res.redirected){try{await cache.put(request,res.clone())}catch{}}return res}catch{return await cache.match(request)||await cache.match(request,{ignoreSearch:true})||Response.error()}}
async function remoteStatic(request){const cache=await caches.open(STATIC_ASSET_CACHE);const saved=await cache.match(request);if(saved)return saved;try{const r=await fetchTimed(request,6000);if(r.ok||r.type==='opaque')await cache.put(request,r.clone());return r}catch{return Response.error()}}
async function pdfResponse(request,url){
 const target=url.searchParams.get('url');if(!safePdfUrl(target))return offlineMessage('This PDF is not available for offline storage.',404);
 const cache=await caches.open(PDF_CACHE);const saved=await cache.match(pdfKey(target));
 if(!saved)return offlineMessage('This PDF has not been downloaded for offline use. Connect to the internet and open it again.',404);
 const download=url.searchParams.get('download')==='1';
 const headers=new Headers(saved.headers);headers.set('Content-Type','application/pdf');headers.set('X-Content-Type-Options','nosniff');headers.set('Cache-Control','no-store');headers.set('Content-Disposition',download?'attachment; filename="study-material.pdf"':'inline');
 const range=request.headers.get('range');
 if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);const bytes=await saved.arrayBuffer();const size=bytes.byteLength;if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});const from=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));const to=m[1]?(m[2]?Math.min(size-1,Number(m[2])):size-1):size-1;if(from>to||from>=size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+size}});headers.set('Content-Range','bytes '+from+'-'+to+'/'+size);headers.set('Content-Length',String(to-from+1));headers.set('Accept-Ranges','bytes');return new Response(bytes.slice(from,to+1),{status:206,headers})}
 return new Response(saved.body,{status:200,headers});
}
self.addEventListener('fetch',event=>{
 const request=event.request;if(request.method!=='GET')return;const url=new URL(request.url);if(url.origin!==self.location.origin){if(REMOTE_STATIC.has(url.href))event.respondWith(remoteStatic(request));return;}
 if(url.pathname==='/__8apdf_offline/pdf'){event.respondWith(pdfResponse(request,url));return}
 if(recoveryQuery(url))return;
 // Private routes remain network-only. Never cache private pages or sessions.
 if(noCache(url.pathname)||url.pathname==='/chat-frame.html'){if(request.mode==='navigate')event.respondWith(fetch(request).catch(()=>offlineMessage('This feature needs an internet connection. Your private data has not been cached.')));return;}
 if(request.mode==='navigate'){const p=url.pathname.replace(/\/$/,'')||'/';if(PAGES.has(p)||TOOL_PAGES.has(p)||pdfRoute(p))event.respondWith(navigation(request,url));return}
 // The original shader bundle is versioned; never make returning users wait for a network round trip.
 if(url.pathname==='/features/aura-local-runtime.js'&&url.search==='?v=scene-1.4.31'){event.respondWith((async()=>{const cache=await caches.open(STATIC_ASSET_CACHE);return await cache.match(request)||staticAsset(request)})());return}
 // The bundled reader and its worker data are immutable; read local bytes first.
 if(url.pathname.startsWith('/assets/pdfjs-5.4.149/')||url.pathname.startsWith('/features/pdf-preview.')){event.respondWith((async()=>{const cache=await caches.open(STATIC_ASSET_CACHE);return await cache.match(request)||staticAsset(request)})());return}
 if(publicAsset(url.pathname))event.respondWith(staticAsset(request));
});
self.addEventListener('push', event => {
  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data?.json() || {}; }
    catch { payload = { body: event.data?.text() || 'A new school update is available.' }; }
    if (typeof payload !== 'object' || Array.isArray(payload)) payload = {};
    const chatRelated = /^\/chat(?:\/|$)/.test(safePath(payload.url)) || String(payload.type || payload.kind || payload.tag || '').toLowerCase().includes('chat');
    const title = chatRelated ? '8aPDF · New message' : String(payload.title || '8aPDF school update').slice(0, 180);
    const options = {
      body: chatRelated ? 'Unlock Friends Chat to read your message.' : String(payload.body || 'New PDFs or school messages are ready.').slice(0, 250),
      icon: '/assets/app-icon-192.png?v=neon-brand-20261205', badge: '/assets/app-icon-192.png?v=neon-brand-20261205',
      tag: String(payload.tag || '8apdf-school-update').slice(0, 100),
      renotify: true, silent: false, vibrate: [200, 100, 200], requireInteraction: true,
      data: { path: safePath(payload.url) }
    };
    try {
      await self.registration.showNotification(title, options);
    } catch {
      // Older browsers may reject an optional presentation setting. Still show
      // the native notification with the universally supported options.
      try { await self.registration.showNotification(title, { body: options.body, tag: options.tag, data: options.data }); }
      catch (error) { await reportDisplay(payload.receiptToken, 'error', error?.name || 'NotificationError'); return; }
    }
    await reportDisplay(payload.receiptToken, 'shown');
  })());
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const path = safePath(event.notification.data?.path);
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (existing) {
      // Navigation also works if the focused tab has not loaded the SPA bridge.
      try { const target = await existing.navigate(path); if (target) { await target.focus(); return; } }
      catch { /* A disappearing tab is handled by opening a fresh window. */ }
    }
    await self.clients.openWindow(path);
  })());
});
self.addEventListener('pushsubscriptionchange', event => {
  // The authenticated page repairs rotated subscriptions on the next open.
  // Never embed a session token or private VAPID key in the service worker.
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(windows => {
    for (const client of windows) client.postMessage({ type: '8apdf:push-subscription-changed' });
  }));
});
