/* ---------- Nav & Topbar ---------- */
const NAV_ITEMS = [
  {id:'dashboard', label:'Executive Center', icon:'dashboard', section:'main'},
  {id:'meetings', label:'BD Updates Meeting', icon:'meeting', section:'main'},
  {id:'pipeline', label:'Proposal Pipeline', icon:'pipeline', section:'main'},
  {id:'prep', label:'Proposals to Prepare & Submit', icon:'prep', section:'main'},
  {id:'team', label:'BD Calibers', icon:'team', section:'main'},
  {id:'library', label:'Proposal Library', icon:'library', section:'Trajectory'},
  {id:'historical', label:'Historical Business', icon:'historical', section:'Trajectory'},
  {id:'contacts', label:'Contacts', icon:'contacts', section:'Trajectory'},
  {id:'forecast', label:'Pipeline Forecast', icon:'forecast', section:'Growth'},
  {id:'initiatives', label:'BD Initiatives', icon:'initiatives', section:'Growth'},
  {id:'analytics', label:'Performance & Analytics', icon:'analytics', section:'Insights & Reports'},
  {id:'reports', label:'Reports Center', icon:'reports', section:'Insights & Reports'},
  {id:'settings', label:'Settings', icon:'settings', section:'Administration'},
  {id:'datamgmt', label:'Data Management', icon:'datamgmt', section:'Administration'},
  {id:'audit', label:'Audit Trail', icon:'audit', section:'Administration'},
  {id:'access', label:'Team Access', icon:'team', section:'Administration', ownerOnly:true},
];
const PAGE_META = {
  dashboard:{title:'Business Development Executive Center', sub:'Real-time view of business development performance'},
  pipeline:{title:'Proposal Pipeline', sub:()=>`Every ${CURRENT_YEAR()} proposal and retainer, by status and department`},
  meetings:{title:'BD Updates Meeting', sub:'Top potential proposals, next steps and notes, meeting by meeting'},
  prep:{title:'Proposals to Prepare & Submit', sub:'Not yet submitted, or missing an owner — with who has room to take it'},
  library:{title:'Proposal Library', sub:()=>`The institutional memory of every ${CURRENT_YEAR()} proposal submitted`},
  analytics:{title:'Performance & Analytics', sub:'Hit rate, country, department and seasonality analysis'},
  team:{title:'Business Development Calibers', sub:"Who's working on what, and who has room this week"},
  forecast:{title:'Pipeline Forecast', sub:()=>`Weighted ${CURRENT_YEAR()} revenue outlook by quarter`},
  historical:{title:'Historical Business', sub:()=>`Past years before ${CURRENT_YEAR()}: proposals by year, month and sector`},
  contacts:{title:'Contacts', sub:'Client and industry contacts across every relationship'},
  initiatives:{title:'BD Initiatives', sub:'Sector pushes and campaigns running outside the direct pipeline'},
  settings:{title:'Settings', sub:'Workspace-wide configuration'},
  datamgmt:{title:'Data Management', sub:'Record counts and full workspace export'},
  audit:{title:'Audit Trail', sub:'Full history of changes across the workspace'},
  access:{title:'Team Access', sub:'Who can sign in, and whether they can change things'},
  reports:{title:'Reports Center', sub:'Build, edit, and export Quarterly Business Reviews'},
  reportEditor:{title:'Report Editor', sub:'Edit the data and structure before exporting'},
  snapshotPreview:{title:'Snapshot Preview', sub:'Review before you export'},
  customPreview:{title:'Report Preview', sub:'Review before you export'},
};

