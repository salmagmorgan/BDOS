/* ===================== PAGE ADDRESSES (Back button, shareable links) ===================== */
// Each page has its own address after the #, for example #/pipeline, #/meetings/<id>,
// #/historical/2025 or #/historical/compare. The browser's Back and Forward buttons move between
// pages, and a copied link opens the same page for anyone who can sign in. #invite= links are left
// alone: the sign-in code handles them.
const ROUTE_EXTRA_VIEWS = ['reports'];
function routableView(v){ return NAV_ITEMS.some(n=>n.id===v) || ROUTE_EXTRA_VIEWS.includes(v); }
function routeFromState(){
  const v = state.view;
  if(!routableView(v)) return null;
  let h = '#/' + v;
  if(v==='meetings' && state.meetingId) h += '/' + encodeURIComponent(state.meetingId);
  if(v==='historical'){
    if(state.historicalCompare) h += '/compare';
    else if(state.historicalYear) h += '/' + state.historicalYear;
  }
  return h;
}
let _routeApplying = false, _routeStarted = false;
function syncRoute(){
  if(location.hash.startsWith('#invite=')) return;
  const h = routeFromState();
  if(!h || h===location.hash) { _routeStarted = true; return; }
  const url = location.pathname + location.search + h;
  // The first page shown, and pages reached with Back/Forward, replace the entry instead of adding one.
  if(_routeApplying || !_routeStarted) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  _routeStarted = true;
}
function parseRoute(hash){
  const m = /^#\/([A-Za-z]+)(?:\/([^/?#]+))?/.exec(hash||'');
  if(!m || !routableView(m[1])) return null;
  let arg = null;
  try{ arg = m[2] ? decodeURIComponent(m[2]) : null; }catch(e){ arg = null; }
  return {view:m[1], arg};
}
/** Puts the app on the page the address names. Returns false when the address names no page. */
function applyRoute(hash){
  const r = parseRoute(hash);
  if(!r) return false;
  state.view = r.view;
  state.meetingId = null;
  state.historicalCompare = false;
  state.search = ''; state.searchOpen = false; state.yearMenuOpen = false;
  if(r.view==='meetings' && r.arg && meetingById(r.arg)) state.meetingId = r.arg;
  if(r.view==='historical' && r.arg){
    if(r.arg==='compare' && compareYears().length>=2){
      const ys = compareYears();
      const b = state.historicalYear && ys.includes(state.historicalYear) ? state.historicalYear : ys[0];
      const a = ys.find(y=>y<b) || ys[ys.length-1];
      state.cmp = Object.assign({by:'sector', sort:'growth', samePeriod:false, a, b}, state.cmp||{});
      state.historicalCompare = true;
    } else if(/^\d{4}$/.test(r.arg)) state.historicalYear = Number(r.arg);
  }
  return true;
}
window.addEventListener('popstate', ()=>{
  if(!state.opportunities || location.hash.startsWith('#invite=')) return;
  const r = parseRoute(location.hash);
  if(!r) return;
  document.body.classList.remove('nav-open');
  const mr = document.getElementById('modal-root'); if(mr) mr.innerHTML = '';
  state.drillSpec = null;
  _routeApplying = true;
  try{ applyRoute(location.hash); render(); window.scrollTo(0,0); }
  finally{ _routeApplying = false; }
});
/** A link to the page on screen now, for sharing. */
function currentPageLink(){ return location.origin + location.pathname + (routeFromState() || ''); }
async function copyPageLink(){
  const link = currentPageLink();
  try{ await navigator.clipboard.writeText(link); showToast('Link to this page copied'); }
  catch(e){ prompt('Copy this link:', link); }
}
