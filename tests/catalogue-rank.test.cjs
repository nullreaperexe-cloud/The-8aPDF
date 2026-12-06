const assert=require('node:assert/strict');
(async()=>{const {rankCatalogue,compactSources}=await import('../shared/catalogue-rank.js');
const sources=Array.from({length:540},(_,i)=>({id:'p'+i,type:'pdf',title:'Science Chapter '+i,chapter:String(i),subject:'Science',description:'Notes'}));
sources.push({id:'wrong',type:'pdf',title:'Maths Chapter 13',chapter:'13',subject:'Mathematics'});
const ranked=rankCatalogue('science chapter 13 pdf',[],sources,'2026-12-06');
assert.equal(ranked[0].id,'p13');assert(!ranked.some(x=>x.id==='wrong'));assert(ranked.length<=14);
assert(compactSources(sources,12000).length<540);console.log('PASS catalogue ranking');
})().catch(e=>{console.error(e);process.exitCode=1});