function renderNav(){
  const nav = document.getElementById('nav');
  let prevSection = 'main';
  // Team Access is hidden only from signed-in non-owners; without the server it explains how to turn it on.
  nav.innerHTML = NAV_ITEMS.filter(item=>!item.ownerOnly || isOwner() || BDOS_STORE.mode!=='server').map(item=>{
    let count = '';
    if(item.id==='prep') count = prepQueue().length + (state.prepItems||[]).length;
    if(item.id==='team') count = state.team.filter(t=>t.tier==='core').length;
    if(count===0) count = '';
    const sec = item.section || 'main';
    const divider = (sec!=='main' && sec!==prevSection) ? `<div class="nav-divider"></div><div class="nav-label">${esc(sec)}</div>` : '';
    prevSection = sec;
    return `${divider}<div class="nav-item ${state.view===item.id?'active':''}" onclick="setView('${item.id}')">
      <span class="nav-icon">${ICONS[item.icon]}</span>
      <span>${item.label}</span>
      ${count!==''?`<span class="nav-count">${count}</span>`:''}
    </div>`;
  }).join('');
}

function renderTopbar(){
  const meta = PAGE_META[state.view];
  const topbar = document.getElementById('topbar');
  topbar.innerHTML = `
    <button class="menu-btn" onclick="toggleNav()" aria-label="Menu" title="Menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
    <div class="page-head">
      <div class="page-title">${meta.title}</div>
      <div class="page-sub">${typeof meta.sub==='function'?meta.sub():meta.sub}</div>
    </div>
    <div class="search-wrap">
      <span class="search-icon">${ICONS.search}</span>
      <input class="search-input" placeholder="Search proposals, clients, sectors, members, anything…" value="${esc(state.search)}" oninput="onGlobalSearch(this.value)" onkeydown="searchKey(event)" autocomplete="off">
      ${state.search?`<span class="search-clear" onclick="clearSearch()" title="Clear search">×</span>`:''}
      ${searchDropdownHTML()}
    </div>
    <div class="topbar-actions">
      <button class="btn btn-ghost btn-sm refresh-btn theme-btn" onclick="toggleTheme()" title="${currentTheme()==='light'?'Switch to the dark view':'Switch to the light view'}" aria-label="Switch theme">${currentTheme()==='light'?ICONS.moon:ICONS.sun}</button>
      <button class="btn btn-ghost btn-sm refresh-btn link-btn" onclick="copyPageLink()" title="Copy a link to this page" aria-label="Copy a link to this page">${ICONS.link}</button>
      <button class="btn btn-ghost btn-sm refresh-btn" id="refresh-btn" onclick="refreshData()" title="Refresh: get the team's latest changes" aria-label="Refresh">${ICONS.refresh}</button>
      ${yearChipHTML()}
      ${canEdit()&&(state.view==='pipeline'||state.view==='dashboard')?`<button class="btn btn-primary btn-new-prop" onclick="openOppModal()">${ICONS.plus} New Proposal</button><button class="btn btn-primary btn-retainer" onclick="openOppModal(null,null,null,'retainer')" title="Add a retainer client: start, end, value split month by month">${ICONS.plus} Add Retainer</button>`:''}
      ${canEdit()&&state.view==='prep'?`<button class="btn btn-primary" onclick="openPrepItemModal()">${ICONS.plus} Add Proposal in Preparation</button>`:''}
      ${canEdit()&&state.view==='library'?`<button class="btn btn-primary" onclick="openProposalModal()">${ICONS.plus} Log Proposal</button>`:''}
      ${canEdit()&&state.view==='team'?`<button class="btn btn-primary" onclick="openTeamModal()">${ICONS.plus} Add Team Member</button>`:''}
      ${canEdit()&&state.view==='contacts'?`<button class="btn btn-primary" onclick="openContactModal()">${ICONS.plus} Add Contact</button>`:''}
      ${canEdit()&&state.view==='initiatives'?`<button class="btn btn-primary" onclick="openInitiativeModal()">${ICONS.plus} New Initiative</button>`:''}
      ${state.currentUser?(()=>{ const role = BDOS_STORE.session ? bdosRoleLabel(BDOS_STORE.session.role) : (canEdit()?'Editor':'Viewer');
        const note = BDOS_STORE.session ? 'Every change you make is recorded under your name in the Audit Trail. Click for your account, password and sign-out.' : (canEdit()?'Every change you make is recorded under this name in the Audit Trail. Click to switch user or role.':'View-only: you can browse, search, filter and export, but not change anything. Click to switch user or role.');
        return `<div class="user-chip" onclick="openWelcomeModal(true)" ${tipAttr('Signed in as '+state.currentUser+' — '+role, [], note)}><span class="avatar" style="width:24px;height:24px;font-size:10px;">${initials(state.currentUser)}</span><span>${esc(state.currentUser)}</span><span class="role-tag">${role==='Viewer'?'👁 ':role==='Owner'?'★ ':'✏️ '}${role}</span></div>`; })():''}
    </div>
  `;
}

