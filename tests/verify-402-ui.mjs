import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {PUBLIC_SNAPSHOTS} from '../public-catalogue-snapshot.mjs';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1280,height:900}});
await page.addInitScript(()=>{localStorage.setItem('eightapdf_user_name_v2','Student Test');localStorage.setItem('8apdf_ui_mode_v1','studio');localStorage.setItem('8apdf_term_choice_v3','all')});
const blocked=new Set();
const origin='http://127.0.0.1:8765';
await page.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(u.hostname.endsWith('supabase.co')||u.origin===origin&&(/^\/api\/(materials|announcements|school-calendar)/).test(u.pathname)){
  blocked.add(u.pathname.split('?')[0]);return route.fulfill({status:402,body:'Simulated payment restriction'});
 }
 const match=u.pathname.match(/^\/data\/public-(materials|announcements)-index.json$/);
 if(match)return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({...PUBLIC_SNAPSHOTS[match[1]],generatedAt:'2026-12-25T00:00:00Z',stale:true})});
 if(u.origin!==origin)return route.abort();
 return route.continue();
});
try{
 const r=await page.goto(origin+'/',{waitUntil:'domcontentloaded',timeout:45000});assert.equal(r.status(),200);
 await page.waitForFunction(()=>window.__8apdfStudyBridge?.documents().length===169&&window.__8apdfStudyBridge?.announcements().length===337&&window.__8apdfCalendar?.today(),{},{timeout:60000});
 const result=await page.evaluate(()=>{let b=window.__8apdfStudyBridge,d=b.documents();return {documents:d.length,announcements:b.announcements().length,staticPDFs:d.filter(x=>x.pdfUrl.includes('/assets/study-pdfs/')).length,supabasePDFs:d.filter(x=>x.pdfUrl.includes('supabase.co/storage')).length,timetableDays:b.timetable().length,schoolDay:b.schoolDay(),calendarAvailable:!!window.__8apdfCalendar.today()}});
 assert.equal(result.documents,169);assert.equal(result.announcements,337);assert.equal(result.staticPDFs,4);assert.equal(result.supabasePDFs,0);assert.equal(result.timetableDays,6);assert(result.calendarAvailable);
 // Search library data through the same UI bridge, with real DOM input.
 await page.evaluate(()=>{window.__8apdfStudyBridge.navigate('library');document.querySelector('[data-school-term="all"]').click();const e=document.querySelector('#searchInput');e.value='Fully Completed Chapter 1';e.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.waitForTimeout(1200);
 const grid=await page.locator('#pdfGrid').textContent();console.log('SEARCH RESULT',JSON.stringify({grid:grid.slice(0,450),status:await page.locator('#libraryStatus').innerText()}));assert.equal(await page.locator('#pdfGrid .pdf-card').count(),1,'Search should produce one matching card');assert(/fully completed|chapter 1/i.test(grid),'Search should find the Maths material');assert.match(await page.locator('#libraryStatus').textContent(),/1 results/);
 assert(blocked.has('/api/materials'));assert(blocked.has('/api/announcements'));assert(blocked.has('/api/school-calendar'));
 console.log('BROWSER OUTAGE RESULT',JSON.stringify({...result,search:true,blockedApis:[...blocked].filter(x=>x.startsWith('/api/'))}));
}finally{await browser.close()}
