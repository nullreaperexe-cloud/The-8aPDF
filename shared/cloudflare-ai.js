export function accountId(value=process.env.CLOUDFLARE_ACCOUNT_ID){
 const raw=String(value||'').trim();const dashboard=raw.match(/^https:\/\/dash\.cloudflare\.com\/([a-f0-9]{32})(?:[/?#]|$)/i);
 return /^[a-f0-9]{32}$/i.test(raw)?raw:dashboard?.[1]||'';
}
export function credentialStatus(){return {accountIdValid:!!accountId(),tokenPresent:!!String(process.env.CLOUDFLARE_API_TOKEN||'').trim()}}
function extract(v){
 const result=v?.result??v;
 const t=result?.choices?.[0]?.message?.content??result?.response??result?.output_text??result?.output?.filter(x=>x.type==='message').flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n');
 return typeof t==='string'?t.trim():'';
}
export async function cloudflareGenerate({messages,model,signal,structured=false,effort='medium',maxTokens=3000,fetchImpl=fetch}){
 const id=accountId(),token=String(process.env.CLOUDFLARE_API_TOKEN||'').trim();
 if(!id||!token)throw Object.assign(new Error(!id?'Cloudflare Account ID must be 32 hexadecimal characters.':'Cloudflare API token is missing.'),{status:503,code:!id?'INVALID_ACCOUNT_ID':'MISSING_TOKEN'});
 const base='https://api.cloudflare.com/client/v4/accounts/'+id+'/ai';
 const body={messages,max_tokens:maxTokens,...(structured?{response_format:{type:'json_object'}}:{})};
 const options={method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},signal};
 const urls=[{url:base+'/run/'+model,body},{url:base+'/v1/chat/completions',body:{...body,model,...(model.startsWith('@cf/openai/gpt-oss')?{reasoning_effort:effort}:{})}}];
 let last;
 for(const req of urls){
  const response=await fetchImpl(req.url,{...options,body:JSON.stringify(req.body)});
  const value=await response.json().catch(()=>null);
  const code=String(value?.errors?.[0]?.code||value?.error?.code||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,50);
  if(response.ok&&value?.success!==false){
   const answer=extract(value);if(answer)return answer;
   last=Object.assign(new Error('Cloudflare returned an empty response.'),{status:502,code:'EMPTY_RESPONSE'});continue;
  }
  console.warn('8aPDF Cloudflare upstream',response.status,code);
  last=Object.assign(new Error('Cloudflare upstream request failed.'),{status:response.status===429?429:502,providerStatus:response.status,code});
  if(response.status===401||response.status===403||response.status===429)break;
 }
 throw last||Error('Cloudflare unavailable');
}
export function publicAIError(e){if(e?.code==='INVALID_ACCOUNT_ID')return 'Cloudflare Account ID is invalid. The website administrator must correct it.';if(e?.providerStatus===401||e?.providerStatus===403)return 'Cloudflare API token is invalid or does not have Workers AI permissions.';if(e?.code==='7003')return 'Cloudflare cannot route the AI request. Check the Account ID and Workers AI token in Vercel.';if(e?.status===429)return 'Cloudflare AI quota reached. Try again shortly.';return 'Cloudflare AI is temporarily unavailable. No AI answer was generated.';}
