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
const browser=await chromium.launch({headless:true});
const errors=[];
let fail=false;
async function makeContext(saved={},width=1440){
 const ctx=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});
 await ctx.addInitScript(saved=>{
  if(!sessionStorage.getItem('smoke-seeded')){for(const [key,value] of Object.entries(saved))localStorage.setItem(key,value);sessionStorage.setItem('smoke-seeded','1')}
  window.__opened=[];window.open=(url)=>{window.__opened.push(String(url));return {}};
 },saved);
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
try{
 let {ctx,page}=await makeContext(stored);
 await page.waitForFunction(()=>window.__8apdfStudyBridge?.isLive?.());
 await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__8apdfStudyBridge?.isLive?.());
 assert.equal(await page.locator('#nameModal.show,#welcomeScreen.show,#eightapdfMusicChoice').count(),0);
 assert.equal(await page.locator('body link[rel="stylesheet"],body style').count(),0);
 assert.equal(await page.locator('#studioSidebar .studio-side-link[style*="opacity: 0"]').count(),0);
 await nav(page,'library');await waitCards(page,'#pdfGrid .pdf-card',12);
 assert.match(await page.locator('#pdfPageStatus').textContent(),/Page 1 of 3/);
 await page.locator('#morePdf').click();await waitCards(page,'#pdfGrid .pdf-card',12);
 assert.match(await page.locator('#pdfPageStatus').textContent(),/Page 2 of 3/);
 await page.locator('#morePdf').click();await waitCards(page,'#pdfGrid .pdf-card',1);
 await page.locator('#prevPdf').click();await waitCards(page,'#pdfGrid .pdf-card',12);
 await page.locator('#sortSelect').selectOption('old');await waitCards(page,'#pdfGrid .pdf-card',12);
 assert.equal(await page.locator('#pdfGrid [data-pdf="preview"]').first().getAttribute('data-id'),'pdf-0');
 await page.locator('#sortSelect').selectOption('az');assert.equal(await page.locator('#pdfGrid [data-pdf="preview"]').first().getAttribute('data-id'),'pdf-0');
 await page.locator('#sortSelect').selectOption('default');assert.equal(await page.locator('#pdfGrid [data-pdf="preview"]').first().getAttribute('data-id'),'pdf-0');
 await page.locator('[data-school-term="term1"]').click();await waitCards(page,'#pdfGrid .pdf-card',10);
 await page.locator('[data-school-term="term2"]').click();await waitCards(page,'#pdfGrid .pdf-card',12);
 await page.locator('[data-school-term="all"]').click();
 if(!(await page.locator('#studioSubjects [data-sidebar-subject="Science"]').isVisible()))await page.locator('#studioSidebarToggle').click();
 await page.locator('#studioSubjects [data-sidebar-subject="Science"]').click();await waitCards(page,'#pdfGrid .pdf-card',12);
 await page.locator('#studioSubjects [data-sidebar-subject="All Subjects"]').click();
 await page.locator('#searchInput').fill('Worksheet 03');await waitCards(page,'#pdfGrid .pdf-card',1);
 await page.locator('#pdfGrid [data-pdf="preview"]').click();
 await page.locator('#pdfGrid [data-pdf="download"]').click();
 const opened=await page.evaluate(()=>window.__opened);
 assert(opened.includes('https://example.com/pdf-3.pdf'));assert(opened.some(x=>x.startsWith('/api/download?url=')&&x.includes('pdf-3.pdf')));
 await page.locator('#searchInput').fill('NO MATCH QQQ');await page.locator('#pdfGrid .ap-empty').waitFor();
 await page.locator('#searchInput').fill('');
 await nav(page,'announcements');await waitCards(page,'#announcementGrid .notice-card',9);
 await page.locator('#moreAnnouncements').click();await waitCards(page,'#announcementGrid .notice-card',4);
 await page.locator('#announcementFilters [data-cat="Homework"]').click();await waitCards(page,'#announcementGrid .notice-card',6);
 await page.locator('#announcementGrid [data-ann]').first().click();await page.locator('#modal.open').waitFor();await page.keyboard.press('Escape');
 await page.locator('#modal.open').waitFor({state:'hidden'});
 await nav(page,'settings');await page.locator('#settingsPanel.open').waitFor();
 await page.locator('[data-settings-page="appearance"]').click();
 assert(await page.locator('#settingsPanel .palette-section .ap-collapse').count());
 await page.locator('#closeSettings').click();
 for(const width of [320,375,390,412,768,1024,1280,1440]){
  await page.setViewportSize({width,height:900});await nav(page,'library');
  const metrics=await page.evaluate(()=>({client:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
  assert(metrics.scroll<=metrics.client+1,'Horizontal overflow at '+width+'px: '+JSON.stringify(metrics));
 }
 await ctx.close();
 fail=true;({ctx,page}=await makeContext(stored,390));await page.locator('#pdfGrid [data-ap-retry="pdf"]').waitFor();
 fail=false;await page.locator('#pdfGrid [data-ap-retry="pdf"]').click();await waitCards(page,'#pdfGrid .pdf-card',12);await ctx.close();
 assert.deepEqual(errors,[],'No JavaScript page errors');console.log('PASS mocked student catalogue, navigation, reader, download URLs, retry and eight viewport widths');
}finally{await browser.close();await new Promise(done=>server.close(done))}