function searchTokens(q){ return String(q||'').toLowerCase().split(/\s+/).filter(Boolean); }
function hasSearch(){ return !!(state.search && state.search.trim()); }
function qTokens(){ return searchTokens(state.search); }
function hayOf(obj, extra){
  let s = '';
  for(const k in obj){
    if(k==='id' || k==='opportunityId') continue;
    const v = obj[k];
    if(typeof v==='string' || typeof v==='number') s += ' '+v;
    else if(Array.isArray(v)) s += ' '+v.filter(x=>typeof x==='string'||typeof x==='number').join(' ');
  }
  return (s+' '+(extra||'')).toLowerCase();
}
function matchQ(hay, tokens){ return tokens.every(t=>hay.includes(t)); }
function oppHay(o){
  const words = o.stage==='Won' ? 'won commissioned' : o.stage==='Lost' ? 'lost' : 'submitted pending open';
  return hayOf(o, `${words} ${oppYear(o)||''} ${fmtOppValue(o)} ${nearestProbLevel(o.probability||STAGE_PROB[o.stage]||0)} potential ${o.serviceLine==='Cross-Practice'?'cross practice':''}`);
}
function propHay(p){
  const o = state.opportunities.find(x=>x.id===p.opportunityId), f = proposalFees(p);
  const words = p.outcome==='Won' ? 'won commissioned' : p.outcome==='Lost' ? 'lost' : 'submitted pending';
  return hayOf(p, `${words} ${propYear(p)||''} ${fmtFee(f)} ${f.value||''} ${o?(o.owner||'')+' '+(o.country||'')+' '+(o.notes||''):''}`);
}
function teamHay(t){ return hayOf(t, t.tier==='core' ? 'core team' : 'supporting team'); }
function searchMatches(hay){ return !hasSearch() || matchQ(hay, qTokens()); }

