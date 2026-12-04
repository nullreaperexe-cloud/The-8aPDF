/* Add progressive accessibility and collapsible settings without recreating existing controls. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const panel=$('settingsPanel'), sidebar=$('studioSidebar'), modal=$('modal');
 const media=matchMedia('(max-width:810px)');
 const focusable='button:not([disabled]),a[href],input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
 const visible=node=>node.getClientRects().length>0&&!node.closest('[hidden],[inert]');
 let active=null,previous=null;
 function current(){const ws=document.querySelector('.ws-overlay:not([hidden]) .ws-dialog');if(ws)return ws;if(modal?.classList.contains('open'))return modal;if(panel?.classList.contains('open'))return panel;if(media.matches&&document.documentElement.dataset.studioMobileMenu==='open')return sidebar;return null}
 function sync(){
  const next=current();if(next===active)return;
  if(active===sidebar){sidebar.removeAttribute('aria-modal');sidebar.removeAttribute('role')}
  if(!active&&next)previous=document.activeElement;
  active=next;document.body.classList.toggle('ap-dialog-open',Boolean(next));
  if(next){if(next===sidebar){sidebar.setAttribute('role','dialog');sidebar.setAttribute('aria-modal','true')}
   if(!next.contains(document.activeElement))(next.querySelector('#closeSettings,#studioSidebarClose,#modalClose,#wsClose')||next.querySelector(focusable))?.focus({preventScroll:true});
  }else{if(previous?.isConnected&&visible(previous))previous.focus({preventScroll:true});previous=null}
 }
 document.addEventListener('keydown',event=>{if(event.key!=='Tab'||!active||document.getElementById('nameModal')?.classList.contains('show'))return;const list=[...active.querySelectorAll(focusable)].filter(visible);if(!list.length)return;const first=list[0],last=list.at(-1);if(event.shiftKey&&(document.activeElement===first||!active.contains(document.activeElement))){event.preventDefault();last.focus()}else if(!event.shiftKey&&(document.activeElement===last||!active.contains(document.activeElement))){event.preventDefault();first.focus()}});
 document.addEventListener('focusin',event=>{if(active&&!active.contains(event.target)&&!$('nameModal')?.classList.contains('show')){const target=[...active.querySelectorAll(focusable)].find(visible);target?.focus({preventScroll:true})}});
 const observer=new MutationObserver(sync);
 for(const el of [panel,modal,document.documentElement])if(el)observer.observe(el,{attributes:true,attributeFilter:['class','data-studio-mobile-menu']});
 const wsObserver=new MutationObserver(sync);wsObserver.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
 media.addEventListener('change',sync);
 if(panel){for(const group of panel.querySelectorAll('.setting-body > .setting-group')){
  const title=group.querySelector('.setting-label')?.textContent?.trim();if(!title)continue;
  const button=document.createElement('button');button.type='button';button.className='ap-collapse';button.setAttribute('aria-expanded','true');button.textContent=title+' ▾';group.prepend(button);
  const set=open=>{group.classList.toggle('ap-collapsed',!open);button.setAttribute('aria-expanded',String(open));button.textContent=title+(open?' ▾':' ▸')};
  if(group.matches('#liquidGlassGroup,#glowSettingsGroup,.custom-palette,#advancedPersonalization'))set(false);
  button.addEventListener('click',()=>set(group.classList.contains('ap-collapsed')));
 }}
 sync();
})();