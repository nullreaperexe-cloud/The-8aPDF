import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('.');
const routes=new Set(['/','/pdfs','/announcements','/updates','/settings','/tasks','/chatbot']);
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{const path=new URL(req.url,'http://localhost').pathname,file=resolve(root,'.'+(routes.has(path)?'/index.html':path));if(!file.startsWith(root+sep))throw Error('Invalid path');res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(await readFile(file))}
 catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;
const materials=Array.from({length:25},(_,i)=>({id:'pdf-'+i,title:'Worksheet '+String(i).padStart(2,'0'),description:'Revision worksheet',subject:i%2?'Maths':'Science',pdf_url:'https://example.com/pdf-'+i+'.pdf',published:true,source_date:i<10?'2026-09-10':'2026-11-10',inserted_at:new Date(Date.UTC(2026,10,1+i)).toISOString(),order:i}));
const announcements=Array.from({length:13},(_,i)=>({id:'ann-'+i,title:'School message '+i,category:i%2?'Homework':'General',description:'School information for revision',published:true,created_at:new Date(Date.UTC(2026,10,1+i)).toISOString()}));
// The student catalogue now uses the same-origin public index, while legacy
// consumers may still use the original anonymous REST endpoints.
const normalizedAnnouncements=announcements.map(a=>({...a,createdAt:a.created_at,messageDate:a.created_at}));
async function routePublicIndex(ctx,status=()=>200){
 await ctx.route('**/api/materials?view=public-index',route=>route.fulfill({status:status(),contentType:'application/json',body:JSON.stringify({items:materials,generatedAt:new Date().toISOString()})}));
 await ctx.route('**/api/announcements?view=public-index',route=>route.fulfill({status:status(),contentType:'application/json',body:JSON.stringify({items:normalizedAnnouncements,generatedAt:new Date().toISOString()})}));
}
const browser=await chromium.launch({headless:true});
const errors=[];
let fail=false;
async function makeContext(saved={},width=1440){
 const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
 await ctx.addInitScript(saved=>{
  if(!sessionStorage.getItem('smoke-seeded')){for(const [key,value] of Object.entries(saved))localStorage.setItem(key,value);sessionStorage.setItem('smoke-seeded','1')}
  window.__opened=[];window.open=(url)=>{window.__opened.push(String(url));return {}};
 },saved);
 await routePublicIndex(ctx,()=>fail?503:200);
 await ctx.route('**/rest/v1/study_materials*',route=>route.fulfill({status:fail?503:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(fail?{message:'Fixture error'}:materials)}));
 await ctx.route('**/rest/v1/announcements*',route=>route.fulfill({status:fail?503:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(fail?{message:'Fixture error'}:announcements)}));
 // CORS preflights require the Supabase request headers in our offline fixture.
 await ctx.route('**/rest/v1/**',async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey,accept,content-type,authorization'}});
  return route.fallback();
 });
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto(base,{waitUntil:'domcontentloaded'});return {ctx,page};
}
const stored={'eightapdf_user_name_v2':'Student Test','8apdf_ui_mode_v1':'studio'};
const nav=(page,dest)=>page.evaluate(dest=>window.__8apdfStudyBridge.navigate(dest),dest);
const waitCards=(page,selector,count)=>page.waitForFunction(({selector,count})=>document.querySelectorAll(selector).length===count,{selector,count});
try {
 const {ctx,page}=await makeContext(stored,390);
 await page.waitForFunction(()=>window.__8apdfStudyBridge?.isLive?.()&&window.__8apdfStudyBridge?.areAnnouncementsReady?.());
 await page.waitForFunction(()=>window.__8apdfCalendar?.today?.()&&window.__8apdfStudyIntel?.upcoming);
 // Use deterministic presentation inputs, not live school records.
 await page.evaluate(()=>{
  window.__8apdfStudyIntel.upcoming=()=>[];
  window.__8apdfCalendar.today=()=>null;
  document.dispatchEvent(new Event('8apdf:school-calendar-ready'));
 });
 await page.waitForFunction(()=>document.getElementById('crimsonStatTests').textContent==='No tests scheduled'&&document.getElementById('crimsonStatNextDay').textContent==='Not published yet');
 await nav(page,'home');
 for(const width of [320,360,390,430,768,1024,1440]){
  await page.setViewportSize({width,height:900});
  const expected=width<=360?'Search PDFs, notes':width<=810?'Search PDFs, notes, subjects':'Search PDFs, notes, subjects or announcements...';
  await page.waitForFunction(value=>document.getElementById('searchInput').placeholder===value,expected);
  const emptyHeight=await page.locator('#crimsonLiveSummary').evaluate(el=>el.getBoundingClientRect().height);
  await page.evaluate(()=>{
   window.__8apdfStudyIntel.upcoming=()=>[{kind:'test'},{kind:'submission'},{kind:'test'}];
   window.__8apdfCalendar.today=()=>({nextDay:3});
   document.dispatchEvent(new Event('8apdf:school-calendar-ready'));
  });
  await page.waitForFunction(()=>document.getElementById('crimsonStatTests').textContent==='2'&&document.getElementById('crimsonStatNextDay').textContent==='Next Day 3');
  assert(Math.abs((await page.locator('#crimsonLiveSummary').evaluate(el=>el.getBoundingClientRect().height))-emptyHeight)<=1,'Stats strip jumps at '+width);
  await page.evaluate(()=>{
   window.__8apdfStudyIntel.upcoming=()=>[];
   window.__8apdfCalendar.today=()=>null;
   document.dispatchEvent(new Event('8apdf:school-calendar-ready'));
  });
  await page.waitForFunction(()=>document.getElementById('crimsonStatTests').textContent==='No tests scheduled');
  const metrics=await page.evaluate(()=>{
   const form=document.getElementById('searchForm'),input=document.getElementById('searchInput'),submit=form.querySelector('.search-submit');
   const f=form.getBoundingClientRect(),i=input.getBoundingClientRect(),b=submit.getBoundingClientRect();
   const canvas=document.createElement('canvas').getContext('2d'),style=getComputedStyle(input);
   canvas.font=[style.fontWeight,style.fontSize,style.fontFamily].join(' ');
   const textWidth=canvas.measureText(input.placeholder).width;
   const statCols=getComputedStyle(document.getElementById('crimsonLiveSummary')).gridTemplateColumns.split(' ').length;
   return {client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,formLeft:f.left,formRight:f.right,inputRight:i.right,inputWidth:i.width,buttonLeft:b.left,buttonRight:b.right,buttonWidth:b.width,buttonHeight:b.height,textWidth,statCols};
  });
  assert(metrics.scroll<=metrics.client+1,'Page overflow at '+width+': '+JSON.stringify(metrics));
  assert(metrics.formLeft>=-1&&metrics.formRight<=metrics.client+1,'Search form overflow at '+width);
  assert(metrics.inputRight<=metrics.buttonLeft+1&&metrics.buttonRight<=metrics.formRight+1,'Search overlaps at '+width);
  assert(metrics.buttonWidth>=40&&metrics.buttonHeight>=40,'Search tap target at '+width);
  if(width<=430)assert(metrics.inputWidth>=metrics.textWidth+2,'Mobile placeholder clipped at '+width+': '+JSON.stringify(metrics));
  assert.equal(metrics.statCols,width<=810?2:4);
  await nav(page,'library');await waitCards(page,'#pdfGrid .pdf-card',12);
  const card=page.locator('#pdfGrid .pdf-card').first();
  for(const action of ['preview','download','share']){
   const button=card.locator('[data-pdf="'+action+'"]');
   assert.equal(await button.count(),1);
   const rect=await button.boundingBox();
   assert(rect&&rect.width>=40&&rect.height>=40,'Action tap target '+action+' at '+width);
   if(action==='share'){
    assert.equal((await button.textContent()).trim(),'');
    assert(await button.getAttribute('title'));assert(await button.getAttribute('aria-label'));
    assert(rect.width<=44,'Utility button too wide at '+width);
   }
  }
  assert.equal(await card.locator('[data-pdf="summary"]').count(),0,'No summary button');
  const geometry=await card.evaluate(el=>{
   const p=el.querySelector('[data-pdf="preview"]').getBoundingClientRect();
   const d=el.querySelector('[data-pdf="download"]').getBoundingClientRect();
   const s=el.querySelector('[data-pdf="share"]').getBoundingClientRect();
   const h=el.querySelector('.pdf-top').getBoundingClientRect();
   return {stacked:d.top>=p.bottom-1&&Math.abs(d.left-p.left)<=1&&Math.abs(d.width-p.width)<=1,
    header:s.top>=h.top-1&&s.bottom<=h.bottom+1&&s.right<=h.right+1&&s.left>=h.left+h.width/2};
  });
  assert(geometry.stacked&&geometry.header,'Card action layout at '+width+': '+JSON.stringify(geometry));
  assert(await card.locator('.tag').count());assert(await card.locator('.meta-line').count());assert(await card.locator('[data-bookmark]').count());
  await nav(page,'home');
  console.log('PASS responsive checks at '+width+'px');
 }
 await nav(page,'library');
 const card=page.locator('#pdfGrid .pdf-card').first();
 await card.locator('[data-pdf="preview"]').click();
 await card.locator('[data-pdf="download"]').click();
 const opened=await page.evaluate(()=>window.__opened);
 assert(opened.some(x=>x.startsWith('https://example.com/pdf-')));
 assert(opened.some(x=>x.startsWith('/api/download?url=')));
 // Share hook verifies the existing delegated action without sending a real message.
 await page.evaluate(()=>{window.__testShared=null;window.__8aPDFShortLinks=doc=>{window.__testShared=doc.id}});
 await card.locator('[data-pdf="share"]').click();
 assert(await page.evaluate(()=>window.__testShared));
 // Keyboard focus on icon controls and reduced-motion computed styles.
 await card.locator('[data-bookmark]').focus();await page.keyboard.press('Shift+Tab');
 const share=card.locator('[data-pdf="share"]');
 assert(await share.evaluate(el=>document.activeElement===el&&getComputedStyle(el).outlineStyle!=='none'));
 assert(await share.evaluate(el=>getComputedStyle(el).transitionDuration.split(',').every(v=>parseFloat(v)===0)));
 assert.equal(await page.locator('#pdfGrid [data-pdf="summary"]').count(),0);
 assert.equal(await page.locator('.limited-nav .limited-wordmark').count(),0);
 assert.equal(await page.locator('#studioSidebar .studio-side-wordmark img').count(),1);
 const center=await page.locator('.limited-pill').evaluate(el=>{
  const a=el.getBoundingClientRect(),b=el.closest('.limited-nav').getBoundingClientRect();
  return Math.abs(a.left+a.width/2-b.left-b.width/2);
 });
 assert(center<=2,'Desktop pill is centered');
 // Verify first-click behavior in normal desktop motion mode, with no
 // Playwright auto-retry or forced click on the four real controls.
 await page.mouse.move(1,1);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await card.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));
 await page.waitForFunction(()=>{const e=document.querySelector('#pdfGrid .pdf-card'),r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&parseFloat(getComputedStyle(e).opacity)>.98});
 const rect=await card.boundingBox();assert(rect);
 await page.mouse.move(rect.x+35,rect.y+35);
 await page.waitForFunction(()=>{
  const el=document.querySelector('#pdfGrid .pdf-card'),s=getComputedStyle(el,'::before'),m=new DOMMatrixReadOnly(s.transform);
  return el.classList.contains('ap-motion-hover')&&m.m42<-3&&Math.abs(m.m13)>.002&&s.borderTopColor==='rgb(48, 68, 94)';
 });
 assert.equal(await card.evaluate(el=>getComputedStyle(el).transform),'none');
 for(const action of ['preview','download','share','bookmark']){
  const btn=card.locator(action==='bookmark'?'[data-bookmark]':'[data-pdf="'+action+'"]');
  await page.evaluate(()=>{window.__opened=[];window.__testShared=null});
  const box=await btn.boundingBox();assert(box);
  const x=box.x+box.width/2,y=box.y+box.height/2;
  await page.mouse.move(x,y);
  assert(await btn.evaluate((el,{x,y})=>el.contains(document.elementFromPoint(x,y)),{x,y}),'Hit target '+action);
  await page.mouse.down();await page.waitForTimeout(160);
  assert(await btn.evaluate((el,{x,y})=>el.contains(document.elementFromPoint(x,y)),{x,y}),'Stable hit target during press '+action);
  await page.mouse.up();
  if(action==='share')assert(await page.evaluate(()=>window.__testShared),'Share first click');
  else if(action==='bookmark')assert(await card.locator('[data-bookmark]').evaluate(el=>el.classList.contains('saved')),'Bookmark first click');
  else assert.equal(await page.evaluate(()=>window.__opened.length),1,action+' first click');
  console.log('PASS first physical mouse click: '+action);
 }
 const bookmark=card.locator('[data-bookmark]');
 assert.equal(await bookmark.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.equal(await card.locator('[data-pdf="share"]').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
 await page.mouse.move(1,1);
 await page.waitForFunction(()=>getComputedStyle(document.querySelector('#pdfGrid .pdf-card'),'::before').borderTopColor==='rgb(41, 59, 83)');
 assert(await card.evaluate(el=>getComputedStyle(el,'::before').backgroundImage.includes('46, 99, 185')));
 console.log('PASS stationary hover and latest blue resting state');
 // Mobile touch: single tap, no synthetic click dispatch.
 const mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 await mobile.addInitScript(saved=>{for(const [k,v] of Object.entries(saved))localStorage.setItem(k,v);window.__opened=[];window.open=url=>{window.__opened.push(String(url));return null}},stored);
 await routePublicIndex(mobile);
 await mobile.route('**/rest/v1/study_materials*',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(materials)}));
 await mobile.route('**/rest/v1/announcements*',r=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(announcements)}));
 await mobile.route('**/rest/v1/**',r=>r.request().method()==='OPTIONS'?r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'GET,OPTIONS','access-control-allow-headers':'apikey,accept,content-type,authorization'}}):r.fallback());
 const mp=await mobile.newPage();await mp.goto(base,{waitUntil:'domcontentloaded'});await waitCards(mp,'#pdfGrid .pdf-card',12);await nav(mp,'library');
 const mc=mp.locator('#pdfGrid .pdf-card').first();
 for(const action of ['preview','download']){
  const button=mc.locator('[data-pdf="'+action+'"]');
  await button.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'center'}));
  await mp.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('#pdfGrid .pdf-card')).opacity)>.98);
  const b=await button.boundingBox();assert(b);
  await mp.evaluate(()=>window.__opened=[]);
  await mp.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
  assert.equal(await mp.evaluate(()=>window.__opened.length),1,'Mobile first tap '+action);
 }
 await mobile.close();console.log('PASS mobile first tap preview and download');
 // Settings should be opaque, stationary and independently scrollable.
 await page.evaluate(()=>document.getElementById('settingsBtn').click());
 await page.waitForFunction(()=>document.getElementById('settingsPanel').classList.contains('open'));
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:850});
  const metrics=await page.evaluate(()=>{
   const panel=document.getElementById('settingsPanel'),body=panel.querySelector('.setting-body'),main=panel.querySelector('.setting-page-main'),row=panel.querySelector('.limited-setting-row');
   const t=row.querySelector('span'),control=row.querySelector('input'),tr=t.getBoundingClientRect(),cr=control.getBoundingClientRect();
   return {background:getComputedStyle(panel).backgroundColor,outer:getComputedStyle(panel).overflowY,main:getComputedStyle(main).overflowY,scroll:getComputedStyle(body).overflowY,doc:getComputedStyle(document.documentElement).overflowY,textRight:tr.right,controlLeft:cr.left,bodyWidth:body.clientWidth,bodyScroll:body.scrollWidth,scrollable:body.scrollHeight>body.clientHeight};
  });
  assert.equal(metrics.background,'rgb(8, 8, 9)');
  assert.equal(metrics.outer,'hidden');assert.equal(metrics.main,'hidden');assert.equal(metrics.scroll,'auto');assert.equal(metrics.doc,'hidden');
  assert(metrics.textRight<=metrics.controlLeft+1&&metrics.bodyScroll<=metrics.bodyWidth+1,'Settings overlap at '+width+': '+JSON.stringify(metrics));
  assert(metrics.scrollable,'Settings content can scroll at '+width);
  console.log('PASS settings reading layout at '+width+'px');
 }
 await page.evaluate(()=>document.getElementById('closeSettings').click());
 await page.waitForFunction(()=>!document.getElementById('settingsPanel').classList.contains('open'));
 await ctx.close();
 console.log('PASS catalogue, responsive layout, sidebar, latest blue highlight, first-click actions and settings');
}finally{await browser.close();await new Promise(done=>server.close(done))}
