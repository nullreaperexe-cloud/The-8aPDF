import test from 'node:test';
import assert from 'node:assert/strict';
import {withPublicSnapshot,publicMaterials} from '../shared/public-study-index.js';
import {staticPdfUrl} from '../shared/static-pdf-urls.js';
import {PUBLIC_SNAPSHOTS,SHORT_LINK_SNAPSHOT} from '../public-catalogue-snapshot.mjs';
test('all four known copies use static hosting only',()=>{
 assert.equal(PUBLIC_SNAPSHOTS.materials.items.length,169);
 assert.equal(PUBLIC_SNAPSHOTS.announcements.items.length,337);
 assert.equal(PUBLIC_SNAPSHOTS.materials.items.filter(x=>x.pdf_url.includes('/assets/study-pdfs/')).length,4);
 assert.equal(PUBLIC_SNAPSHOTS.materials.items.filter(x=>x.pdf_url.includes('supabase.co/storage/')).length,0);
 assert.equal(Object.keys(SHORT_LINK_SNAPSHOT).length,22);
 const missing='https://xudhjwojgxblbsebkzso.supabase.co/storage/v1/object/public/study-pdfs/d2821525-d8d5-4448-bc5e-55a9ad7f0f64/2c4346a7-393c-4b3f-86b6-7f802d6a964f.pdf';
 assert.equal(staticPdfUrl(missing),missing);
});
test('Supabase 402 retains public library and notices even after >24h',async()=>{
 for(const kind of ['materials','announcements']){
  const load=withPublicSnapshot(kind,async()=>{throw Error('HTTP 402')});
  const items=await load();
  assert.equal(items.length,kind==='materials'?169:337);
  assert.equal(items.stale,true);
  assert.equal(items.generatedAt,PUBLIC_SNAPSHOTS[kind].generatedAt);
 }
});
test('successful fresh data replaces last-known snapshot without preserving archived items',async()=>{
 let fail=false;const clean=[{id:'updated'}];
 const load=withPublicSnapshot('materials',async()=>{if(fail)throw Error('HTTP 402');return clean});
 assert.deepEqual(await load(),clean);fail=true;
 const fallback=await load();assert.equal(fallback.length,1);assert.equal(fallback[0].id,'updated');assert.equal(fallback.stale,true);
});
