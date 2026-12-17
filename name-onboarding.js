/* One-time orbital identity prompt for personalization. No server request in this module. */
(()=>{'use strict';
const marker='8apdf_orbital_name_v20261216_reconfirm';
const keys=['eightapdf_user_name_v2','eightapdf_user_name'];
function read(key){for(const kind of ['localStorage','sessionStorage'])try{const value=window[kind].getItem(key);if(value)return value}catch{}return ''}
function savedName(){return (read(keys[0])||read(keys[1])).trim()}
function persist(name){for(const kind of ['localStorage','sessionStorage'])try{for(const key of keys)window[kind].setItem(key,name);window[kind].setItem(marker,'complete');return true}catch{}return false}
function normalize(value){return String(value||'').replace(/[\u0000-\u001f\u007f<>]/g,'').trim().slice(0,40)}
window.initNameOnboarding=({onConfirm=()=>{},onFinish=()=>{}}={})=>{
 const modal=document.getElementById('nameModal'),form=document.getElementById('nameForm'),input=document.getElementById('nameInput');
 if(!modal||!form||!input)return false;
 // Direct title links and custom aliases are public guest views; never mark onboarding complete for them.
 if(window.__8apdfDirectPdfEntry){modal.classList.remove('show');modal.setAttribute('aria-hidden','true');delete document.documentElement.dataset.entryPending;document.body.classList.remove('locked');return false}
 const previous=savedName();
 if(read(marker)==='complete'&&previous)return false;
 window.__8apdfNameControllerReady=true;
 const button=form.querySelector('button[type="submit"]'),feedback=document.getElementById('nameFeedback'),live=document.getElementById('identityLiveName');
 const previousFocus=document.activeElement;
 let submitting=false;const inerted=[];
 for(const el of document.body.children){if(el!==modal&&el.id!=='welcomeScreen'&&!el.inert){el.inert=true;inerted.push(el)}}
 modal.classList.add('show');modal.setAttribute('aria-hidden','false');document.documentElement.dataset.entryPending='name';document.body.classList.add('locked');
 input.value='';
 const update=()=>{const name=normalize(input.value);button.disabled=!name||submitting;input.removeAttribute('aria-invalid');if(live)live.textContent=name||'you';if(feedback)feedback.textContent=name?'Ready when you are.':'Make this space yours.';modal.dataset.named=name?'true':'false'};
 input.inert=false;modal.inert=false;form.inert=false;
 input.disabled=false;input.readOnly=false;
 input.addEventListener('input',update);input.addEventListener('change',update);update();
 function trap(event){if(event.key!=='Tab'||submitting)return;const focusable=[input,...(button.disabled?[]:[button])];const first=focusable[0],last=focusable[focusable.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}}
 modal.addEventListener('keydown',trap);
 // Avoid synchronous layout during boot: the first input remains accessible via click or Tab.
 // Do not auto-focus a hidden modal or open an unsolicited mobile keyboard.
 let released=false;
 const release=()=>{if(released)return;released=true;modal.classList.remove('show');modal.setAttribute('aria-hidden','true');delete document.documentElement.dataset.entryPending;document.body.classList.remove('locked');for(const el of inerted)el.inert=false;modal.removeEventListener('keydown',trap);try{if(previousFocus&&previousFocus!==document.body)previousFocus.focus({preventScroll:true})}catch{}onFinish()};
 form.addEventListener('submit',event=>{
   event.preventDefault();if(submitting)return;const name=normalize(input.value);
   if(!name){input.setAttribute('aria-invalid','true');if(feedback)feedback.textContent='Please enter your name.';input.focus();return}
   submitting=true;button.disabled=true;persist(name);
   try{onConfirm(name)}catch(error){console.error('8aPDF profile refresh:',error)}
   input.blur();button.blur();
   if(typeof window.__8apdfStartOrbitalWelcome==='function'){
     modal.classList.remove('show');modal.setAttribute('aria-hidden','true');document.documentElement.dataset.entryPending='welcome';
     try{window.__8apdfStartOrbitalWelcome(name,release)}catch(error){console.warn('8aPDF welcome:',error);release()}
     setTimeout(release,4500);
   }else{
     const title=document.getElementById('nameWelcomeTitle');if(title)title.textContent='Welcome '+name;modal.dataset.phase='welcome';setTimeout(release,2000)
   }
 });
 return true;
};
})();
