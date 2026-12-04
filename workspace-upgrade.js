/* 8aPDF Workspace v4 – additive UI layer. All existing school handlers remain mounted. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const STUDIO=()=>document.documentElement.dataset.uiMode==='studio';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=(key,def)=>{try{const o=JSON.parse(localStorage.getItem(key));return o===null?def:o}catch{return def}};
const put=(key,obj)=>{try{localStorage.setItem(key,JSON.stringify(obj))}catch{}};
const bridge=()=>window.__8apdfStudyBridge;
const prefKey='8apdf_ws_v4_preferences';const taskKey='8apdf_ws_v4_task_done';const customKey='8apdf_ws_v4_custom_tasks';
const def={theme:'pure-black',boost:false,w:{timetable:false,teachers:false,recents:false,notes:false,planner:false,autoTodo:false,focus:false}};
let pref={...def,...get(prefKey,{}),theme:'pure-black',w:{...def.w}};
// One-time UI migration PER DEVICE: start every existing/new account with widgets disabled.
// Never clear the user's music, names, saved PDFs, chats, or other preferences.
const WIDGETS_V8_RESET='8apdf_crimson_widgets_start_off_20261115';
try{
 if(localStorage.getItem(WIDGETS_V8_RESET)!=='1'){
  pref.w=Object.fromEntries(Object.keys(def.w).map(k=>[k,false]));
  put(prefKey,pref);
  localStorage.setItem(WIDGETS_V8_RESET,'1');
 }
}catch{pref.w=Object.fromEntries(Object.keys(def.w).map(k=>[k,false]))}
let messages=[],modal=null,modalBody=null,musicEngine=null,lastFocus=null,latestSummaryController=null;
const savePref=()=>put(prefKey,pref);
function showToast(text){if(typeof bridge()?.notify==='function')bridge().notify(text);else alert(text)}
function cacheStatus(){return !!bridge()?.isLive?.()}
function show(title,html){lastFocus=document.activeElement;if(!modal){modal=document.createElement('div');modal.className='ws-overlay';modal.hidden=true;modal.innerHTML='<section class="ws-dialog" role="dialog" aria-modal="true" aria-labelledby="wsDialogTitle"><div class="ws-dialog-head"><h2 id="wsDialogTitle"></h2><button type="button" id="wsClose" aria-label="Close">✕</button></div><div id="wsDialogBody"></div></section>';document.body.append(modal);modal.addEventListener('click',e=>{if(e.target===modal)close()});$('wsClose').addEventListener('click',close);modalBody=$('wsDialogBody')};$('wsDialogTitle').textContent=title;modalBody.innerHTML=html;modal.hidden=false;document.body.classList.add('no-scroll');$('wsClose').focus({preventScroll:true});return modalBody}
function close(){if(!modal||modal.hidden)return;modal.hidden=true;modalBody.replaceChildren();document.body.classList.remove('no-scroll');latestSummaryController?.abort();lastFocus?.focus?.({preventScroll:true})}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal&&!modal.hidden){e.preventDefault();close()}});
function workspaceTheme(){return 'pure-black'}
window.__8apdfThemePreference=workspaceTheme;
function syncDeviceTheme(){
 if(!STUDIO())return;
 const root=document.documentElement,value=workspaceTheme();
 // The same palette engine owns theme, tone, canvas, color-scheme and theme-color.
 if(typeof window.__8apdfApplyEffectiveTheme==='function')window.__8apdfApplyEffectiveTheme(value);
 else if(value){const tone=value==='light'?'light':'dark';if(root.dataset.theme!==value)root.dataset.theme=value;if(root.dataset.tone!==tone)root.dataset.tone=tone;if(root.style.colorScheme!==tone)root.style.colorScheme=tone;root.style.backgroundColor=tone==='light'?'#f8f5f7':'#050304'}
 if(root.dataset.glass!=='off')root.dataset.glass='off';if(root.dataset.fluid!=='off')root.dataset.fluid='off';
 const boost=pref.boost?'on':'off';if(root.dataset.wsBoost!==boost)root.dataset.wsBoost=boost;
}
window.__8apdfSetWorkspaceTheme=(value)=>{
 if(value!=='light'&&value!=='pure-black')return false;
 pref.theme=value;
 savePref();
 syncDeviceTheme();
 return true;
};
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change',()=>{if(STUDIO())syncDeviceTheme()});
document.addEventListener('8apdf:palette-customized',()=>{pref.theme='original';savePref();syncDeviceTheme()});
const NOVA_KEY='8apdf_optional_novaos_v1';
function novaEnabled(){return false}
function applyNova(){document.documentElement.dataset.novaUi=STUDIO()&&novaEnabled()?'on':'off'}
function setUiChoice(){return false}
(()=>{const style=document.createElement('style');style.id='8apdf-nova-style';style.textContent="html[data-nova-ui=\"on\"]{--bg:#09090e;--bg-alt:#0c0b13;--surface:#171520;--surface-high:#221f30;--surface-soft:#191722;--surface-glass:rgba(16,14,25,.96);--text:#f7f3ff;--text-soft:#d4cbea;--muted:#a9a0c0;--line:rgba(178,158,245,.16);--line-bold:rgba(178,158,245,.3);--button:#ac96ff;--button-text:#120d22;--pill:#242030;--hover:#302a43;--hero-glow:rgba(140,105,255,.09);--radius:17px;color-scheme:dark}\nhtml[data-nova-ui=\"on\"] body{background:radial-gradient(ellipse at 78% 5%,rgba(67,39,106,.17),transparent 57%),#09090e}\nhtml[data-nova-ui=\"on\"] .studio-sidebar{background:#0d0c13!important;border-right:1px solid #292432!important}\nhtml[data-nova-ui=\"on\"] .studio-side-link.active,html[data-nova-ui=\"on\"] .studio-side-link:hover{background:#252231!important;color:#f4edff!important;border-radius:13px}\nhtml[data-nova-ui=\"on\"] .studio-side-brand strong,html[data-nova-ui=\"on\"] h1,html[data-nova-ui=\"on\"] h2,html[data-nova-ui=\"on\"] h3,html[data-nova-ui=\"on\"] .widget-header strong{font-family:Georgia,'Times New Roman',serif!important;letter-spacing:-.025em}\nhtml[data-nova-ui=\"on\"] .top-nav,html[data-nova-ui=\"on\"] .widget,html[data-nova-ui=\"on\"] .experience-tile,html[data-nova-ui=\"on\"] .pdf-card,html[data-nova-ui=\"on\"] .feature{background:#16141e!important;border:1px solid #322d40!important;border-radius:19px!important;box-shadow:none!important}\nhtml[data-nova-ui=\"on\"] .widget,html[data-nova-ui=\"on\"] .pdf-card{transition:transform .25s ease,border-color .25s ease!important}\nhtml[data-nova-ui=\"on\"] .widget:hover,html[data-nova-ui=\"on\"] .pdf-card:hover{border-color:#8670ba!important;transform:translateY(-2px)}\nhtml[data-nova-ui=\"on\"] .solid,html[data-nova-ui=\"on\"] .search-submit,html[data-nova-ui=\"on\"] .btn-primary{background:#ac96ff!important;color:#120d22!important;border-color:#ac96ff!important}\nhtml[data-nova-ui=\"on\"] #siteAmbientGlow{opacity:.1!important}\n.ws-ui-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;margin:14px 0 22px}\n.ws-ui-card{background:#202024;border:1px solid #494850;border-radius:14px;padding:14px 11px;min-height:108px;text-align:left;color:#f2efff;display:flex;flex-direction:column;gap:8px;cursor:pointer}\n.ws-ui-card strong{font-size:13px}.ws-ui-card small{font-size:11px;color:#aaa5b6;line-height:1.35}\n.ws-ui-card[aria-pressed=\"true\"]{background:#292438;border-color:#ac96ff;box-shadow:0 0 0 1px #ac96ff inset}\n@media(max-width:580px){.ws-ui-grid{grid-template-columns:1fr}.ws-ui-card{min-height:65px;padding:12px}}\n@media(prefers-reduced-motion:reduce){html[data-nova-ui=\"on\"] .widget,html[data-nova-ui=\"on\"] .pdf-card{transition:none!important;transform:none!important}}";document.head.append(style);applyNova()})();
function settings(){document.getElementById('settingsBtn')?.click()}

function widgets(){const root=show('Edit Home Widgets',`<p>Welcome screen par kya dikhe? Choose karo. PDFs Supabase se aur teacher announcements existing service se aayenge.</p><div id="wsWidgetToggles"></div><div class="ws-notice">Changes saved automatically on this device. All features sidebar se accessible rehte hain.</div>`);const names={timetable:'Class Timetable',teachers:'Teacher Messages',recents:'Latest PDFs',notes:'Quick Notes',planner:'Today / Tomorrow Tasks',autoTodo:'Automatic To-Do',focus:'Focus & Study Tools'};const el=$('wsWidgetToggles');el.innerHTML=Object.entries(names).map(([k,label])=>`<label class="ws-line"><span>${label}</span><input type="checkbox" data-ws-widget="${k}" ${pref.w[k]?'checked':''}></label>`).join('');el.onchange=e=>{const i=e.target.closest('[data-ws-widget]');if(!i)return;pref.w[i.dataset.wsWidget]=i.checked;savePref();applyWidgets()};return root}
function applyWidgets(){
 if(!STUDIO())return;
 const selectors={
  timetable:'#dashboardWidgets > .widget:nth-child(1)',
  teachers:'#dashboardWidgets > .widget:nth-child(2)',
  recents:'#premiumRecentWidget, #dashboardWidgets > .widget:nth-child(3):has(#recentWidget)',
  notes:'#premiumNotesWidget, #dashboardWidgets > .widget:has(#notesList)',
  planner:'#newSchoolPlanner > .widget:nth-child(1)',
  autoTodo:'#newSchoolPlanner > .widget:nth-child(2)'
 };
 for(const [key,selector] of Object.entries(selectors))
  document.querySelectorAll(selector).forEach(widget=>widget.classList.toggle('ws-hidden-widget',!pref.w[key]));
 for(const id of ['dashboardWidgets','newSchoolPlanner','premiumRecentSection']){
  const host=$(id);if(!host)continue;
  const enabled=[...host.children].some(el=>el.classList.contains('widget')&&!el.classList.contains('ws-hidden-widget'));
  host.dataset.widgetsVisible=enabled?'yes':'no';
  host.hidden=!enabled;
  host.setAttribute('aria-hidden',String(!enabled));
 }
 const focus=$('experienceHub');
 if(focus){
  focus.dataset.widgetsVisible=pref.w.focus?'yes':'no';
  focus.hidden=!pref.w.focus;
  focus.setAttribute('aria-hidden',String(!pref.w.focus));
 }
}
function buildSidebar(){const side=$('studioSidebar');if(!side||$('wsExtraLinks'))return;const group=document.createElement('div');group.id='wsExtraLinks';group.className='studio-nav-group workspace-sidebar-group';group.innerHTML=`<span class="studio-nav-caption">STUDY ESSENTIALS</span><button type="button" class="studio-side-link" data-ws-action="todo"><span class="ws-icon">☑</span><span>All PDFs & To-Do</span></button><button type="button" class="studio-side-link" data-ws-action="zip"><span class="ws-icon">↓</span><span>Download PDF ZIP</span></button>`;side.insertBefore(group,side.querySelector('.studio-side-end'));group.onclick=e=>{const b=e.target.closest('[data-ws-action]');if(!b)return;const action=b.dataset.wsAction;if(action==='todo')todo();else if(action==='zip')downloadZip();else if(action==='music')music();else if(action==='manual')manual();else if(action==='widgets')widgets();if(innerWidth<810)$('studioSidebarClose')?.click()};

}
function home(){window.__8apdfStudyIntel?.mountBadge?.()}
function downloadZip(){if(window.__8apdfOpenPage)return window.__8apdfOpenPage('/pdf-explorer?select=zip');if(typeof window.__8apdfZipExport==='function')return window.__8apdfZipExport();$('zipExport')?.click();if(!$('zipExport'))showToast('PDF ZIP service not loaded')}
function manual(){show('Send a Complete PDF File',`<p>PDF link nahi—original PDF file phone ke Share Sheet se WhatsApp, Nearby Share ya supported app ko bhejo.</p><input type="file" id="wsManualFile" accept="application/pdf,.pdf"><div class="ws-tools" style="margin-top:14px"><button class="ws-primary" id="wsManualSend">Share PDF file</button></div><div id="wsManualStatus" class="ws-status" role="status"></div>`);
$('wsManualSend').onclick=async()=>{const file=$('wsManualFile').files?.[0],status=$('wsManualStatus');if(!file)return status.textContent='Please select a PDF first.';if(!file.name.toLowerCase().endsWith('.pdf'))return status.textContent='Only PDF files are allowed.';try{if(navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:file.name})}else{status.textContent='Your browser cannot directly share files. Open this page in a modern mobile browser and use Share.'}}catch(e){if(e.name!=='AbortError')status.textContent='Could not share file: '+e.message}}
}
// Audio-only playback uses licensed sources. No hidden YouTube iframe or unsupported video extraction.
function music(){window.__8apdfDriveMusic?.open?.()}
function localStudySummary(raw,title){
 const cleaned=String(raw||'').replace(/Page \d+:/g,' ').replace(/\s+/g,' ').trim();
 const sentences=cleaned.split(/(?<=[.!?।])\s+/).map(x=>x.trim()).filter(x=>x.length>=35&&x.length<=420);
 if(!sentences.length)return '';
 const words=cleaned.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[],stop=new Set(['this','that','with','from','have','will','your','about','into','their','there','which','when','where','were','been','also','लिए','और','का','की','के','है','हैं','को','में','से','पर','यह','एक','तथा','the','and','for','are','was']);
 const freq={};for(const w of words)if(!stop.has(w))freq[w]=(freq[w]||0)+1;
 const ranked=sentences.map((text,i)=>{const ws=text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[];const score=ws.reduce((a,w)=>a+(freq[w]||0),0)/Math.sqrt(Math.max(8,ws.length))+(i<12?2:0);return{text,i,score}}).sort((a,b)=>b.score-a.score);
 const chosen=[];for(const x of ranked){if(chosen.some(y=>y.text.toLowerCase().slice(0,45)===x.text.toLowerCase().slice(0,45)))continue;chosen.push(x);if(chosen.length===6)break}chosen.sort((a,b)=>a.i-b.i);
 const key=Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x[0]);
 return 'Quick study summary\n\n'+chosen.map(x=>'• '+x.text).join('\n\n')+(key.length?'\n\nKey terms: '+key.join(', '):'');
}
async function summarize(doc){
 if(!doc?.pdfUrl)return show('PDF Summary','<div class="ws-notice">The selected PDF has no accessible URL. Try opening the PDF directly.</div>');
 latestSummaryController?.abort();const abort=new AbortController();latestSummaryController=abort;
 show('PDF Summary',`<p><strong>${esc(doc.title)}</strong></p><div class="ws-notice" id="wsSummaryStatus" role="status">Loading PDF text…</div><div id="wsSummaryResult"></div>`);
 const status=$('wsSummaryStatus'),result=$('wsSummaryResult');
 try{
  const pdfjs=await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs');pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';
  const resp=await fetch('/api/download?url='+encodeURIComponent(doc.pdfUrl)+'&filename=summary.pdf',{signal:abort.signal});if(!resp.ok)throw Error('PDF download could not be accessed ('+resp.status+').');
  const bytes=await resp.arrayBuffer();if(bytes.byteLength>12*1024*1024)throw Error('PDF exceeds the safe summary size limit (12 MB).');
  status.textContent='Reading PDF…';const pdf=await pdfjs.getDocument({data:new Uint8Array(bytes)}).promise;let text='';
  for(let i=1;i<=Math.min(pdf.numPages,12)&&text.length<23000;i++){if(abort.signal.aborted)throw Error('Cancelled');const page=await pdf.getPage(i),tc=await page.getTextContent();text+='\nPage '+i+': '+tc.items.map(x=>x.str||'').join(' ').replace(/\s+/g,' ').slice(0,3500)}
  if(text.trim().length<80)throw Error('No readable text found. This may be a scanned PDF.');
  let summary='',source='On-device smart summary';
  status.textContent='Preparing study summary…';
  try{
   const summaryHeaders={'Content-Type':'application/json'};
   const ai=await fetch('/api/pdf-summarize',{method:'POST',headers:summaryHeaders,body:JSON.stringify({title:doc.title,text:text.slice(0,24000)}),signal:abort.signal});
   const obj=await ai.json().catch(()=>({}));if(ai.ok&&obj.summary){summary=obj.summary;source='Groq AI summary'}else throw Error(obj.error||'AI unavailable');
  }catch(aiError){if(abort.signal.aborted)return;summary=localStudySummary(text,doc.title);if(!summary)throw aiError}
  status.textContent=source+' · '+Math.min(pdf.numPages,12)+' page(s) read';
  result.innerHTML='<div class="ws-notice" style="white-space:pre-wrap"></div>';result.firstChild.textContent=summary;
  const copy=document.createElement('button');copy.textContent='Copy summary';copy.onclick=()=>navigator.clipboard?.writeText(summary).then(()=>showToast('Summary copied')).catch(()=>{});result.append(copy);
 }catch(e){if(e.name==='AbortError'||abort.signal.aborted)return;if(status)status.textContent='Unable to summarize: '+e.message}
}
window.__8apdfSummarizePdf=summarize;
function summaryClick(e){if(!STUDIO())return;const btn=e.target.closest('[data-pdf="summary"]');if(!btn)return;e.preventDefault();e.stopImmediatePropagation();const id=btn.dataset.id;const doc=docs().find(x=>String(x.id)===String(id));if(!doc)return show('PDF Summary','<div class="ws-notice">Library is still loading. Try again when it connects.</div>');summarize(doc)}
function interceptSettings(e){/* Main settings owns all settings routes. */}
function notifyUpdates(e){if(Array.isArray(e.detail))messages=e.detail;if(modal&&!modal.hidden&&$('wsTaskList'))renderTodo()}
const summaryActionIcon='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2.5 14.4 9.6 21.5 12l-7.1 2.4L12 21.5l-2.4-7.1L2.5 12l7.1-2.4Z"/></svg>';
function ensureSummaryAction(card){
 const actions=card.querySelector('.card-actions');if(!actions)return;
 let action=card.querySelector('[data-pdf="summary"]');
 if(!action){const id=card.querySelector('[data-pdf="preview"]')?.dataset.id||card.querySelector('[data-pdf]')?.dataset.id;if(!id)return;actions.insertAdjacentHTML('beforeend',`<button type="button" class="action wide pdf-summary-utility" data-pdf="summary" data-id="${esc(id)}">${summaryActionIcon} Summarize PDF</button>`);return;}
 if(!action.classList.contains('action'))action.classList.add('action','wide');
 if(action.parentElement!==actions){action.innerHTML=summaryActionIcon+' Summarize PDF';actions.append(action);}
}
function appInit(){if(!$('studioSidebar')||!$('dashboardWidgets'))return;buildSidebar();if(STUDIO()){document.querySelectorAll('.studio-sidebar [data-go="announcements"] span').forEach(el=>el.textContent="Announcements");document.querySelectorAll('.studio-mobile-nav [data-go="announcements"] span').forEach(el=>el.textContent="Announcements");}home();applyWidgets();syncDeviceTheme();
 // Other modules may move Latest PDFs / Quick Notes to a second widget group.
 const main=document.querySelector('main');
 if(main&&window.MutationObserver){
  const widgetHostObserver=new MutationObserver(entries=>{
   if(entries.some(entry=>[...entry.addedNodes].some(node=>node.nodeType===1&&(node.id==='premiumRecentSection'||node.id==='dashboardWidgets'))))applyWidgets();
  });
  widgetHostObserver.observe(main,{childList:true});
 }
document.addEventListener('8apdf:teacher-data',notifyUpdates);try{messages=get('8a_cache_messages',[])}catch{};document.addEventListener('8apdf:library-updated',()=>{if(modal&&!modal.hidden&&$('wsTaskList'))renderTodo()});document.addEventListener('click',summaryClick,true);document.addEventListener('click',interceptSettings,true);document.querySelectorAll('.pdf-card').forEach(ensureSummaryAction);if(window.MutationObserver){const grid=$('pdfGrid');const o=new MutationObserver(()=>grid?.querySelectorAll('.pdf-card').forEach(ensureSummaryAction));if(grid)o.observe(grid,{childList:true})}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&musicEngine?.context?.state==='running')musicEngine.context.suspend().catch(()=>{});else if(!document.hidden&&musicEngine?.context?.state==='suspended')musicEngine.context.resume().catch(()=>{})});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',appInit,{once:true});else appInit();
})();
