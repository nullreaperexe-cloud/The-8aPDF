/* Optional, non-modal music preference. Existing consent values are unchanged. */
(()=>{
 'use strict';
 const KEY='8apdf_music_choice_v1';
 const valid=v=>v==='with'||v==='without'?v:null;
 let screen=null, choiceInMemory=null;
 function getChoice(){
  try{const v=valid(localStorage.getItem(KEY));if(v)return v}catch{}
  try{return valid(sessionStorage.getItem(KEY))||choiceInMemory}catch{return choiceInMemory}
 }
 function choose(value){
  if(!valid(value)||!screen)return;
  choiceInMemory=value;
  try{localStorage.setItem(KEY,value)}catch{try{sessionStorage.setItem(KEY,value)}catch{}}
  const hadFocus=screen.contains(document.activeElement);
  screen.remove();screen=null;
  if(hadFocus)document.getElementById('profileBtn')?.focus({preventScroll:true});
  window.__8apdfBackgroundAudio?.acceptChoice?.(value==='with');
  document.dispatchEvent(new CustomEvent('8apdf:music-choice',{detail:{enabled:value==='with'}}));
 }
 function request(){
  if(getChoice()||screen)return false;
  if(!document.body){document.addEventListener('8apdf:music-choice',()=>{if(screen&&getChoice()){screen.remove();screen=null}});
 window.addEventListener('storage',event=>{if(event.key===KEY&&getChoice()&&screen){screen.remove();screen=null}});
 document.addEventListener('DOMContentLoaded',request,{once:true});return false}
  if(document.getElementById('nameModal')?.classList.contains('show')||document.getElementById('welcomeScreen')?.classList.contains('show'))return false;
  screen=document.createElement('section');
  screen.id='eightapdfMusicChoice';
  screen.className='music-choice-screen ap-optional-music';
  screen.setAttribute('role','region');
  screen.setAttribute('aria-labelledby','musicChoiceTitle');
  screen.style.cssText='position:relative!important;inset:auto!important;margin:16px auto!important;width:min(760px,calc(100% - 32px))!important;height:auto!important;min-height:0!important;max-height:40dvh;overflow:auto!important;display:block!important;padding:16px!important;box-sizing:border-box;background:var(--surface,#202020)!important;color:var(--text,#fff)!important;border:1px solid var(--line-bold,#777);border-radius:16px;box-shadow:0 8px 24px #0004;z-index:auto!important;backdrop-filter:none!important';
  screen.innerHTML='<h2 id="musicChoiceTitle" style="font-size:1rem;margin:0 0 6px;color:inherit">Study with music?</h2><p style="margin:0 0 12px;color:inherit;font-size:.85rem">Optional background music. Change your choice in Settings anytime.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="solid" style="min-height:44px;flex:1" data-music-choice="with">With Music</button><button type="button" class="solid" style="min-height:44px;flex:1" data-music-choice="without">Skip / No Music</button></div>';
  const hero=document.getElementById('home');if(hero)hero.insertAdjacentElement('afterend',screen);else document.body.appendChild(screen);
  screen.querySelectorAll('[data-music-choice]').forEach(button=>button.addEventListener('click',()=>choose(button.dataset.musicChoice)));
  screen.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();choose('without')}});
  return true;
 }
 window.__8apdfMusicConsent={request,getChoice,isComplete:()=>Boolean(getChoice())};
 document.addEventListener('DOMContentLoaded',request,{once:true});
 window.addEventListener('pageshow',request);
})();