// ---------- search results under the bar, from any page ----------
function globalSearchResults(q){
  const tk = searchTokens(q); if(!tk.length) return [];
  const acts = []; const act = fn => { acts.push(fn); return acts.length-1; };
  const groups = [];
  const lim = 5;
  const opps = state.opportunities.filter(o=>matchQ(oppHay(o),tk)).sort((a,b)=>(b.createdDate||'').localeCompare(a.createdDate||''));
  if(opps.length) groups.push({title:'Proposals', total:opps.length, moreLabel:'See all in the Proposal Library', more:act(()=>searchJump('library')),
    items:opps.slice(0,lim).map(o=>({ic:o.stage==='Won'?'✅':o.stage==='Lost'?'✖️':'📄', name:o.name, sub:[o.client||'—', o.sector||'—', stageLabel(o.stage), oppYear(o), fmtOppValue(o), o.owner].filter(Boolean).join(' · '), go:act(()=>openOppDrawer(o.id))}))});
  const loose = state.proposals.filter(p=>!state.opportunities.some(o=>o.id===p.opportunityId) && matchQ(propHay(p),tk));
  if(loose.length) groups.push({title:'Library-only proposals', total:loose.length, moreLabel:'See all in the Proposal Library', more:act(()=>searchJump('library')),
    items:loose.slice(0,lim).map(p=>({ic:'📚', name:p.title, sub:[p.client||'—', p.sector||'—', p.outcome, propYear(p), fmtFee(proposalFees(p)), p.team].filter(Boolean).join(' · '), go:act(()=>openProposalDrawer(p.id))}))});
  const people = state.team.filter(t=>matchQ(teamHay(t),tk));
  if(people.length) groups.push({title:'Team members', total:people.length, moreLabel:'Open BD Calibers', more:act(()=>searchJump('team')),
    items:people.slice(0,lim).map(t=>({ic:'🧑‍💼', name:t.name, sub:[t.role||'BD Team', t.tier==='core'?'Core team':'Supporting team', teamLoad(t.name)+' active'].join(' · '), go:act(()=>searchJump('team'))}))});
  const contacts = state.contacts.filter(c=>matchQ(hayOf(c),tk));
  if(contacts.length) groups.push({title:'Contacts', total:contacts.length, moreLabel:'Open Contacts', more:act(()=>searchJump('contacts')),
    items:contacts.slice(0,lim).map(c=>({ic:'👤', name:c.name, sub:[c.title, c.company, c.industry, c.email].filter(Boolean).join(' · '), go:act(()=>searchJump('contacts'))}))});
  const inits = state.initiatives.filter(i=>matchQ(hayOf(i),tk));
  if(inits.length) groups.push({title:'BD Initiatives', total:inits.length, moreLabel:'Open BD Initiatives', more:act(()=>searchJump('initiatives')),
    items:inits.slice(0,lim).map(i=>({ic:'📣', name:i.name, sub:[i.status, i.owner, i.supporting&&('with '+i.supporting), i.dueDate&&('due '+fmtDate(i.dueDate))].filter(Boolean).join(' · '), go:act(()=>searchJump('initiatives'))}))});
  const preps = (state.prepItems||[]).filter(p=>matchQ(hayOf(p),tk));
  if(preps.length) groups.push({title:'In preparation', total:preps.length, moreLabel:'Open Proposals to Prepare', more:act(()=>searchJump('prep')),
    items:preps.slice(0,lim).map(p=>({ic:'✏️', name:p.name, sub:[p.client, p.sector, p.owner, p.dueDate&&('due '+fmtDate(p.dueDate))].filter(Boolean).join(' · '), go:act(()=>searchJump('prep'))}))});
  const reps = (state.reports||[]).filter(r=>matchQ(hayOf(r),tk) || matchQ((r.title+' '+r.type+' '+r.year).toLowerCase(),tk));
  if(reps.length) groups.push({title:'Reports', total:reps.length, moreLabel:'Open Reports Center', more:act(()=>searchJump('reports')),
    items:reps.slice(0,lim).map(r=>({ic:'📊', name:r.title, sub:[r.type, r.year, 'created '+fmtDate(r.createdDate)].join(' · '), go:act(()=>openReportEditor(r.id))}))});
  window._sdActions = acts;
  return groups;
}
function searchJump(view){ state.view = view; state.searchOpen = false; state.yearMenuOpen = false; render(); }
function searchGo(i){ const fn = (window._sdActions||[])[i]; state.searchOpen = false; renderTopbar(); if(fn) fn(); }
function searchKey(e){
  if(e.key==='Escape'){ if(state.searchOpen!==false){ state.searchOpen=false; const pos=e.target.selectionStart; renderTopbar(); const el=document.querySelector('.search-input'); if(el){ el.focus(); el.setSelectionRange(pos,pos); } } return; }
  if(e.key==='Enter'){ const g = globalSearchResults(state.search||''); if(g.length) searchGo(g[0].items[0].go); }
}
function clearSearch(){ state.search=''; state.searchOpen=false; render(); const el=document.querySelector('.search-input'); if(el) el.focus(); }
function searchDropdownHTML(){
  const q = state.search||''; if(!q.trim() || state.searchOpen===false) return '';
  const groups = globalSearchResults(q);
  const body = groups.length ? groups.map(g=>`<div class="sd-group"><div class="sd-title"><span>${g.title}</span><span>${g.total}</span></div>
      ${g.items.map(it=>`<div class="sd-item" onclick="searchGo(${it.go})"><span class="sd-ic">${it.ic}</span><span class="sd-main"><div class="sd-name">${esc(it.name||'—')}</div><div class="sd-sub">${esc(it.sub)}</div></span></div>`).join('')}
      ${g.total>g.items.length?`<div class="sd-more" onclick="searchGo(${g.more})">${g.moreLabel} — all ${g.total} →</div>`:''}</div>`).join('')
    : `<div class="sd-empty">No matches for “${esc(q)}”.<br>Try a proposal name, client, sector, team member, country, stage or an amount.</div>`;
  return `<div class="search-drop" onclick="event.stopPropagation()">${body}</div>`;
}
function onGlobalSearch(v){
  state.search = v; state.searchOpen = true;
  const el0 = document.querySelector('.search-input');
  const pos = el0 && el0.selectionStart!=null ? el0.selectionStart : v.length;
  clearTimeout(window._searchTimer);
  window._searchTimer = setTimeout(()=>{
    render();
    const el = document.querySelector('.search-input');
    if(el){ el.focus(); el.setSelectionRange(pos,pos); }
  }, 90);
}
function onGlobalSearchOld(v){
  state.search = v;
  render();
  const el = document.querySelector('.search-input');
  if(el){
    el.focus();
    const pos = v.length;
    el.setSelectionRange(pos, pos);
  }
}

