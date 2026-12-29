const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),core=fs.readFileSync('features/app-core.js','utf8'),ws=fs.readFileSync('workspace-upgrade.js','utf8');
const early=html.match(/<script id="8apdf-ui-early">([\s\S]*?)<\/script>/)[1];
const palette=core.slice(core.indexOf('const monoThemes='),core.indexOf('let activePaletteFilter='));
const runtime=ws.slice(ws.indexOf('const appearanceKey='),ws.indexOf('window.__8apdfSetWorkspaceTheme='));
function fixture(pref,advanced,systemLight=false,mode='studio'){
 const records={'8apdf_appearance_v1':pref,'8apdf_ws_v4_preferences':JSON.stringify({theme:pref}),'8apdf_classic_glass_settings_v2':JSON.stringify(advanced),'8apdf_ui_mode_v1':mode,'eightapdf_user_name_v2':'Student'};
 const writes=[],data={},style={setProperty(k,v){this[k]=v},getPropertyValue(k){return this[k]||''}};
 const root={dataset:new Proxy(data,{set(obj,key,value){writes.push([key,value]);obj[key]=value;return true}}),style};
 const storage={getItem:k=>records[k]??null};
 const meta={content:''},document={documentElement:root,querySelector:()=>meta,addEventListener(){},getElementById:()=>null};
 const window={localStorage:storage,sessionStorage:storage};
 const ctx=vm.createContext({window,localStorage:storage,sessionStorage:storage,document,navigator:{},matchMedia:()=>({matches:systemLight}),setTimeout(){},settings:advanced,pref:{theme:pref},STUDIO:()=>mode==='studio',$:()=>null});
 vm.runInContext(early,ctx);const initial={tone:data.tone,theme:data.theme,canvas:style.backgroundColor};
 vm.runInContext(palette+';applySitePalette()',ctx);
 vm.runInContext(runtime+';syncDeviceTheme()',ctx);
 return {root,writes,initial,meta,ctx};
}
for(const [pref,advanced,systemLight,expected] of [
 ['dark',{theme:'light'},true,'dark'],['light',{theme:'pure-black'},false,'light'],
 ['system',{theme:'light'},false,'dark'],['system',{theme:'pure-black'},true,'light'],
 ['invalid',{theme:'combo-2-daylight'},false,'dark'],['original',{theme:'combo-4-velvet'},true,'dark'],
 ['light',{theme:'custom',customMode:'dark'},false,'light']
]){
 const f=fixture(pref,advanced,systemLight);
 assert.equal(f.initial.tone,expected);assert.equal(f.root.dataset.tone,expected);
 assert(f.writes.filter(([key])=>key==='tone').every(([,value])=>value===expected),'Opposite tone written during startup: '+pref+' '+advanced.theme);
 assert.equal(f.initial.canvas,expected==='dark'?'#000000':'#f6f8fc');
 assert.equal(f.root.style.colorScheme,expected);assert.equal(f.meta.content,f.initial.canvas);
}
const classic=fixture('light',{theme:'pure-black'},false,'classic');assert.equal(classic.initial.tone,'light');assert.equal(classic.root.dataset.tone,'light');
console.log('PASS conflicting legacy and workspace preferences never write an opposite theme during refresh');
