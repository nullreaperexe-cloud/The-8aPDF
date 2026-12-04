const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
test('music library is retired without stale main or classic entry points',()=>{for(const page of ['index.html','classic.html'])assert.doesNotMatch(read(page),/studioDriveMusic|studioMobileDriveMusic|\/drive-music\.js|\/music-launch\.(?:js|css)/);for(const p of ['drive-music.js','api/music-search.js','music-library/player-core.js','features/legacy-music-panel.js'])assert.equal(fs.existsSync(p),false);});
test('Limited settings avoid hidden palette work and animated overlays',()=>{const core=read('features/app-core.js');const ui=read('features/limited-workspace.js');const css=read('features/settings-lightweight.css');assert.match(core,/if\(document.documentElement.id!=='limited-ui'\)renderPalette\(\)/);assert.match(ui,/const next=settingsOpen\?null:layers.find/);assert.doesNotMatch(ui,/Music Library|__8apdfDriveMusic/);assert.match(css,/grid-template-columns:minmax\(0,1fr\)!important/);assert.match(css,/max-width:810px/);assert.match(read('index.html'),/settings-lightweight\.css\?v=1/);for(const p of ['features/app-core.js','features/limited-workspace.js','workspace-pages.js','workspace-upgrade.js'])assert.doesNotThrow(()=>new vm.Script(read(p),{filename:p}));});
