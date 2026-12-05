/* Device-local feature preferences. Never deletes content, bookmarks or account data. */
(()=>{
'use strict';
const root=document.documentElement, KEY='8apdf_feature_controls_v1', SEEN='8apdf_feature_intros_session_v1';
const $=id=>document.getElementById(id);
const features=[
 ['library','PDF Library','Browse and preview school PDFs.','[data-go="library"],[data-go="latest"],#library,#studioSidebar .studio-subject-group,#recentWidget,[data-openpdf]','Study'],
 ['announcements','Announcements','School notices and updates.','[data-go="announcements"],#announcements,#announcementsWidget,[data-ann]','Study'],
 ['search','Smart Search','Search the library and open quick search.','[data-go="search"],#searchForm,#topSearch,#studioSidebarSearch,#studioMobileSearch,[data-limited-click="topSearch"],#command','Study','library'],
 ['saved','Saved PDFs','Bookmark and reopen your saved materials.','[data-go="saved"],[data-bookmark],[data-ann-bookmark],[data-cat="Saved"],[data-limited-setting="saved"]','Study','library'],
 ['download','PDF Downloads','Download individual PDF files.','[data-pdf="download"]','Study','library'],
 ['summary','PDF Summaries','Get an AI summary of a study document.','[data-pdf="summary"]','Study','library'],
 ['shortlinks','Sharing & Short Links','Share PDFs and manage your short links.','[data-pdf="share"],#studioShortLinksLink,#studioMoreLinks,#studioPreviewLinks,#myShortLinks,a[href="#myShortLinks"]','Study'],
 ['explorer','PDF Explorer','Explore PDFs in the dedicated workspace.','#pdfExplorerLink,[data-open-pdf-explorer],a[href^="/pdf-explorer"],[data-feature-route="explorer"]','Study','library'],
 ['zip','ZIP Export','Download a collection of PDFs together.','[data-go="zip"],[data-ws-action="zip"],#zipExport','Study','explorer'],
 ['tests','Tests','Find and prepare for school tests.','#testsLink,[data-limited-tests],a[href="/tests"],[data-feature-route="tests"]','Planning','library'],
 ['timetable','Timetable','View your school timetable.','[data-go="timetable"],#todayList','Planning'],
 ['calendar','School Calendar','See school dates and events.','#schoolCalendarLink,a[href="/school-calendar"],[data-feature-route="calendar"]','Planning'],
 ['tasks','Auto To-Do','Organize school work and tasks.','[data-go="tasks"],[data-ws-action="todo"],#newSchoolPlanner','Planning'],
 ['ai','AI PDF Finder','Open the AI workspace and find PDFs.','#studioAssistantLink,#studioMoreAssistant,[data-limited-click="studioAssistantLink"],a[href="/chatbot"]','AI & extras'],
 ['ai-chat','AI Chat','Chat with the AI in your study workspace.','[data-feature-mode="chat"]','AI & extras','ai'],
 ['solver','Study Solver','Get step-by-step help with questions.','[data-feature-mode="study"]','AI & extras','ai'],
 ['friends','Friends Chat','Open your friends chat workspace.','.studio-friends-group,[data-open-friends-chat],a[href="/chat"],a[href^="/chat/"]','AI & extras'],
 ['music','Music Library','Open the music player manually.','.studio-music-group,#studioDriveMusic,#studioMobileDriveMusic,[data-limited-setting="music"]','AI & extras']
].map(([id,title,description,selector,group,requires])=>({id,title,description,selector,group,requires}));
const byId=new Map(features.map(f=>[f.id,f]));
const titles={home:'8aPDF',settings:'Settings',...Object.fromEntries(features.map(f=>[f.id,f.title]))};
function read(store,key,fallback){try{return JSON.parse(window[store].getItem(key))??fallback}catch{return fallback}}
function readHome(){try{return localStorage.getItem('8apdf_skip_welcome')!=='1'}catch{return true}}
let prefs=read('localStorage',KEY,{});if(!prefs||typeof prefs!=='object')prefs={};
function normalize(){prefs={enabled:{...(prefs.enabled||{})},welcome:{...(prefs.welcome||{})}};if(typeof prefs.welcome.home!=='boolean')prefs.welcome.home=readHome()}
normalize();
let seen=new Set(read('sessionStorage',SEEN,[]) instanceof Array?read('sessionStorage',SEEN,[]):[]);
function enabled(id){const f=byId.get(id);return !f||(prefs.enabled[id]!==false&&(!f.requires||enabled(f.requires)))}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(prefs));localStorage.setItem('8apdf_skip_welcome',prefs.welcome.home===false?'1':'0')}catch{}}
function routeFeature(path){
 const u=new URL(path,location.origin),p=u.pathname.replace(/\/+$/,'');
 if(p==='/pdf-explorer')return u.searchParams.get('select')==='zip'?'zip':'explorer';
 if(/^\/chat(?:\/|$)/.test(p))return 'friends';
 return ({'/pdfs':'library','/announcements':'announcements','/updates':'announcements','/tests':'tests','/school-calendar':'calendar','/tasks':'tasks','/chatbot':'ai','/settings':'settings'})[p]||null;
}
const goFeature=go=>({home:null,library:'library',latest:'library',announcements:'announcements',search:'search',saved:'saved',zip:'zip',timetable:'timetable',tasks:'tasks',settings:'settings'})[go]||null;
function renderVisibility(){
 root.dataset.disabledFeatures=features.filter(f=>!enabled(f.id)).map(f=>f.id).join(' ');
 const nav=document.querySelector('.studio-mobile-nav');
 if(nav)nav.style.setProperty('--feature-nav-count',String(1+['library','search','announcements'].filter(enabled).length));
}
const style=document.createElement('style');style.id='8apdf-feature-visibility';
style.textContent=features.map(f=>'html#limited-ui#limited-ui[data-disabled-features~="'+f.id+'"] :is('+f.selector+'){display:none!important}').join('\n')+
 '\nhtml#limited-ui[data-disabled-features~="saved"] [data-feature-quick="saved"],html#limited-ui[data-disabled-features~="music"] [data-feature-quick="music"]{display:none!important}'+
 '\n@media(max-width:810px){html#limited-ui[data-ui-mode="studio"][data-tone="dark"][data-disabled-features] .studio-mobile-nav{grid-template-columns:repeat(var(--feature-nav-count,4),minmax(0,1fr))!important}}';
