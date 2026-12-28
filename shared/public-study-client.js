/* Static-first public catalogue, shared CDN refresh, and existing offline UI fallback. */
const TTL=600_000,FAILURE_COOLDOWN=60_000;
const states=new Map();
async function readIndex(path){
 const response=await fetch(path,{credentials:'omit',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('Public catalogue HTTP '+response.status);
 const result=await response.json();
 if(!Array.isArray(result?.items)||!Number.isFinite(Date.parse(result.generatedAt)))throw Error('Invalid public catalogue');
 return result;
}
export async function fetchPublicStudyIndex(kind){
 if(!['materials','announcements'].includes(kind))throw Error('Unknown catalogue');
 let state=states.get(kind);if(!state){state={};states.set(kind,state)}
 if(state.value&&Date.now()<state.expires)return state.value;
 if(state.pending)return state.pending;
 if(Date.now()<(state.retryAt||0))throw Error('Public catalogue retry cooldown');
 state.pending=(async()=>{
  if(!state.staticChecked){
   state.staticChecked=true;
   try{
    const snapshot=await readIndex('/data/public-'+kind+'-index.json');
    state.snapshot=snapshot;
    if(Date.now()-Date.parse(snapshot.generatedAt)<TTL){
     state.value=snapshot.items;state.expires=Date.parse(snapshot.generatedAt)+TTL;return state.value;
    }
   }catch{}
  }
  try{
   const current=await readIndex('/api/'+kind+'?view=public-index');
   state.value=current.items;state.expires=Date.now()+TTL;state.retryAt=0;return state.value;
  }catch(error){
   state.retryAt=Date.now()+FAILURE_COOLDOWN;
   if(state.snapshot&&Date.now()-Date.parse(state.snapshot.generatedAt)<24*60*60*1000){
    state.value=Object.assign([...state.snapshot.items],{stale:true});state.expires=state.retryAt;return state.value;
   }
   throw error
  }
 })().finally(()=>{state.pending=null});
 return state.pending;
}
