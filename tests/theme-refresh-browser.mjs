import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
const root=resolve('.');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://localhost').pathname,file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root+sep))throw Error('path');const body=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
try{
 for(const [pref,legacy,os,tone] of [['pure-black','light','light','dark'],['light','pure-black','dark','light'],['system','light','dark','dark'],['system','pure-black','light','light']]){
  const ctx=await browser.newContext({colorScheme:os,viewport:{width:390,height:844}});
  await ctx.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await ctx.addInitScript(({pref,legacy})=>{
   if(!sessionStorage.getItem('theme-test')){localStorage.setItem('eightapdf_user_name_v2','Student');localStorage.setItem('8apdf_ui_mode_v1','studio');localStorage.setItem('8apdf_ws_v4_preferences',JSON.stringify({theme:pref}));localStorage.setItem('8apdf_classic_glass_settings_v2',JSON.stringify({theme:legacy}));sessionStorage.setItem('theme-test','1')}
   const trace=window.__toneTrace=[];
   new MutationObserver(records=>{for(const r of records)if(r.target===document.documentElement)trace.push({old:r.oldValue,now:r.target.dataset.tone})}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-tone'],attributeOldValue:true});
  },{pref,legacy});
  const page=await ctx.newPage();
  for(let i=0;i<3;i++){
   if(i===0)await page.goto(base,{waitUntil:'domcontentloaded'});else await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>typeof window.__8apdfApplyEffectiveTheme==='function'&&document.getElementById('crimsonThemeToggle')&&!document.documentElement.dataset.apBoot);
   const state=await page.evaluate(()=>({tone:document.documentElement.dataset.tone,trace:window.__toneTrace,canvas:getComputedStyle(document.documentElement).backgroundColor,body:getComputedStyle(document.body).backgroundColor,scheme:getComputedStyle(document.documentElement).colorScheme}));
   assert.equal(state.tone,tone);assert.equal(state.scheme,tone);
   assert.equal(state.canvas,tone==='dark'?'rgb(5, 3, 4)':'rgb(248, 245, 247)');
   const wrong=state.trace.filter((x,index)=>x.now!==tone||(x.old&&x.old!==tone&&!(index===0&&tone==='light'&&x.old==='dark')));
   assert.deepEqual(wrong,[],JSON.stringify({pref,legacy,os,state}));
  }
  await ctx.close();
 }
 console.log('PASS 12 browser navigations/reloads: explicit dark/light and system preference conflicts never flip tone');
}finally{await browser.close();await new Promise(done=>server.close(done))}
