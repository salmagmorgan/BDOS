/* ===================== HOVER DETAILS ===================== */
(function(){
  const tip = document.createElement('div'); tip.id = 'chart-tip'; document.body.appendChild(tip);
  let cur = null;
  const place = (x,y)=>{ const pad=14, r=tip.getBoundingClientRect(); let left=x+pad, top=y+pad;
    if(left+r.width > innerWidth-8) left = x-r.width-pad; if(top+r.height > innerHeight-8) top = y-r.height-pad;
    tip.style.left = Math.max(8,left)+'px'; tip.style.top = Math.max(8,top)+'px'; };
  const show = (el,x,y)=>{ if(cur!==el){ cur=el; tip.innerHTML = el.getAttribute('data-tip'); } tip.style.opacity='1'; place(x,y); };
  const hide = ()=>{ cur=null; tip.style.opacity='0'; };
  window.hideChartTip = hide;
  document.addEventListener('mousemove', e=>{ const el = e.target.closest && e.target.closest('[data-tip]'); if(el) show(el,e.clientX,e.clientY); else if(cur) hide(); });
  document.addEventListener('mouseleave', hide);
  document.addEventListener('touchstart', e=>{ const t=e.touches[0], el=document.elementFromPoint(t.clientX,t.clientY), d=el&&el.closest&&el.closest('[data-tip]'); if(d && !(el.closest('[data-drill], .drill'))) show(d,t.clientX,t.clientY); else hide(); }, {passive:true});
  window.addEventListener('scroll', hide, true);
})();

/* ===================== CUSTOM CURSOR ===================== */
(function(){
  const cursor = document.createElement('div');
  cursor.id = 'custom-cursor';
  document.body.appendChild(cursor);
  const isInteractive = el => !!(el && el.closest('a, button, select, [onclick], .btn, .nav-item, .chip'));
  document.addEventListener('mousemove', e=>{
    cursor.style.left = e.clientX+'px';
    cursor.style.top = e.clientY+'px';
    cursor.classList.add('visible');
    cursor.classList.toggle('hover', isInteractive(e.target));
  });
  document.addEventListener('mousedown', ()=> cursor.classList.add('active'));
  document.addEventListener('mouseup', ()=> cursor.classList.remove('active'));
  document.addEventListener('mouseleave', ()=> cursor.classList.remove('visible'));
})();
