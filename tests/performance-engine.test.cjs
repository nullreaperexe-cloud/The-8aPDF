/* Keep the modularized 8aPDF homepage visually identical and boot-safe. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const modules=[
 ['8apdf-experience-script','features/study-experience.js'],
 ['8apdf-studio-ui-controller','features/studio-controls.js'],
 ['8apdf-sidebar-toggle-controller','features/sidebar-toggle.js'],
 ['8apdf-chatbot-client','features/ai-chat-client.js'],
 ['8apdf-workspace-navigation','features/workspace-navigation.js'],
 ['8apdf-page-router','features/page-router.js'],
 ['8apdf-mobile-ai-viewport-controller','features/mobile-ai-viewport.js'],
 ['8apdf-school-planner','features/school-planner.js']
];
let last=-1;
for(const [id,path] of modules){
 const pos=require('./versioned-script.cjs')(html,path,{id});
 assert(pos>last,'Feature order or defer tag changed: '+path);
 last=pos;
 assert(fs.statSync(path).size>100,'Missing feature logic: '+path);
 new vm.Script(fs.readFileSync(path,'utf8'),{filename:path});
}
const styles=[
 ['8apdf-experience-style','features/study-experience.css'],
 ['8apdf-sidebar-toggle-polish','features/sidebar-polish.css'],
 ['8apdf-about-automation-style','features/about-automation.css'],
 ['8apdf-mobile-ai-keyboard-repair','features/mobile-ai-keyboard.css'],
 ['8apdf-sidebar-subjects-premium','features/sidebar-subjects.css'],
 ['8apdf-full-todo-premium','features/study-todo.css']
];
for(const [id,path] of styles){
 assert(html.includes('href="/performance-home.css?v=20261030-announcement-fit-v3"') && fs.readFileSync('performance-home.css','utf8').includes(path),'Bundled feature CSS missing: '+path);
 assert(fs.statSync(path).size>500,'Extracted CSS is empty: '+path);
}
const styleStart=html.indexOf('<style id="8apdf-critical-overlay-style">');
assert(styleStart>=0,'Critical CSS block missing');
const criticalStyle=html.slice(styleStart,html.indexOf('</style>',styleStart));
const fullStyle=fs.readFileSync('performance-home.css','utf8');
for(const label of ['#welcomeScreen','#nameModal','@keyframes welcomeLiquidFloat','@keyframes name-word-in']){
 assert(criticalStyle.includes(label),'Preserved first-paint welcome/name style missing: '+label);
 assert(fullStyle.includes(label),'Full animation bundle is missing: '+label);
}

// Regression: an earlier media=print/onload typo disabled the entire mobile layout.
const screenStyles=[...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*>/g)].map(m=>m[0]);
for(const asset of ['/performance-home.css?v=20261030-announcement-fit-v3','/premium-workspace.css?v=20261017-chat-fullbleed']){
 const tag=screenStyles.find(x=>x.includes('href="'+asset+'"'));
 assert(tag,'Required premium screen stylesheet missing: '+asset);
 assert(!/\bmedia=["']print["']/.test(tag),'Premium layout must never depend on a print-only stylesheet: '+asset);
 assert(!/\bonload=/.test(tag),'Premium layout must not depend on fragile onload JavaScript: '+asset);
}
const premiumCss=fs.readFileSync('premium-workspace.css','utf8');
for(const selector of ['.premium-hero-scene','.premium-hero-actions','.premium-summary','.premium-stat']){
 assert(premiumCss.includes(selector),'Original premium UI styling must be preserved: '+selector);
}
for(const tag of screenStyles.filter(x=>/this\.media=.*all|\bmedia=["']print["']/.test(x))){
 assert.match(tag,/\shref="https:\/\/fonts\.googleapis\.com\/css2\?/,'Only remote fonts may defer screen styles');
}
assert(html.includes('window.__8apdfHomeStyleReady=true'),'Premium layout may safely display without CSS load timer');
assert(html.includes('id="8apdf-first-paint-guard"'),'First-paint cover missing');
assert.match(html,/if\(window\.__8apdfNeedsOrbitalName\)\{[^}]*dataset\.entryPending='name'/,'Only visitors without a name should be covered before paint');
assert(html.indexOf('id="8apdf-ui-early"')<html.indexOf('<body>'),'Startup guard must be in document head');
assert(html.indexOf('id="8apdf-welcome-first-paint"')<html.indexOf('id="nameModal"'),'Welcome must be initialized before name onboarding markup');
assert(fs.readFileSync('features/app-core.js','utf8').includes('delete document.documentElement.dataset.entryPending;'),'Early screen must release after startup');
assert(fs.readFileSync('features/app-core.js','utf8').includes('if(now-lastFrame<cadence()){scheduleFrame();return}'),'Glow uses adaptive scheduling');
assert(html.length<170000,'HTML should stay lean following stylesheet bundling');
const worker=fs.readFileSync('sw.js','utf8');
new vm.Script(worker,{filename:'sw.js'});
const callback={},fetched=[];
const self={location:{origin:'https://www.8apdf.me'},addEventListener:(type,fn)=>callback[type]=fn,clients:{claim:async()=>{}},skipWaiting:async()=>{}};
const ctx=vm.createContext({self,URL,fetch:async req=>{fetched.push(req.url);return {ok:true}}});
vm.runInContext(worker,ctx);
function intercepted(path,mode='cors',method='GET'){
 let invoked=false;
 callback.fetch({request:{method,mode,url:new URL(path,self.location.origin).href},respondWith(){invoked=true}});
 return invoked;
}
for(const path of ['/api/materials','/api/health','/api/health?view=worker','/sw.js','https://other.site/file.js?v=1','/file.pdf?v=1','/private.js?v=1']){
 assert.equal(intercepted(path),false,'Must skip unlisted or private resources: '+path);
}
assert.equal(intercepted('/features/app-core.js','cors','POST'),false);
for(const path of ['/admin','/health','/health/','/chat']){
 assert.equal(intercepted(path,'navigate'),true);
 assert.equal(fetched.pop(),self.location.origin+path,'Navigation must go directly to network: '+path);
}
assert(vm.runInContext("PAGES.has('/') && publicAsset('/features/app-core.js') && !publicAsset('/admin/client.js')",ctx));
const core=fs.readFileSync('features/app-core.js','utf8');
assert(core.includes('pendingFirstPdfRender=true;else renderMaterials()'),'PDF data should load without competing with welcome render');
assert(core.includes('pendingFirstAnnouncementsRender=true;else renderAnnouncements()'),'Announcement cards should wait until welcome closes');
assert(core.includes('scheduleFirstCatalogRender()'),'Deferred cards must be rendered after onboarding finishes');
require('./versioned-script.cjs')(html,'features/app-core.js');
assert(html.includes('features/static-cache-register.js'),'Idle cache registration missing');
assert(!fs.readFileSync('features/static-cache-register.js','utf8').includes('Notification.requestPermission'),'Static cache must not request push notifications');
console.log('PASS modular scripts, CSS parity, instant onboarding cover, adaptive animation and safe static cache');

const head=html.slice(0,html.indexOf('<body>')),body=html.slice(html.indexOf('<body>'));
assert(!/<link\b[^>]*rel="stylesheet"|<style\b/.test(body),'All initial styles must be in head to prevent refresh flicker');
assert(head.includes('id="8apdf-stable-refresh"')&&head.includes("root.dataset.apBoot='1'"));
assert(head.includes('8apdf_ws_v4_preferences'),'Saved theme restored before first paint');
assert(body.includes('id="crimsonSky"'),'Background must be present at first paint');
const motion=fs.readFileSync('crimson-v6-motion.js','utf8');
assert(!/style\.opacity\s*=\s*['"]0['"]/.test(motion),'Do not hide rendered controls during refresh');
const hover=fs.readFileSync('features/premium-motion.js','utf8');
assert(html.includes('features/premium-motion.js') && hover.includes("document.addEventListener('pointermove'"),'Preserve card hover interaction');
console.log('PASS stable first paint: early styles, saved theme, no hide/reveal flicker');
