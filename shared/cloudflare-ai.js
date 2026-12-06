export function accountId(value=process.env.CLOUDFLARE_ACCOUNT_ID){
 const raw=String(value||'').trim();const dashboard=raw.match(/^https:\/\/dash\.cloudflare\.com\/([a-f0-9]{32})(?:[/?#]|$)/i);
 return /^[a-f0-9]{32}$/i.test(raw)?raw:dashboard?.[1]||'';
}
export function credentialStatus(){return {accountIdValid:!!accountId(),tokenPresent:!!String(process.env.CLOUDFLARE_API_TOKEN||'').trim()}}
function extract(v){
 const result=v?.result??v;
 const t=result?.choices?.[0]?.message?.content??result?.response??result?.output_text??result?.output?.filter(x=>x.type==='message').flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n');
 return typeof t==='string'?t.replace(/<think>[\s\S]*?<\/think>/gi,'').trim():t&&typeof t==='object'&&!Array.isArray(t)?JSON.stringify(t):'';
}
export async function cloudflareGenerate({messages,model,signal,structured=false,effort='medium',maxTokens=3000,fetchImpl=fetch}){
 const id=accountId(),token=String(process.env.CLOUDFLARE_API_TOKEN||'').trim();
 if(!id||!token)throw Object.assign(new Error(!id?'Cloudflare Account ID must be 32 hexadecimal characters.':'Cloudflare API token is missing.'),{status:503,code:!id?'INVALID_ACCOUNT_ID':'MISSING_TOKEN'});
 const base='https://api.cloudflare.com/client/v4/accounts/'+id+'/ai';
 const body={messages,max_tokens:maxTokens,...(model.includes('gemma-4')?{chat_template_kwargs:{enable_thinking:false}}:{}),...(structured?{response_format:{type:'json_object'}}:{})};
 const options={method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},signal};
 const urls=[{url:base+'/run/'+model,body},{url:base+'/v1/chat/completions',body:{...body,model,...(model.startsWith('@cf/openai/gpt-oss')?{reasoning_effort:effort}:{})}}];
 let last;
 for(const req of urls){
  const response=await fetchImpl(req.url,{...options,body:JSON.stringify(req.body)});
  const value=await response.json().catch(()=>null);
  const code=String(value?.errors?.[0]?.code||value?.error?.code||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,50);
  if(response.ok&&value?.success!==false){
   const answer=extract(value);if(answer)return answer;
   throw Object.assign(new Error('Cloudflare returned an empty response.'),{status:502,code:'EMPTY_RESPONSE'});
  }
  console.warn('8aPDF Cloudflare upstream',response.status,code);
  last=Object.assign(new Error('Cloudflare upstream request failed.'),{status:response.status===429?429:502,providerStatus:response.status,code});
  if(response.status!==404&&response.status!==405)break;
 }
 throw last||Error('Cloudflare unavailable');
}
export function publicAIError(e){if(['3036','4006'].includes(String(e?.code)))return 'Daily Cloudflare AI allowance exhausted. Resets at 5:30 AM IST. Library search is still available.';if(String(e?.code)==='3040')return 'Cloudflare AI is temporarily busy. Try again shortly.';if(e?.code==='INVALID_ACCOUNT_ID')return 'Cloudflare Account ID is invalid. The website administrator must correct it.';if(e?.providerStatus===401||e?.providerStatus===403)return 'Cloudflare API token is invalid or does not have Workers AI permissions.';if(e?.code==='7003')return 'Cloudflare cannot route the AI request. Check the Account ID and Workers AI token in Vercel.';if(e?.status===429)return 'Cloudflare AI quota reached. Try again shortly.';return 'Cloudflare AI is temporarily unavailable. No AI answer was generated.';}
