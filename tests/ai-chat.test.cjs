const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const {batches,verified,default:handler,MODEL}=await import('../api/pdf-chat.js');
 const s=Array.from({length:600},(_,i)=>({id:String(i),type:i%2?'pdf':'announcement',title:'Chapter '+i,description:'x'.repeat(200)}));
 assert.deepEqual(batches(s,10000).flat(),s);assert.deepEqual(verified({answer:'Hi',ids:['1','1','2','fake'],announcementIds:['2','1']},s),{answer:'Hi',ids:['1'],announcementIds:['2']});
 assert.equal(verified({answer:'Hi',ids:[]},s).answer,'Hi');
 assert.equal(MODEL,'@cf/google/gemma-4-26b-a4b-it');const old=process.env.CLOUDFLARE_API_TOKEN;delete process.env.CLOUDFLARE_API_TOKEN;let value;const res={setHeader(){return this},status(){return this},json(o){value=o;return this}};await handler({method:'GET'},res);assert.equal(value.aiConfigured,false);if(old)process.env.CLOUDFLARE_API_TOKEN=old;
 assert(!fs.readFileSync('api/pdf-chat.js','utf8').includes('api.groq.com'));console.log('PASS complete batching, verified IDs and configuration');
})().catch(e=>{console.error(e);process.exitCode=1});

assert(!fs.readFileSync('features/study-chat.js','utf8').includes("mode==='finder'"));

(async()=>{const {greeting,libraryIntent}=await import('../api/pdf-chat.js');assert(greeting('yo'));assert(!libraryIntent('yo'));assert(!libraryIntent('explain algebra'));assert(libraryIntent('Science chapter 13 ke PDFs dikha'));assert(libraryIntent('hamara next test kab hai'));assert(libraryIntent('aur chapter 14',[{role:'user',content:'Science PDFs'}]));})().catch(e=>{console.error(e);process.exitCode=1});