function setView(v){ document.body.classList.remove('nav-open'); if(v!==state.view){ state.historicalCompare = false; state.meetingId = null; } state.view = v; state.search=''; state.searchOpen=false; state.yearMenuOpen=false; render(); }
function toggleYearMenu(e){ if(e) e.stopPropagation(); state.yearMenuOpen = !state.yearMenuOpen; renderTopbar(); }
function selectYear(y){ state.yearMenuOpen = false; if(Number(y)===CURRENT_YEAR()){ renderTopbar(); return; } switchActiveYear(y); }
function yearChipHTML(){
  const ys = availableYears().slice().sort((a,b)=>b-a), cur = CURRENT_YEAR(), latest = Math.max(...ys), next = latest+1;
  const count = y => state.opportunities.filter(o=>oppYear(o)===y).length;
  const items = ys.map(y=>{ const n = count(y), tg = state.yearTargets && state.yearTargets[y] && state.yearTargets[y].total;
    return `<div class="ym-item ${y===cur?'active':''}" onclick="selectYear(${y})"><span>${y===cur?'✓ ':''}${y}</span><span class="ym-meta">${n?`${n} proposals`:(tg?'target set · no proposals yet':'empty')}</span></div>`; }).join('');
  const startItem = canEdit() ? `<div class="ym-sep"></div><div class="ym-item ym-new" onclick="openStartYearModal()"><span>＋ Start ${next}</span><span class="ym-meta">new year</span></div>` : '';
  const tip = state.yearMenuOpen ? '' : tipAttr('Showing '+cur, [], 'Every year-based tab shows this year. Click to switch year'+(canEdit()?' or start a new one.':'.'));
  return `<div class="year-wrap"><div class="year-chip ${cur<latest?'past':''}" onclick="toggleYearMenu(event)" ${tip}><span>📅</span><span>${cur}</span><span style="opacity:0.6;font-size:10px;">▾</span>${cur<latest?'<span class="role-tag">past year</span>':''}</div>${state.yearMenuOpen?`<div class="year-menu" onclick="event.stopPropagation()"><div class="ym-title">Show year</div>${items}${startItem}</div>`:''}</div>`;
}

