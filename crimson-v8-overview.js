/* 8aPDF — live read-only dashboard indicators. Original school bridge remains source of truth. */
(()=>{'use strict';
const root=document.documentElement;
const $=id=>document.getElementById(id);
const bridge=()=>window.__8apdfStudyBridge;
const readCount=id=>{
 const value=$(id)?.textContent?.trim()||'';
 return /^\d+$/.test(value)?Number(value):null;
};
const number=n=>Number.isFinite(n)&&n>=0?String(Math.floor(n)):'—';
function status(id,label,muted){
 const node=$(id);if(!node)return;
 if(node.textContent!==label)node.textContent=label;
 if(muted)node.dataset.statMuted='true';else delete node.dataset.statMuted;
 const button=node.closest('button');
 const prefix=id==='crimsonStatTests'?'Upcoming tests: ':'Timetable: ';
 button?.setAttribute('aria-label',prefix+label);
}
function searchPlaceholder(){
 const input=$('searchInput');if(!input)return;
 const placeholder=matchMedia('(max-width:360px)').matches?'Search PDFs, notes':
  matchMedia('(max-width:810px)').matches?'Search PDFs, notes, subjects':
  'Search PDFs, notes, subjects or announcements...';
 if(input.placeholder!==placeholder)input.placeholder=placeholder;
}
function update(){
 const host=$('crimsonLiveSummary');if(!host||root.dataset.uiMode!=='studio')return;
 const b=bridge(),loaded=b?.isLive?.()===true;
 const docs=typeof b?.documents==='function'?b.documents():null;
 const messages=typeof b?.announcements==='function'?b.announcements():null;
 const pdfs=loaded&&Array.isArray(docs)?docs.length:readCount('premiumSavedCount');
 const notices=loaded&&Array.isArray(messages)?messages.length:readCount('premiumMessageCount');
 let tests=null;
 if(typeof window.__8apdfStudyIntel?.upcoming==='function'){
  const events=window.__8apdfStudyIntel.upcoming();
  if(Array.isArray(events))tests=events.filter(e=>e?.kind==='test').length;
 }
 const values={crimsonStatPdfs:pdfs,crimsonStatAnnouncements:notices};
 const ready=b?.areAnnouncementsReady?.()===true;
 const failure=$('announcementCount')?.textContent?.startsWith('Connection issue');
 const testsLabel=tests>0?number(tests):failure?'Tests unavailable':!ready||tests===null?'Checking tests…':'No tests scheduled';
 status('crimsonStatTests',testsLabel,!(tests>0));
 const day=window.__8apdfCalendar?.today?.();
 const next=day?.nextDay;
 const valid=Number.isInteger(next)&&next>=1&&next<=6;
 status('crimsonStatNextDay',valid?'Next Day '+next:'Not published yet',!valid);
 for(const [id,v]of Object.entries(values)){
  const target=$(id),label=number(v);
  if(target&&target.textContent!==label)target.textContent=label;
 }
}
let queued=false;
function schedule(){
 if(queued)return;queued=true;
 requestAnimationFrame(()=>{queued=false;update()});
}
const events=['8apdf:library-updated','8apdf:teacher-data','8apdf:chat-unread','8apdf:school-day-changed','8apdf:school-calendar-ready','8apdf:profile-changed'];
for(const name of events)document.addEventListener(name,schedule);
window.addEventListener('pageshow',schedule);
window.addEventListener('storage',schedule);
function init(){
 schedule();searchPlaceholder();
 for(const query of ['(max-width:360px)','(max-width:810px)']){
  const media=matchMedia(query);
  if(media.addEventListener)media.addEventListener('change',searchPlaceholder);else media.addListener?.(searchPlaceholder);
 }
 const nodes=['premiumSavedCount','premiumMessageCount','premiumSubjectCount'].map($).filter(Boolean);
 if('MutationObserver'in window&&nodes.length){
  const observer=new MutationObserver(schedule);
  for(const el of nodes)observer.observe(el,{childList:true,characterData:true,subtree:true});
 }
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
