/* Tiny music launcher: no song DOM, images, audio or styles load until opened. */
(()=>{'use strict';
 let loading=null;
 const css=['base.css','frame.css','components.css','mobile.css','limited.css'];
 function style(name){
  return new Promise(resolve=>{
   const link=document.createElement('link');link.rel='stylesheet';
   link.href='/music-library/'+name+'?v=music-fullheight-20261205';
   link.onload=resolve;link.onerror=resolve;document.head.append(link);
  });
 }
 async function ensure(){
  if(!loading)loading=(async()=>{
   const styleReady=Promise.all(css.map(style));
   await import('/music-library/player-core.js?v=20261115-exclusive-audio-v8');
   await styleReady;
   const module=await import('/music-library/enhance.js?v=manual-only-20261204');
   return module;
  })().catch(e=>{loading=null;throw e});
  return loading;
 }
 async function open(){if(window.__8apdfFeatures?.enter('music')===false)return;
  try{const addon=await ensure();if(window.__8apdfFeatures?.enabled('music')===false)return;window.__8apdfDriveMusic?.open?.();addon.attach();}
  catch(e){console.error('Music library could not load',e);alert('Music Library is unavailable. Refresh and try again.')}
 }
 window.__8apdfDriveMusic={open,minimize:()=>{},getState:()=>({opened:false,playing:false,tracks:0}),reload:open};
 document.addEventListener('click',e=>{
  const target=e.target instanceof Element?e.target.closest('#studioDriveMusic,#studioMobileDriveMusic'):null;
  if(target){e.preventDefault();open()}
 });
 // Existing tests and behaviour: don't focus the song input on small phones.
 const shouldFocus=()=>window.matchMedia?.('(min-width:661px)')?.matches;
})();
