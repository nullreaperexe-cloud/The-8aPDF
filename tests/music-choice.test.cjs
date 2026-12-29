/* The former background-music feature is retired; the Drive library is manual only. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
for(const file of ['index.html','classic.html']){
 const html=fs.readFileSync(file,'utf8');
 assert.doesNotMatch(html,/src=["']\/(?:music-choice|bgm-howler)\.js/);
 assert.doesNotMatch(html,/eightapdfSettingsMusic|eightapdfMusicGroup|data-settings-page="music"|__8apdfMusicConsent/);
 require('./versioned-script.cjs')(html,'drive-music.js',{offline:file==='index.html'});
}
assert.doesNotMatch(fs.readFileSync('features/app-core.js','utf8'),/__8apdfMusicConsent/);
assert.doesNotMatch(fs.readFileSync('workspace-upgrade.js','utf8'),/wsSimpleMusic|eightapdfSettingsMusic/);
for(const file of ['music-library/enhance.js','music-library/settings.js']){
 assert.doesNotMatch(fs.readFileSync(file,'utf8'),/setBackground|clearBackground|__8apdfBackgroundAudio|mlSetCurrent|mlResetBg/);
}
const launcher=fs.readFileSync('drive-music.js','utf8');
assert.match(launcher,/if\(target\)\{e\.preventDefault\(\);open\(\)\}/);
assert.match(launcher,/await import\('\/music-library\/player-core\.js/);
assert.match(fs.readFileSync('index.html','utf8'),/id="studioDriveMusic"/);
assert.match(fs.readFileSync('index.html','utf8'),/id="studioMobileDriveMusic"/);
console.log('PASS no welcome music, no background controls, manual Music Library retained');
