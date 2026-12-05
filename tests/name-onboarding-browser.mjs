import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('.'),types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
let base=process.env.ONBOARDING_BASE_URL,server;
if(!base){server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname,file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root+sep))throw Error('Invalid path');res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(await readFile(file))}catch{res.end()}});await new Promise(done=>server.listen(0,'127.0.0.1',done));base='http://127.0.0.1:'+server.address().port}
const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
const marker='8apdf_orbital_name_v20261205',artifacts=process.env.ONBOARDING_ARTIFACT_DIR;
if(artifacts)await mkdir(artifacts,{recursive:true});
const nameModal=p=>p.locator('#nameModal'),input=p=>p.locator('#nameInput'),button=p=>p.locator('#nameForm button');
async function context(saved={},options={}){const ctx=await browser.newContext({viewport:{width:1440,height:900},...options});await ctx.addInitScript(saved=>{if(!sessionStorage.getItem('seeded')){for(const [k,v]of Object.entries(saved))localStorage.setItem(k,v);sessionStorage.setItem('seeded','1')}},saved);const page=await ctx.newPage();await page.goto(base,{waitUntil:'domcontentloaded'});return{ctx,page}}
try{
 let {ctx,page}=await context();await nameModal(page).waitFor({state:'visible'});assert(await button(page).isDisabled());await input(page).fill('  ');assert(await button(page).isDisabled());
 await page.reload({waitUntil:'domcontentloaded'});await nameModal(page).waitFor({state:'visible'});
 for(const [width,height] of [[1440,900],[390,844],[320,568],[390,360],[844,390]]){await page.setViewportSize({width,height});await input(page).fill('अनन्या 李');await button(page).scrollIntoViewIfNeeded();const m=await nameModal(page).evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth}));assert(m.scroll<=m.width+1);assert(await button(page).isVisible());assert.equal(await page.locator('#nameModal #myShortLinks').count(),0);assert.equal(await page.locator('#nameModal .orbital-art').count(),2);assert.equal(await nameModal(page).evaluate(el=>getComputedStyle(el).overflowY),'hidden');assert.equal(await page.locator('#identityLiveName').textContent(),'अनन्या 李');if(artifacts)await page.screenshot({path:resolve(artifacts,'orbital-'+width+'x'+height+'.png')})}
 await button(page).click();await page.locator('#welcomeScreen.show').waitFor();assert.equal(await page.locator('#orbitalWelcomeName').textContent(),'अनन्या 李');assert.equal(await page.evaluate(k=>localStorage.getItem(k),marker),'complete');await page.locator('#welcomeScreen.show').waitFor({state:'detached',timeout:5000});assert(!await nameModal(page).isVisible());assert.equal(await page.locator('main').evaluate(el=>el.inert),false);
 await page.reload({waitUntil:'domcontentloaded'});assert(!await nameModal(page).isVisible());await ctx.close();
 ({ctx,page}=await context({'eightapdf_user_name_v2':'Returning User','8apdf_skip_welcome':'1'}));await nameModal(page).waitFor({state:'visible'});assert.equal(await input(page).inputValue(),'Returning User');await button(page).click();await page.locator('#welcomeScreen.show').waitFor();await page.locator('#welcomeScreen.show').waitFor({state:'detached',timeout:5000});await page.reload({waitUntil:'domcontentloaded'});assert(!await nameModal(page).isVisible());await ctx.close();
 ({ctx,page}=await context({}, {reducedMotion:'reduce'}));await nameModal(page).waitFor({state:'visible'});assert.equal(await page.locator('.identity-emblem').evaluate(e=>getComputedStyle(e).animationName),'none');await ctx.close();
 console.log('PASS new and returning visitors, responsive layouts, live preview, welcome transition, persistence and reduced motion');
}finally{await browser.close();if(server)await new Promise(done=>server.close(done))}
