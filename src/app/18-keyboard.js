/* ===================== KEYBOARD & GLOBAL ===================== */
document.addEventListener('keydown', (e)=>{
  if(e.key==='Escape' && state.copilot && state.copilot.open && document.activeElement && document.activeElement.id==='cp-input'){ closeCopilot(); return; }
  if(e.key==='Escape' && state.yearMenuOpen){ state.yearMenuOpen=false; renderTopbar(); return; }
  if(e.key==='Escape' && !state.identityRequired){ closeModal(); }
});

document.addEventListener('click', e=>{
  const t = e.target;
  if(state.yearMenuOpen && !(t.closest && t.closest('.year-wrap'))){ state.yearMenuOpen=false; renderTopbar(); }
  if(state.search && state.searchOpen!==false && !(t.closest && t.closest('.search-wrap'))){ state.searchOpen=false; renderTopbar(); }
});
