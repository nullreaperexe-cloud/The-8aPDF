/* Shared title routes: identical naming rules in the browser and short-link API. */
(function(root){
'use strict';
const reserved=new Set('api app admin health about help privacy terms settings home index login logout register signup dashboard library chatbot timetable updates tasks pdfs classic announcement announcements pdf share s short download manifest favicon robots sitemap assets static public support contact status vercel www database live-database chat school-calendar exam-dates subject-syllabus school-reminders my-short-links mocktest html tests important-messages notification-settings pdf-explorer features shared data music-library music-player messages school-inbox'.split(' '));
const slug=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'');
const title=x=>root.__8apdfTitleClarity?.display(x)||x.title||'PDF';
const base=x=>slug(title(x))||'untitled-pdf';
const shortValid=x=>/^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/.test(x)&&!x.includes('--');
const route=path=>{try{const s=decodeURIComponent(path.replace(/^\/|\/$/g,''));return s&&!reserved.has(s)&&/^[\p{L}\p{M}\p{N}-]+$/u.test(s)?s:''}catch{return ''}};
const date=x=>{const v=x.createdAt??x.source_date??x.date_iso??x.date_display??x.created_at;const d=new Date(v);return v&&Number.isFinite(d.getTime())?d.toISOString().slice(0,10):''};
const order=x=>String(x.uploadedAt??x.inserted_at??x.uploaded_at??x.created_at??x.createdAt??'');
// Preserve previously shared title URLs when a document is renamed.
const legacyTitleRoutes=new Map([
 ['revision-test-chapter-1-5-part-ii','edusecure-718f3b14b445d154adeb53e52842f4b4d32e0d265086dac9b8eb2994fe1f7d07']
]);
function build(rows){
 const groups=new Map(),bySlug=new Map(),byId=new Map(),used=new Set(reserved);
 for(const x of rows||[]){if(x?.published===false||!x?.id||!(x.pdfUrl||x.pdf_url))continue;const b=base(x);if(!groups.has(b))groups.set(b,[]);groups.get(b).push(x)}
 // Reserve every natural title before allocating duplicate-title variants.
 for(const b of groups.keys())used.add(b);
 for(const [b,items] of groups){
  items.sort((a,z)=>order(a).localeCompare(order(z))||String(a.id).localeCompare(String(z.id)));
  let first=true;
  const seen=new Map();
  for(const x of items){
   const url=x.pdfUrl||x.pdf_url;
   if(seen.has(url)){byId.set(String(x.id),seen.get(url));continue}
   let name=b;
   if(!first||reserved.has(b)){
    const subject=slug(x.subject||x.subject_name),chapter=slug(x.chapter||x.chapter_name),day=date(x),klass=slug(x.className||x.class_name);
    const qualifiers=[subject,klass,chapter,day].filter(Boolean);
    name=[b,...qualifiers].join('-');
    if(name===b)name=b+'-pdf';
    const stem=name;let version=2;
    while(used.has(name))name=stem+'-version-'+version++;
   }
   first=false;used.add(name);seen.set(url,name);byId.set(String(x.id),name);bySlug.set(name,x);
  }
 }
 // Existing canonical routes take priority; aliases never change the current share URL.
 for(const [name,id] of legacyTitleRoutes){
  const canonical=byId.get(id);
  if(canonical&&!bySlug.has(name)&&!reserved.has(name))bySlug.set(name,bySlug.get(canonical));
 }
 return {byId,bySlug};
}
root.__8apdfPdfRoutes={slug,base,route,shortValid,reserved,build};
})(typeof window!=='undefined'?window:globalThis);
