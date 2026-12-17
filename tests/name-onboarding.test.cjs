const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('name-onboarding.js','utf8');
const marker='8apdf_orbital_name_v20261216_reconfirm';
function fixture(saved={},blocked=[],direct=false){
 const nodes={};const node=id=>nodes[id]||=( {id,value:'',dataset:{},attrs:{},handlers:{},inert:false,disabled:false,textContent:'',classList:{add(){},remove(){}},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,v){this.handlers[k]=v},removeEventListener(){},querySelector(){return node('button')},focus(){document.activeElement=this},blur(){}} );
 const document={getElementById:node,documentElement:{dataset:{}},body:node('body'),activeElement:null};document.activeElement=document.body;document.body.children=[node('main'),node('nameModal'),node('welcomeScreen')];
 const local=new Map(Object.entries(saved)),session=new Map(),timers=[];
 const storage=(kind,map)=>({getItem(k){if(blocked.includes(kind))throw Error('blocked');return map.get(k)||null},setItem(k,v){if(blocked.includes(kind))throw Error('blocked');map.set(k,v)}});
 let confirmed=[],finished=0,welcome=[];
 const window={__8apdfDirectPdfEntry:direct,localStorage:storage('local',local),sessionStorage:storage('session',session),matchMedia:()=>({matches:true}),__8apdfStartOrbitalWelcome(name,done){welcome.push(name);timers.push(done)}};
 vm.runInNewContext(source,{window,document,setTimeout:fn=>timers.push(fn),console});
 const opened=window.initNameOnboarding({onConfirm:n=>confirmed.push(n),onFinish:()=>finished++});
 return {opened,nodes,local,session,confirmed,welcome,submit(value){node('nameInput').value=value;node('nameForm').handlers.submit({preventDefault(){}})},flush(){while(timers.length)timers.shift()()},get finished(){return finished}};
}
let f=fixture();assert(f.opened);assert(f.nodes.button.disabled);assert(f.nodes.main.inert);
f.submit('   ');assert.equal(f.confirmed.length,0);assert.equal(f.nodes.nameInput.attrs['aria-invalid'],'true');assert(!f.local.has(marker));
f.submit('  अनन्या  李  ');assert.equal(f.local.get('eightapdf_user_name_v2'),'अनन्या  李');assert.equal(f.local.get(marker),'complete');assert.deepEqual(f.welcome,['अनन्या  李']);
f.submit('Other');assert.equal(f.confirmed.length,1);f.flush();assert.equal(f.finished,1);assert(!f.nodes.main.inert);assert.equal(f.nodes.nameModal.attrs['aria-hidden'],'true');
for(const key of ['eightapdf_user_name','eightapdf_user_name_v2']){f=fixture({[key]:'Old name',unrelated:'keep'});assert(f.opened);assert.equal(f.nodes.nameInput.value,'');assert.equal(f.local.get('unrelated'),'keep')}
f=fixture({['8apdf_orbital_name_v20261205']:'complete','eightapdf_user_name_v2':'Old name'});assert(f.opened);assert.equal(f.nodes.nameInput.value,'');f.submit('New name');assert.equal(f.local.get(marker),'complete');assert.equal(f.local.get('eightapdf_user_name_v2'),'New name');
f=fixture({[marker]:'complete'});assert(f.opened);
f=fixture({[marker]:'complete','eightapdf_user_name_v2':'Student'});assert(!f.opened);
f=fixture({},['local']);f.submit('Name');assert.equal(f.session.get(marker),'complete');f.flush();assert.equal(f.finished,1);
f=fixture({},['local','session']);f.submit('<img onerror=alert(1)>');assert.deepEqual(f.welcome,['img onerror=alert(1)']);f.flush();assert.equal(f.finished,1);
f=fixture({},[],true);assert(!f.opened);assert(!f.nodes.main.inert);assert(!f.local.has(marker));assert(!f.nodes.nameForm.handlers.submit);assert.equal(f.nodes.nameModal.attrs['aria-hidden'],'true');
f=fixture({[marker]:'complete','eightapdf_user_name_v2':'Returning'},[],true);assert(!f.opened);assert(!f.nodes.main.inert);assert.equal(f.local.get('eightapdf_user_name_v2'),'Returning');
const html=fs.readFileSync('index.html','utf8');assert(html.includes('if(needsName||window.__8apdfDirectPdfEntry)return'));assert(html.indexOf('id="8apdf-direct-pdf-entry"')<html.indexOf('id="8apdf-welcome-first-paint"'));assert(html.includes(marker));assert(html.includes('identityLiveName'));assert(html.includes('aria-modal="true"'));assert(html.includes('for="nameInput"'));assert(html.includes('__8apdfStartOrbitalWelcome'));
console.log('PASS orbital identity: forced migration, once-only marker, Unicode, validation, duplicate submit, storage fallback, safe text, and release');
