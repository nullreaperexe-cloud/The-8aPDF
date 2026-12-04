/* Progressive enhancement layer. Existing navigation/data controllers remain authoritative. */
(function(){
  const root=document.documentElement;
  function mark(){
    document.querySelectorAll('.feature,.crimson-live-stat,.experience-hub,.section-heading,.pdf-card,.notice-card,.widget,.footer-grid').forEach((el,i)=>{el.classList.add('animate-on-scroll');el.style.animationDelay=Math.min(i*35,420)+'ms'});
    const items=document.querySelectorAll('.animate-on-scroll');
    if(!('IntersectionObserver' in window)){items.forEach(el=>el.classList.add('animate'));return}
    const io=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('animate');io.unobserve(entry.target)}}),{threshold:.15});
    items.forEach(el=>io.observe(el));
  }
  function initAura(){
    if(document.getElementById('aura-background-component'))return;
    const host=document.createElement('div');host.id='aura-background-component';host.className='aura-background-component';host.setAttribute('aria-hidden','true');
    host.innerHTML='<div class="aura-scene" data-us-project="vTTCp5g4cVl9nwjlT56Z"></div>';document.body.prepend(host);
    const script=document.createElement('script');script.async=true;script.src='https://cdn.jsdelivr.net/npm/unicornstudio.js@1.4.29/dist/unicornStudio.umd.js';
    script.onload=()=>{try{window.UnicornStudio?.init?.()}catch(e){host.dataset.sceneError='true'}};script.onerror=()=>{host.dataset.sceneError='true'};document.head.appendChild(script);
  }
  document.addEventListener('DOMContentLoaded',()=>{initAura();requestAnimationFrame(mark)});
})();
