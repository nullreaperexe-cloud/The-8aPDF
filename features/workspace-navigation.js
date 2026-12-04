(()=>{'use strict';
const byId=id=>document.getElementById(id);
const chatLayer=byId('pdfAiLayer'),chatInput=byId('pdfAiInput'),chatFeed=byId('pdfAiFeed'),nav=byId('pdfAiNav');
const localKey='8apdf_ai_pdf_recent_queries_v1';
function readRecent(){try{const data=JSON.parse(localStorage.getItem(localKey)||'[]');return Array.isArray(data)?data.filter(x=>typeof x==='string').slice(0,7):[]}catch{return []}}
function saveRecent(value){try{const text=String(value||'').trim().slice(0,120);if(!text)return;const list=[text,...readRecent().filter(x=>x.toLowerCase()!==text.toLowerCase())].slice(0,7);localStorage.setItem(localKey,JSON.stringify(list));renderRecent()}catch{}}
function submitPrompt(prompt){chatInput.value=prompt;chatLayer.classList.remove('ai-nav-expanded');byId('pdfAiNavToggle').setAttribute('aria-expanded','false');byId('pdfAiForm').requestSubmit()}
function renderRecent(){const el=byId('pdfAiRecent');if(!el)return;const arr=readRecent();el.replaceChildren();if(!arr.length){const p=document.createElement('p');p.className='ai-nav-placeholder';p.textContent='Your recent searches will appear here.';el.append(p);return}
for(const q of arr){const b=document.createElement('button');b.type='button';b.title=q;b.textContent='⌕  '+q;b.addEventListener('click',()=>submitPrompt(q));el.append(b)}}
renderRecent();
byId('pdfAiForm').addEventListener('submit',()=>saveRecent(chatInput.value),{capture:true});
byId('pdfAiBack').addEventListener('click',()=>byId('pdfAiClose').click());
byId('pdfAiFocusInput').addEventListener('click',()=>{chatLayer.classList.remove('ai-nav-expanded');chatInput.focus()});
byId('pdfAiNewChat').addEventListener('click',()=>{
 chatFeed.querySelectorAll(':scope > .pdf-ai-message').forEach(m=>m.remove());
 const first=byId('pdfAiWelcome');if(first)first.hidden=false;
 chatFeed.scrollTop=0;chatInput.value='';chatLayer.classList.remove('ai-nav-expanded');
 chatInput.focus();
});
byId('pdfAiOpenSettings').addEventListener('click',()=>{chatLayer.classList.remove('ai-nav-expanded');byId('settingsBtn').click()});
byId('pdfAiNavToggle').addEventListener('click',()=>{const open=chatLayer.classList.toggle('ai-nav-expanded');byId('pdfAiNavToggle').setAttribute('aria-expanded',String(open))});
byId('pdfAiClose').addEventListener('click',()=>chatLayer.classList.remove('ai-nav-expanded'));
byId('settingsBack')?.addEventListener('click',()=>byId('closeSettings')?.click());
})();
