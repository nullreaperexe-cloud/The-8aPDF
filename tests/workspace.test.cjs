const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const {randomBytes,timingSafeEqual,createHash}=require('node:crypto');
const dirname=path.join(__dirname,'..','api');
function load(fname,bindings){let code=fs.readFileSync(path.join(dirname,fname),'utf8');code=code.replace(/^import[^\n]*\n/gm,'').replace(/export const config=/,'const config=').replace(/export default async function handler/,'async function handler');return new Function(...Object.keys(bindings),code+'\nreturn {handler,config:typeof config!=="undefined"?config:null};')(...Object.values(bindings));}
function response(){let code=200,payload;return {status(n){code=n;return this},setHeader(){return this},json(obj){payload=obj;return this},result(){return {code,payload}}}}
async function* chunks(buf){yield buf}
function makeReq(body,token,more={}){return {method:'POST',headers:{'x-upload-token':token,'content-type':'application/pdf','x-filename':'school.pdf','content-length':body.length,...more},[Symbol.asyncIterator](){return chunks(body)}}}
(async()=>{
const stored=[];const put=async(path,data,options)=>{stored.push({path,data,options});return {url:'https://example.public.blob.vercel-storage.com/shared-pdfs/file.pdf'}};
const {handler,config}=load('upload-pdf.js',{put,randomBytes,timingSafeEqual,createHash,Buffer,process:{env:{PDF_UPLOAD_TOKEN:'sample-secret',BLOB_READ_WRITE_TOKEN:'sample-blob'}}});
assert.deepEqual(config,{api:{bodyParser:false}});
let result=response();await handler(makeReq(Buffer.from('%PDF-1.7\nHello'),'wrong'),result);assert.equal(result.result().code,401);
result=response();await handler(makeReq(Buffer.from('HACKSCRIPT'),'sample-secret'),result);assert.equal(result.result().code,415);
result=response();await handler(makeReq(Buffer.from('%PDF-1.7\nHello'), 'sample-secret',{'x-owner-key':'a'.repeat(64)}),result);assert.equal(result.result().code,201);assert.equal(stored.length,2);assert.equal(stored[0].options.contentType,'application/pdf');assert.equal(stored[1].options.contentType,'application/json');const record=JSON.parse(stored[1].data);assert.equal(record.ownerHash,createHash('sha256').update('a'.repeat(64)).digest('hex'));assert.match(result.result().payload.shortUrl,/^\/p[0-9a-f]{14}$/);
console.log('PASS upload auth, file type, public short link, owner linkage');
const {default:summary}=await import('../api/pdf-summarize.js');
const originalFetch=global.fetch, savedEnv=process.env;
let calls=0;
try {
 process.env={...savedEnv,CLOUDFLARE_API_TOKEN:'',CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32)};
 global.fetch=async (url,options)=>{
  calls++;
  assert(url.startsWith('https://api.cloudflare.com/client/v4/accounts/'+'a'.repeat(32)+'/ai/run/'));
  assert.equal(options.headers.Authorization,'Bearer dummy');
  assert.match(JSON.parse(options.body).messages[1].content,/PDF title: Science/);
  return Response.json({success:true,result:{response:'Science Ch8: Example Summary'}});
 };
 result=response();await summary({method:'GET',headers:{}},result);assert.equal(result.result().payload.configured,false);
 process.env.CLOUDFLARE_API_TOKEN='dummy';
 result=response();await summary({method:'GET',headers:{}},result);assert.equal(result.result().payload.configured,true);
 result=response();await summary({method:'POST',headers:{'x-forwarded-for':'unit-test'},body:{title:'Science',text:'Sentence '.repeat(30)}},result);
 assert.equal(result.result().code,200);assert.equal(calls,1);assert.match(result.result().payload.summary,/Science Ch8/);
 console.log('PASS Cloudflare summary configuration and mocked generation');
} finally {global.fetch=originalFetch;process.env=savedEnv}
})().catch(e=>{console.error(e);process.exit(1)});

// Static assertions prevent accidentally disconnecting original features.
const root=path.join(__dirname,'..');
const ui=fs.readFileSync(path.join(root,'workspace-upgrade.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const core=fs.readFileSync(path.join(root,'features/app-core.js'),'utf8');
assert(ui.includes('function buildSidebar()'));
assert(ui.includes('function summarize(doc)'));
assert(ui.includes('function settings()'));
assert(html.includes('/workspace-upgrade.js')&&html.includes('/performance-home.css')&&fs.readFileSync(path.join(root,'performance-home.css'),'utf8').includes('workspace-upgrade.css'));
assert(core.includes('window.__8apdfStudyBridge=')&&html.includes('features/app-core.js'));
assert(core.includes('window.__8apdfZipExport=createPdfZip'));
const subjectStart=core.indexOf("document.addEventListener('click',e=>{const b=e.target.closest('[data-sidebar-subject]')");
assert(subjectStart>=0,'Sidebar subject click handler missing');
const subjectHandler=core.slice(subjectStart,core.indexOf("});$('#morePdf').onclick",subjectStart));
assert(subjectHandler.includes("window.matchMedia('(max-width:810px)').matches"),'Subject selection must only auto-close sidebar on phone');
assert(subjectHandler.includes("document.documentElement.dataset.studioMobileMenu==='open'"),'Only close an open mobile sidebar');
assert(!/scrollToSection\('#library'\);\$\('#studioSidebarClose'\)\?\.click\(\)/.test(subjectHandler),'Unconditional subject-click sidebar close would break desktop');
const sidebarModule=fs.readFileSync(path.join(root,'features/sidebar-toggle.js'),'utf8');
assert(html.includes('/features/sidebar-toggle.js'),'Sidebar feature must be loaded');
assert(sidebarModule.includes("sidebar.addEventListener('click',event=>{if(mobile()&&event.target.closest('.studio-side-link,.studio-side-wordmark'))setOpen(false)},{capture:true}"),'Mobile nav auto-close must remain intact');
console.log('PASS responsive subject sidebar behavior: desktop stays open; mobile closes');
console.log('PASS existing 8aPDF integration markers');