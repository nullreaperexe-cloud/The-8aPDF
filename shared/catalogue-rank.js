// Scan all published metadata on the server, then send only relevant evidence to AI.
const aliases={maths:'mathematics',math:'mathematics',sst:'social science',sci:'science',eng:'english',pbi:'punjabi',pdfs:'pdf',notes:'note',worksheets:'worksheet',announcements:'announcement',tests:'test',exams:'exam',notebooks:'notebook',assignments:'assignment',holidays:'holiday'};
const stop=new Set('a an the of in on at for to and or is are was were be my me i you your our we it this that these those can could would please give show send find get search pdf library 8apdf download want need bhai bhaii oye hai hain ka ki ke ko se aur mujhe mera hamara hamare mai mein kya bata bta dikha dikhao dhund dhundo de dedo chahiye wala wali wale'.split(' '));
const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\b(?:ch|chap)\.?\s*(\d+)/g,'chapter $1').replace(/\b(?:maths?|sst|sci|eng|pbi|pdfs|notes|worksheets|announcements|tests|exams|notebooks|assignments|holidays)\b/g,w=>aliases[w]||w);
const words=s=>norm(s).match(/[\p{L}\p{N}]+/gu)||[];
const terms=s=>[...new Set(words(s).filter(w=>!stop.has(w)))];
const phrase=(s,w)=>(' '+words(s).join(' ')+' ').includes(' '+w+' ');
const subjectNames=['social science','mathematics','science','english','hindi','punjabi','computer','french','geography','history','civics'];
function dateOf(s){const v=Date.parse(s.eventDate||s.messageDate||s.date||'');return Number.isFinite(v)?v:0}
export function rankCatalogue(question,history,sources,today){
 const q=norm(question),follow=/^(?:aur|also|and|same|uska|uski|wo|woh|that|those|inme|inmein|more|next|what about|chapter|term)\b/.test(q);
 const prior=follow?(history||[]).filter(h=>h.role==='user').slice(-1)[0]?.content||'':'';
 const sub=subjectNames.find(x=>phrase(q,x))||subjectNames.find(x=>phrase(prior,x))||'';
 const chapter=(q.match(/\bchapter\s*(\d+)\b/)||[])[1]||(!/\bchapter\b/.test(q)?(norm(prior).match(/\bchapter\s*(\d+)\b/)||[])[1]:'');
 const term=(q.match(/\bterm\s*(\d+)\b/)||[])[1]||'';
 const timeQuery=/\b(?:latest|recent|next|upcoming|tomorrow|today|kal|aaj|kab|when|new)\b/.test(q);
 const announcement=/\b(?:announcement|circular|notice|teacher|test|exam|holiday|submission|timetable|schedule)\b/.test(q)&&!/\b(?:pdf|worksheet|note)\b/.test(q);
 const pdf=/\b(?:pdf|worksheet|note|download)\b/.test(q)&&!/\b(?:announcement|circular|notice)\b/.test(q);
 const ts=terms(q).filter(w=>!['latest','recent','next','upcoming','tomorrow','today','kal','aaj','kab','when','new','chapter','term'].includes(w)&&!(/^\d+$/.test(w)&&chapter));
 const chapterRx=chapter?new RegExp('\\bchapter\\s*[.:–-]?\\s*'+chapter+'\\b','i'):null;
 const now=Date.parse(today+'T00:00:00Z')||Date.now();
 const ranked=sources.map(s=>{
  const title=norm(s.title),subject=norm(s.subject),body=norm([s.title,s.subject,s.chapter,s.term,s.category,s.description,s.message].join(' ')),date=dateOf(s);
  const explicitChapter=String(s.chapter||'').match(/\d+/)?.[0];
  const chMatch=chapter&&(explicitChapter===chapter||chapterRx.test(body));
  const subMatch=!sub||subject===sub||(['geography','history','civics'].includes(sub)&&subject==='social science')||(!subject||['general','circular'].includes(subject))&&phrase(title,sub);
  let score=0,matched=0;
  for(const w of ts){if(phrase(title,w)){score+=8;matched++}else if(phrase(subject,w)){score+=5;matched++}else if(phrase(body,w)){score+=2;matched++}}
  if(chMatch)score+=35;
  if(sub&&subMatch)score+=18;
  if(term&&new RegExp('\\bterm\\s*'+term+'\\b','i').test('term '+s.term+' '+body))score+=12;
  if(announcement)score+=s.type==='announcement'?12:-12;
  if(pdf)score+=s.type==='pdf'?10:-10;
  if(timeQuery&&date)score+=Math.max(0,12-Math.abs(now-date)/86400000/3);
  if(!subMatch&&subject&&subject!=='general'&&subject!=='circular')score-=28;
  if(chapter&&!chMatch)score-=40;
  if(ts.length&&!matched&&!chMatch&&!(sub&&subMatch))score-=25;
  return {s,score,date,chMatch,subMatch,matched};
 }).sort((a,b)=>b.score-a.score||b.date-a.date);
 return ranked.filter(x=>x.score>0&&(!chapter||x.chMatch)&&(!sub||x.subMatch||!x.s.subject||['general','circular'].includes(norm(x.s.subject)))&&(!pdf||x.s.type==='pdf')&&(!announcement||x.s.type==='announcement')&&(!ts.length||x.matched||x.chMatch)).slice(0,14).map(x=>x.s);
}
export function compactSources(sources,budget=12000){
 const out=[];let used=2;
 for(const s of sources){const compact={...s,description:String(s.description||'').slice(0,420),message:String(s.message||'').slice(0,850)};
 const cost=JSON.stringify(compact).length+1;if(used+cost>budget)continue;out.push(compact);used+=cost;}
 return out;
}
