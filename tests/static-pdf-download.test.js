import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/download.js';
const valid='https://www.8apdf.me/assets/study-pdfs/d2821525-d8d5-4448-bc5e-55a9ad7f0f64/aa9218ae-24ae-4845-b441-c24ca9c61790.pdf';
test('static Vercel PDF download uses a redirect instead of a second upstream download', async()=>{
 const headers={};let status;
 const res={setHeader(k,v){headers[k]=v},status(x){status=x;return this},end(){return this}};
 await handler({method:'GET',query:{url:valid}},res);
 assert.equal(status,307);assert.equal(headers.Location,valid);
});
