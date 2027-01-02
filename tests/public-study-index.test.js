import test from 'node:test';
import assert from 'node:assert/strict';
import {publicMaterials,publicAnnouncements,cachedLoader} from '../shared/public-study-index.js';
test('public index preserves visible metadata, excludes hidden and raw fields',()=>{
 const rows=publicMaterials([{id:1,published:true,title:'Math',pdf_url:'https://example.com/a.pdf',raw:{private:'secret',createdAt:{_seconds:123}},private:'extra'},{id:2,published:false,pdf_url:'https://example.com/b.pdf'}]);
 assert.equal(rows.length,1);assert.equal(rows[0].raw.createdAt.seconds,123);
 assert.equal(rows[0].private,undefined);assert.equal(rows[0].raw.private,undefined);
 const notices=publicAnnouncements([{id:'a',published:true,title:'School notice',description:'Class update',raw:{keyPoints:['Bring notebook'],private:'x'}},{id:'b',published:false,title:'Hidden'},{id:'c',published:true,title:'Attendance',description:'Attendance for your child who is absent'}]);
 assert.equal(notices.length,1);assert.deepEqual(notices[0].keyPoints,['Bring notebook']);assert.equal(notices[0].raw,undefined);
});
test('concurrent requests share one catalogue read and TTL',async()=>{
 let calls=0,now=0;const load=cachedLoader(async()=>{calls++;return [calls]},{ttl:600000,now:()=>now});
 assert.deepEqual(await Promise.all([load(),load(),load()]),[[1],[1],[1]]);assert.equal(calls,1);
 now=599999;assert.deepEqual(await load(),[1]);now=600000;assert.deepEqual(await load(),[2]);
});
test('failed reads are not cached as success',async()=>{
 let calls=0;const load=cachedLoader(async()=>{if(!calls++)throw Error('HTTP 402');return []});
 await assert.rejects(load,/402/);assert.deepEqual(await load(),[]);
});
test('anonymous index cache only; admin calls bypass public index',async()=>{
 const {publicStudyIndex}=await import('../api/_public-study-index.js');
 const original=globalThis.fetch;let requests=0;
 globalThis.fetch=async()=>{requests++;return new Response(JSON.stringify([{id:'1',title:'Public',pdf_url:'https://example.com/a.pdf',published:true}]),{status:200})};
 try{
  const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v},end(v){this.body=v}});
  const admin=response();assert.equal(await publicStudyIndex({method:'GET',query:{view:'public-index'},headers:{authorization:'Bearer test'}},admin,'materials'),false);assert.equal(requests,0);
  const a=response(),b=response();
  await Promise.all([a,b].map(res=>publicStudyIndex({method:'GET',query:{view:'public-index'},headers:{}},res,'materials')));
  assert.equal(requests,1);assert.equal(a.statusCode,200);assert.match(a.headers['Vercel-CDN-Cache-Control'],/s-maxage=600/);assert.equal(JSON.parse(b.body).items.length,1);
 }finally{globalThis.fetch=original}
});
import {handler} from '../api/_catalogue.js';
import {PUBLIC_SNAPSHOTS} from '../public-catalogue-snapshot.mjs';

function response(){return {headers:{},setHeader(k,v){this.headers[k]=v},end(v){this.body=JSON.parse(v)}}}
const req=(method='GET',query={},headers={})=>({method,query,headers});
test('anonymous catalogue quota outage returns paginated, marked public backup; live resumes unchanged',async()=>{
 const realFetch=globalThis.fetch;
 let status=402;
 globalThis.fetch=async()=>new Response(JSON.stringify(status===200?[{id:'live',published:true,title:'Live'}]:{message:'restricted'}),{status});
 try{
  for(const kind of ['materials','announcements']){
   const one=response();
   await handler(req('GET',{limit:'2'}),one,kind);
   assert.equal(one.statusCode,200);
   assert.equal(one.headers['X-8aPDF-Data-Status'],'stale');
   assert.equal(one.body.stale,true);
   assert.equal(one.body.count,2);
   assert.equal(one.body.nextCursor,'2');
   assert.equal(one.body.backupSource,'public_snapshot');
   const two=response();
   await handler(req('GET',{limit:'2',cursor:'2'}),two,kind);
   assert.equal(two.statusCode,200);
   assert.equal(two.body.data.length,2);
   assert(!two.body.data.some(x=>one.body.data.some(y=>x.id===y.id)));
   const byId=response();
   await handler(req(),byId,kind,PUBLIC_SNAPSHOTS[kind].items[0].id);
   assert.equal(byId.statusCode,200);
   assert.equal(byId.body.stale,true);
   const missing=response();
   await handler(req(),missing,kind,'missing-id');
   assert.equal(missing.statusCode,502);
   const auth=response();
   await handler(req('GET',{}, {authorization:'Bearer test'}),auth,kind);
   assert.equal(auth.statusCode,502);
   const invalid=response();
   await handler(req('GET',{limit:'0'}),invalid,kind);
   assert.equal(invalid.statusCode,400);
   const unauthorized=response();
   await handler(req('POST'),unauthorized,kind);
   assert([401,503].includes(unauthorized.statusCode));
  }
  status=403;
  const blocked=response();await handler(req(),blocked,'materials');
  assert.equal(blocked.statusCode,502);
  status=200;
  const live=response();await handler(req(),live,'materials');
  assert.equal(live.statusCode,200);
  assert.equal(live.body.data[0].id,'live');
  assert.equal(live.body.stale,undefined);
 }finally{globalThis.fetch=realFetch}
});