function render(){
  if(window.hideChartTip) hideChartTip();
  renderNav();
  renderTopbar();
  const root = document.getElementById('view-root');
  if(state.view==='dashboard') root.innerHTML = renderDashboard();
  else if(state.view==='pipeline') root.innerHTML = renderPipeline();
  else if(state.view==='prep') root.innerHTML = renderPrep();
  else if(state.view==='meetings') root.innerHTML = renderMeetings();
  else if(state.view==='library') root.innerHTML = renderLibrary();
  else if(state.view==='analytics') root.innerHTML = renderAnalytics();
  else if(state.view==='team') root.innerHTML = renderTeam();
  else if(state.view==='forecast') root.innerHTML = renderForecast();
  else if(state.view==='historical') root.innerHTML = renderHistorical();
  else if(state.view==='contacts') root.innerHTML = renderContacts();
  else if(state.view==='initiatives') root.innerHTML = renderInitiatives();
  else if(state.view==='settings') root.innerHTML = renderSettings();
  else if(state.view==='datamgmt') root.innerHTML = renderDataManagement();
  else if(state.view==='audit') root.innerHTML = renderAuditTrail();
  else if(state.view==='access') root.innerHTML = renderAccess();
  else if(state.view==='reports') root.innerHTML = renderReports();
  else if(state.view==='reportEditor') root.innerHTML = renderReportEditor();
  else if(state.view==='snapshotPreview') root.innerHTML = renderSnapshotPreview();
  else if(state.view==='customPreview') root.innerHTML = renderCustomPreview();
  applyViewerLock();
  syncRoute();
  // post-render chart mounting
  requestAnimationFrame(()=>{
    if(state.view==='analytics') mountAnalyticsCharts();
    if(state.view==='forecast') mountForecastChart();
  });
}

/* ---------- Refresh (top bar) ---------- */
// Fetches everyone's latest changes now instead of waiting for the next automatic check.
let _refreshing = false;
async function refreshData(){
  if(_refreshing) return;
  _refreshing = true;
  const btn = document.getElementById('refresh-btn'); if(btn) btn.classList.add('spinning');
  try{
    if(BDOS_STORE.mode==='server'){
      const pending = Object.values(BDOS_STORE.queues);
      if(pending.length) await Promise.allSettled(pending);       // finish saving this person's changes first
      const changed = await BDOS_STORE.pull();
      _bdosRemotePending = false;
      _undoSnap = undoTake();
      if(state.view==='access') state.accessUsers = null;
      render();
      showToast(changed.length ? `Updated with the team's latest changes (${changed.map(k=>UNDO_AREA[k.slice(5)]||k.slice(5)).join(', ')})` : 'Everything is up to date');
    } else {
      await loadAll();
      _undoSnap = undoTake();
      render();
      showToast('Reloaded');
    }
  }catch(e){
    console.error('refresh failed', e);
    showToast('Could not refresh — check your connection and try again');
  }finally{
    _refreshing = false;
    const b = document.getElementById('refresh-btn'); if(b) b.classList.remove('spinning');
  }
}

/* ---------- phone menu ---------- */
function toggleNav(force){
  const open = force===undefined ? !document.body.classList.contains('nav-open') : !!force;
  document.body.classList.toggle('nav-open', open);
}

/* ---------- light / dark view (per person) ---------- */
function currentTheme(){ return document.documentElement.getAttribute('data-theme')==='light' ? 'light' : 'dark'; }
function applyTheme(t){
  document.documentElement.setAttribute('data-theme', t==='light' ? 'light' : 'dark');
  const meta = document.querySelector('meta[name="theme-color"]'); if(meta) meta.setAttribute('content', t==='light' ? '#F4F5FA' : '#0A0D18');
}
function toggleTheme(){
  const next = currentTheme()==='light' ? 'dark' : 'light';
  setUiPref('theme', next); applyTheme(next); render();
  if(state.copilot && state.copilot.open) renderCopilot();
}
