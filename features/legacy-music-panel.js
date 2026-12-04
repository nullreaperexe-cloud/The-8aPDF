const $=id=>document.getElementById(id);
export function mountMusic(){
 if($('eightapdfMusicPlayerFrame'))return window.__8apdfMusic;
 const holder=document.createElement('aside');holder.className='persistent-music settings-music-only';holder.innerHTML='<div id="persistentMusicPanel" class="persistent-music-panel" aria-hidden="true"><button type="button" id="persistentMusicClose" aria-label="Close music controls">×</button><iframe id="eightapdfMusicPlayerFrame" title="Background Music - Elfsight" src="/music-player.html?v=20261013-autostart" allow="autoplay; encrypted-media" loading="eager"></iframe><small id="persistentMusicStatus">Music loads once and stays with your workspace.</small></div>';document.body.append(holder);
 const show=()=>{$('persistentMusicPanel').classList.add('open');$('persistentMusicPanel').setAttribute('aria-hidden','false');$('persistentMusicClose').focus({preventScroll:true})};
 const close=()=>{$('persistentMusicPanel').classList.remove('open');$('persistentMusicPanel').setAttribute('aria-hidden','true')};$('persistentMusicClose').onclick=close;
 const start=()=>{try{$('eightapdfMusicPlayerFrame').contentWindow.__8apdfStartMusic?.()}catch{}};
 window.__8apdfMusic={show,start};$('eightapdfMusicPlayerFrame').addEventListener('load',start);
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==$('eightapdfMusicPlayerFrame').contentWindow)return;if(e.data?.type==='8apdf:music-state')$('persistentMusicStatus').textContent=e.data.playing?'Playing · continues across your pages':e.data.blocked?'Tap Play in the player to start music.':'Ready · autoplay starts when your browser allows it.'});
 return window.__8apdfMusic;
}
