/* Public visit counter. No IP, fingerprint, or device identifier; names are opt-in. */
import {SUPABASE_PROJECT_URL,SUPABASE_PUBLISHABLE_KEY} from '../supabase-materials.js';
const key='8apdf_visit_session_v1',consentKey='8apdf_visit_name_consent_v1';
let id,done=false,busy=false;
function get(store,k){try{return window[store].getItem(k)||''}catch{return ''}}
function put(store,k,v){try{window[store].setItem(k,v)}catch{}}
function name(){return (get('localStorage','eightapdf_user_name_v2')||get('localStorage','eightapdf_user_name')||get('sessionStorage','eightapdf_user_name_v2')).replace(/[\u0000-\u001f\u007f<>]/g,'').trim().slice(0,40)}
function consent(){return get('localStorage',consentKey)}
try{id=get('sessionStorage',key)||crypto.randomUUID();put('sessionStorage',key,id);done=get('sessionStorage',key+'_done')===id}catch{}
async function record(){if(!id||done||busy||!navigator.onLine)return;busy=true;try{const r=await fetch(SUPABASE_PROJECT_URL+'/rest/v1/website_visits',{method:'POST',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({visit_id:id,display_name:consent()==='yes'?name()||null:null}),keepalive:true});if(r.ok||r.status===409){done=true;put('sessionStorage',key+'_done',id)}}catch{}finally{busy=false}}
function init(){
 if(location.pathname.startsWith('/admin'))return;
 const panel=document.querySelector('#limitedSettings');
 if(panel&&!document.getElementById('visit-privacy-settings')){
  const section=document.createElement('section');
  section.id='visit-privacy-settings';section.className='ap-appearance';
  section.innerHTML='<div><strong>Share display name in visit history</strong><small>8aPDF counts visits anonymously by default. Enable this to share your saved name with the site administrator on future visits.</small></div><select aria-label="Share display name in visit history"><option value="no">Anonymous</option><option value="yes">Share name</option></select>';
  const choice=section.querySelector('select');choice.value=consent()==='yes'?'yes':'no';
  choice.addEventListener('change',()=>put('localStorage',consentKey,choice.value));
  panel.append(section);
 }
 record();addEventListener('online',record);addEventListener('pagehide',record);setTimeout(record,20000);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
