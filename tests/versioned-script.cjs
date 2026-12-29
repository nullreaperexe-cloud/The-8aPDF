const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const worker = readFileSync(join(__dirname,'..','sw.js'),'utf8');

// Verify the page and offline cache agree, without pinning a retired release ID.
module.exports = function versionedScript(html,path,{id,offline=true}={}) {
  const tags = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>/g)]
    .filter(([,src])=>src.split('?')[0]==='/'+path);
  assert.equal(tags.length,1,'Expected one script for '+path);
  const [tag,src] = tags[0];
  assert.match(tag,/\sdefer(?:\s|>)/,'Defer '+path);
  if(id) assert(tag.includes('id="'+id+'"'),'Missing script id '+id);
  assert.match(src,/\?v=[\w.-]+$/,'Missing cache version for '+path);
  if(offline) assert(worker.includes(JSON.stringify(src)),'Offline version mismatch for '+path);
  return tags[0].index;
};
