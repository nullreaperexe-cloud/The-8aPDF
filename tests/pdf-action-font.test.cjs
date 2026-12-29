const assert=require('node:assert/strict'),fs=require('node:fs');
const core=fs.readFileSync('features/app-core.js','utf8');
const ws=fs.readFileSync('workspace-upgrade.js','utf8');
const index=fs.readFileSync('index.html','utf8');
const css=fs.readFileSync('site-unified-font.css','utf8');
// Home cards have two primary actions and a header share button.
// The explorer retains all four actions including summary.
const render=core.match(/function card\(x,latest=false\)\{.*?`\}/)?.[0];
assert(render,'Home card renderer missing');
const actions=render.split('class="card-actions"')[1];
assert.deepEqual([...actions.matchAll(/data-pdf="(\w+)"/g)].map(m=>m[1]),['preview','download']);
assert.match(render,/pdf-card-controls.*data-pdf="share".*aria-label="Share PDF".*data-bookmark=.*<h3/);
assert(!render.includes('data-pdf="summary"'));
assert(ws.includes('function summaryClick(e)')&&ws.includes('data-pdf="summary"'));
const {pdfCard}=require('../shared/pdf-card.js');
const explorer=pdfCard({id:'sample',title:'Homework'});
assert.deepEqual([...explorer.split('class="explorer-actions"')[1].matchAll(/data-action="(\w+)"/g)].map(m=>m[1]),['preview','download','share','summary']);
assert(css.includes("Space Grotesk")&&css.includes('--8apdf-text-font'),'Website font tokens missing');
assert(css.includes('html body')&&css.includes('font-family:var(--8apdf-text-font)!important'),'Consistent font override missing');
assert(css.includes(':not([class*="icon"])'),'Icon fonts should be preserved');
assert(css.includes('.card-actions > .action.pdf-summary-utility'),'Matching PDF button styling missing');
assert(index.includes('Website Font<small>Space Grotesk'),'Settings must not offer incompatible font choices');
assert(index.includes('/site-unified-font.css?v=unified-20261030-v1'),'Global CSS is not loaded');
require('./versioned-script.cjs')(index,'features/app-core.js');
console.log('PASS all PDF actions match and a shared website font is loaded');
