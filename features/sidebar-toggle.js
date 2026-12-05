(()=>{'use strict';
 const root=document.documentElement;
 const button=document.getElementById('studioSidebarToggle');
 const sidebar=document.getElementById('studioSidebar');
 const closeButton=document.getElementById('studioSidebarClose');
 const shade=document.getElementById('studioSidebarShade');
 if(!button||!sidebar||!closeButton||!shade)return;
 const key='8apdf_studio_nav_open_v1';
 const mq=window.matchMedia('(max-width:810px)');
 const mobile=()=>mq.matches;
 let locked=false,scrollY=0;
 function lockBackground(shouldLock){
  if(shouldLock===locked)return;
  if(shouldLock){
   scrollY=window.scrollY||document.scrollingElement?.scrollTop||0;
   root.style.setProperty('--studio-locked-top',`-${scrollY}px`);
   root.classList.add('studio-drawer-locked');
   locked=true;
  }else{
   root.classList.remove('studio-drawer-locked');
   root.style.removeProperty('--studio-locked-top');
   locked=false;
   window.scrollTo({top:scrollY,left:0,behavior:'instant'});
  }
 }
 function synchronize(){
  const isMobileMenu=root.dataset.studioMobileMenu==='open';
  const studio=root.dataset.uiMode==='studio';
  const expanded=studio&&(mobile()?isMobileMenu:root.dataset.studioNav!=='closed');
  button.setAttribute('aria-expanded',String(expanded));
  button.setAttribute('aria-label',expanded?'Close sidebar':'Open sidebar');
  button.setAttribute('title',expanded?'Hide sidebar (Ctrl+B)':'Show sidebar (Ctrl+B)');
  sidebar.inert=!expanded;
  document.body.classList.toggle('studio-mobile-menu-open',mobile()&&isMobileMenu&&studio);
  lockBackground(mobile()&&isMobileMenu&&studio);
 }
 function setOpen(open){
  if(mobile()){
   root.dataset.studioMobileMenu=open?'open':'closed';
  }else{
   root.dataset.studioNav=open?'open':'closed';
   try{localStorage.setItem(key,String(open))}catch{}
  }
  synchronize();
 }
 button.addEventListener('click',()=>setOpen(!(mobile()?root.dataset.studioMobileMenu==='open':root.dataset.studioNav!=='closed')));
 closeButton.addEventListener('click',()=>setOpen(false));
 shade.addEventListener('click',()=>setOpen(false));
 // Release before the selected link's own scroll/navigation handler runs.
 sidebar.addEventListener('click',event=>{if(mobile()&&event.target.closest('.studio-side-link,.studio-side-wordmark'))setOpen(false)},{capture:true});
 // Older touch browsers may ignore overscroll-behavior. Keep the page frozen,
 // while allowing touch movement inside the drawer.
 shade.addEventListener('touchmove',event=>{if(locked&&event.cancelable)event.preventDefault()},{passive:false});
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&mobile()&&root.dataset.studioMobileMenu==='open')setOpen(false);
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='b'&&!event.altKey&&root.dataset.uiMode==='studio'){
   const e=document.activeElement;
   if(e&&(/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)||e.isContentEditable))return;
   event.preventDefault();button.click();
  }
 });
 window.addEventListener('resize',()=>{if(!mobile())root.dataset.studioMobileMenu='closed';synchronize()});
 document.addEventListener('8apdf:ui-mode-changed',()=>{root.dataset.studioMobileMenu='closed';synchronize()});
 window.addEventListener('pagehide',()=>{if(locked){root.dataset.studioMobileMenu='closed';synchronize()}});
 synchronize();
})();
