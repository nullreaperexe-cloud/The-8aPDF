/* Client-side pages over the existing fetched catalogue. No backend changes. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 function unique(items){const seen=new Set();return items.filter(item=>{if(!item||!item.id||seen.has(item.id))return false;seen.add(item.id);return true})}
 function page(items,end,size){const total=Math.max(1,Math.ceil(items.length/size));const number=Math.min(total,Math.max(1,Math.ceil(end/size)||1));return {number,total,end:number*size,items:items.slice((number-1)*size,number*size)}}
 const ids={pdf:['moreWrap','prevPdf','morePdf','pdfPageStatus','pdfGrid'],ann:['moreAnnouncementsWrap','prevAnnouncements','moreAnnouncements','annPageStatus','announcementGrid']};
 function pager(kind,p,ready,count){const [wrap,prev,next,status]=ids[kind].map($);wrap.hidden=!ready||p.total<=1;prev.disabled=p.number===1;next.disabled=p.number===p.total;status.textContent='Page '+p.number+' of '+p.total+' · '+count+' results'}
 function focusGrid(kind){const grid=$(ids[kind][4]);grid.focus({preventScroll:true});grid.scrollIntoView({block:'start',behavior:'auto'})}
 function skeleton(count){return '<span class="ap-sr-only" role="status">Loading school materials…</span>'+Array.from({length:count},()=>'<div class="ap-skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></div>').join('')}
 // Only call with developer-owned strings, never database content.
 function message(title,description,retry){return '<div class="ap-empty"><strong>'+title+'</strong><p>'+description+'</p>'+(retry?'<button class="solid" type="button" data-ap-retry="'+retry+'">Try again</button>':'')+'</div>'}
 window.__8apdfCatalogueUI={unique,page,pager,focusGrid,skeleton,message};
})();