document.head.append(style);renderVisibility();
let splash,timer=0,endTimer=0,pending=null;
function closeSplash(){clearTimeout(timer);clearTimeout(endTimer);if(splash){splash.classList.remove('feature-welcome-visible','feature-welcome-exit');splash.hidden=true}}
function showWelcome(id){
 if(!id||id==='home'||!titles[id]||!enabled(id)||prefs.welcome[id]===false||seen.has(id))return;
 if(window.__8apdfOrbitalWelcomeActive||$('nameModal')?.classList.contains('show')){pending=id;return}
 if(root.dataset.motion==='off'||root.dataset.ultraLow==='on'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 if(!splash){splash=document.createElement('div');splash.id='featureWelcomeScreen';splash.hidden=true;splash.setAttribute('role','status');splash.setAttribute('aria-live','polite');splash.innerHTML='<div class="feature-welcome-orbit" aria-hidden="true"></div><div class="feature-welcome-copy"><small>8aPDF / YOUR STUDY SPACE</small><h2></h2><p></p><span class="feature-welcome-progress" aria-hidden="true"></span></div>';document.body.append(splash);splash.addEventListener('click',closeSplash)}
 closeSplash();seen.add(id);try{sessionStorage.setItem(SEEN,JSON.stringify([...seen]))}catch{}
 splash.querySelector('h2').textContent=titles[id];
 splash.querySelector('p').textContent=byId.get(id)?.description||'Make your workspace yours.';
 splash.hidden=false;void splash.offsetWidth;splash.classList.add('feature-welcome-visible');
 timer=setTimeout(()=>splash.classList.add('feature-welcome-exit'),1050);
 endTimer=setTimeout(closeSplash,1350);
}
function enter(id){if(!id)return true;if(!enabled(id)){window.__8apdfStudyBridge?.notify?.(titles[id]+' is disabled in Settings.');return false}showWelcome(id);return true}
window.__8apdfFeatures={enabled,enter,routeFeature,goFeature,showWelcome};
document.addEventListener('8apdf:welcome-finished',()=>{if(pending){const id=pending;pending=null;showWelcome(id)}});
function checkRoute(){const id=routeFeature(location.href);if(id&&!enabled(id)){history.replaceState({},'','/');return null}return id}
const initial=checkRoute();
window.addEventListener('popstate',()=>{closeSplash();const id=checkRoute();if(id)showWelcome(id)});
function featureForClick(target){
 const route=target.closest('[data-feature-route]');if(route)return route.dataset.featureRoute;
 const action=target.closest('[data-feature-mode]');if(action)return action.dataset.featureMode==='chat'?'ai-chat':action.dataset.featureMode==='study'?'solver':'ai';
 const go=target.closest('[data-go]');if(go)return goFeature(go.dataset.go);
 const link=target.closest('a[href]');if(link){try{const url=new URL(link.href,location.href);if(url.origin===location.origin){const id=routeFeature(url.href);if(id)return id}}catch{}}
 const direct=target.closest('button,a,[data-bookmark],[data-pdf],[data-sidebar-subject]');
 if(!direct)return null;
 if(direct.matches('[data-sidebar-subject]'))return 'library';
 if(direct.matches('[data-limited-click="settingsBtn"],#settingsBtn,#pdfAiOpenSettings'))return 'settings';
 if(direct.matches('#studioMorePanel button')){
  const label=direct.textContent.trim();const found=features.find(f=>f.title===label);if(found)return found.id;
 }
 for(const f of features)if(direct.matches(f.selector)||direct.closest('.studio-friends-group,.studio-music-group')?.matches(f.selector))return f.id;
 if(direct.matches('[data-pdf="preview"]'))return 'library';
 return null;
}
document.addEventListener('click',event=>{
 if(!(event.target instanceof Element))return;
 const id=featureForClick(event.target);
 if(id&&!enter(id)){event.preventDefault();event.stopImmediatePropagation()}
},true);
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&splash&&!splash.hidden){closeSplash();event.preventDefault();event.stopImmediatePropagation();return}
 if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'&&!enter('search')){event.preventDefault();event.stopImmediatePropagation()}
},true);
function wrapSwitch(input){
 if(input.parentElement?.classList.contains('premium-switch'))return;
 const wrap=document.createElement('span');wrap.className='premium-switch';
 const track=document.createElement('span');track.className='premium-switch-track';track.setAttribute('aria-hidden','true');
 input.setAttribute('role','switch');input.before(wrap);wrap.append(input,track);
}
function toggle(label,kind,id){
 const row=document.createElement('label');row.className='feature-switch-line';
 const caption=document.createElement('span');caption.textContent=label;
 const input=document.createElement('input');input.type='checkbox';input.dataset.featurePreference=kind;input.dataset.featureId=id;
 input.setAttribute('aria-label',titles[id]+' — '+label);row.append(caption,input);wrapSwitch(input);return row;
}
function mount(){
 const panel=$('limitedSettings');if(!panel||$('featureControlCenter'))return;
 for(const input of panel.querySelectorAll('input[type=checkbox]'))wrapSwitch(input);
 for(const b of panel.querySelectorAll('[data-limited-setting="saved"],[data-limited-setting="music"]'))b.closest('.limited-setting-row')?.setAttribute('data-feature-quick',b.dataset.limitedSetting);
 const section=document.createElement('section');section.id='featureControlCenter';section.className='limited-setting-section feature-control-center';
 section.innerHTML='<div class="feature-control-heading"><div><small>PERSONAL WORKSPACE</small><h3>Feature controls</h3><p>Choose what appears in 8aPDF. Changes are saved on this device; your study data stays safe.</p></div><span id="featureEnabledCount"></span></div>';
 const intro=document.createElement('div');intro.className='feature-control-card feature-intro-global';intro.innerHTML='<strong>Welcome screens</strong><small>First opening of each tool per browser session. Home welcome is shown on site entry.</small>';
 intro.append(toggle('Home welcome','welcome','home'),toggle('Settings welcome','welcome','settings'));section.append(intro);
 for(const group of ['Study','Planning','AI & extras']){
  const heading=document.createElement('h4');heading.className='feature-group-title';heading.textContent=group;section.append(heading);
  const grid=document.createElement('div');grid.className='feature-control-grid';
  for(const f of features.filter(f=>f.group===group)){
   const card=document.createElement('div');card.className='feature-control-card';card.dataset.controlFor=f.id;
   const title=document.createElement('strong');title.textContent=f.title;
   const desc=document.createElement('small');desc.textContent=f.description;
   card.append(title,desc,toggle('Enable feature','enabled',f.id),toggle('Welcome screen','welcome',f.id));
   if(f.requires){const req=document.createElement('small');req.className='feature-requirement';req.textContent='Requires '+titles[f.requires];card.append(req)}
   grid.append(card);
  }
  section.append(grid);
 }
 const footer=document.createElement('div');footer.className='feature-control-footer';footer.innerHTML='<p id="featurePrefsStatus" role="status"></p><button type="button" id="featureReset">Restore feature defaults</button>';section.append(footer);
 panel.querySelector('.limited-setting-hero')?.after(section);
 function sync(){
  for(const input of section.querySelectorAll('[data-feature-preference]')){
   const id=input.dataset.featureId,kind=input.dataset.featurePreference;
   input.checked=prefs[kind][id]!==false;
   input.disabled=kind==='welcome'&&!enabled(id);
  }
  $('featureEnabledCount').textContent=features.filter(f=>enabled(f.id)).length+' / '+features.length+' on';
  for(const card of section.querySelectorAll('[data-control-for]'))card.dataset.featureActive=String(enabled(card.dataset.controlFor));
 }
 function stopDisabledMusic(){if(!enabled('music')){window.__8apdfDriveMusic?.pause?.();window.__8apdfDriveMusic?.minimize?.()}}
 function change(){persist();renderVisibility();sync();stopDisabledMusic();$('featurePrefsStatus').textContent='Saved on this device.';document.dispatchEvent(new Event('8apdf:features-changed'))}
 section.addEventListener('change',e=>{const t=e.target;if(!t.dataset.featurePreference)return;const id=t.dataset.featureId,kind=t.dataset.featurePreference;prefs[kind][id]=t.checked;change()});
 $('featureReset').addEventListener('click',()=>{prefs={enabled:{},welcome:{home:true}};change()});
 window.addEventListener('storage',e=>{if(e.key!==KEY)return;prefs=read('localStorage',KEY,{});normalize();renderVisibility();sync();stopDisabledMusic();const id=routeFeature(location.href);if(id&&!enabled(id))location.replace('/');document.dispatchEvent(new Event('8apdf:features-changed'))});
 sync();if(initial)showWelcome(initial);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else queueMicrotask(mount);
})();