/* ===================== UNDO (Audit Trail) ===================== */
// Every logged change records exactly what it did to the data (added / removed / edited records), so it can be reversed later.
const UNDO_LISTS = ['opportunities','proposals','team','contacts','initiatives','meetings','prepItems','manualInputs','reports'];
const UNDO_MAPS = ['yearTargets','yearActuals'];
const UNDO_SCALARS = ['highPotentialThreshold'];
const UNDO_KEEP = 150, UNDO_MAX_BYTES = 40000;
let _undoSnap = null;
const undoClone = v => v===undefined ? undefined : JSON.parse(JSON.stringify(v));
function undoCanon(v){ if(Array.isArray(v)) return v.map(undoCanon); if(v && typeof v==='object'){ const o = {}; Object.keys(v).sort().forEach(k=>{ o[k] = undoCanon(v[k]); }); return o; } return v; }
const undoEq = (a,b) => { const x = JSON.stringify(a); if(x===JSON.stringify(b)) return true; return JSON.stringify(undoCanon(a))===JSON.stringify(undoCanon(b)); };   // field order never matters
function undoTake(){
  const s = {};
  UNDO_LISTS.forEach(k=>{ s[k] = undoClone(state[k]||[]); });
  UNDO_MAPS.forEach(k=>{ s[k] = undoClone(state[k]||{}); });
  UNDO_SCALARS.forEach(k=>{ s[k] = state[k]; });
  return s;
}
function undoFields(p, c){
  const b = {}, a = {}; const keys = new Set(Object.keys(p||{}).concat(Object.keys(c||{})));
  keys.forEach(k=>{ if(!undoEq(p[k], c[k])){ if(p[k]!==undefined) b[k] = p[k]; else b[k] = null; if(c[k]!==undefined) a[k] = c[k]; else a[k] = null; b['__has_'+k] = p[k]!==undefined; } });
  return {b, a};
}
function undoDiff(prev, cur){
  const out = {l:{}, m:{}, s:{}}; let any = false;
  UNDO_LISTS.forEach(k=>{
    const pa = prev[k]||[], ca = cur[k]||[]; const pm = new Map(pa.map((r,i)=>[r.id,{r,i}])), cm = new Map(ca.map(r=>[r.id,r]));
    const d = {a:[], r:[], m:[]};
    ca.forEach(r=>{ if(!pm.has(r.id)) d.a.push(r.id); });
    pa.forEach((r,i)=>{ if(!cm.has(r.id)) d.r.push({i, rec:r}); });
    pa.forEach(r=>{ const c = cm.get(r.id); if(c && !undoEq(r,c)){ const f = undoFields(r,c); d.m.push({id:r.id, b:f.b, a:f.a}); } });
    if(d.a.length||d.r.length||d.m.length){ out.l[k] = d; any = true; }
  });
  UNDO_MAPS.forEach(k=>{
    const p = prev[k]||{}, c = cur[k]||{}; const d = {a:[], r:[], m:[]};
    Object.keys(c).forEach(y=>{ if(!(y in p)) d.a.push(y); });
    Object.keys(p).forEach(y=>{ if(!(y in c)) d.r.push({k:y, v:p[y]}); });
    Object.keys(p).forEach(y=>{ if((y in c) && !undoEq(p[y],c[y])) d.m.push({k:y, b:p[y], a:c[y]}); });
    if(d.a.length||d.r.length||d.m.length){ out.m[k] = d; any = true; }
  });
  UNDO_SCALARS.forEach(k=>{ if(!undoEq(prev[k],cur[k])){ out.s[k] = {b:prev[k], a:cur[k]}; any = true; } });
  return any ? out : null;
}
function logActivity(type, text){
  if(!canEdit()) return;   // viewers can't change anything, so there is nothing to log (and the server would refuse the write)
  const entry = {id:uid('act'), ts:Date.now(), type, text, user:state.currentUser||''};
  try{
    const cur = undoTake();
    if(_undoSnap){ const d = undoDiff(_undoSnap, cur); if(d){ if(JSON.stringify(d).length<=UNDO_MAX_BYTES) entry.undo = d; else entry.undoTooBig = true; } }
    _undoSnap = cur;
  }catch(e){ console.error('undo snapshot failed', e); }
  if(state._undoOf){ entry.undoOf = state._undoOf; }
  state.activity.unshift(entry);
  for(let i=UNDO_KEEP;i<state.activity.length;i++){ const a = state.activity[i]; if(a.undo){ delete a.undo; a.undoExpired = true; } }
  state.activity = state.activity.slice(0,1000);
  saveKey('bdos:activity', state.activity);
}
const UNDO_KEYMAP = {opportunities:'bdos:opportunities', proposals:'bdos:proposals', team:'bdos:team', contacts:'bdos:contacts', initiatives:'bdos:initiatives', meetings:'bdos:meetings', prepItems:'bdos:prepItems', manualInputs:'bdos:manualInputs', reports:'bdos:reports', yearTargets:'bdos:yearTargets', yearActuals:'bdos:yearActuals', highPotentialThreshold:'bdos:highPotentialThreshold'};
const UNDO_AREA = {opportunities:'Pipeline', proposals:'Proposal Library', team:'Team', contacts:'Contacts', initiatives:'BD Initiatives', meetings:'BD Updates Meeting', prepItems:'In preparation', manualInputs:'Manual inputs', reports:'Reports', yearTargets:'Targets', yearActuals:'Official actuals', highPotentialThreshold:'Settings'};
const UNDO_FIELD = {name:'Name', title:'Title', client:'Client', sector:'Sector', serviceLine:'Department', stage:'Stage', outcome:'Outcome', value:'Fee (EGP)', valueUSD:'Fee ($)', executionFees:'Execution fees', fee:'Fee (EGP)', feeUSD:'Fee ($)', country:'Country', contractStatus:'Contract status', probability:'Potential', owner:'Owner', supporting:'Supporting member', createdDate:'Date', expectedCloseDate:'Expected close', submittedDate:'Submitted', dueDate:'Due date', notes:'Notes', consultingSplitValue:'Consulting share', pulseSplitValue:'Pulse share', phasing:'Fee phasing', status:'Status', task:'Task', tier:'Tier', role:'Role', capacity:'Capacity', company:'Company', email:'Email', phone:'Phone', industry:'Industry', desc:'Description', monthly:'Monthly fee', start:'First month', end:'Last month', total:'Total target', consulting:'Consulting', pulse:'Pulse', quarters:'Quarterly phasing', team:'Team', tags:'Tags', summary:'Summary', winLossReason:'Win/loss reason', link:'Link', pdfName:'Attached PDF', earnedOnly:'Earned months only', kind:'Type', date:'Date', plan:'Plan', steps:'Steps', milestones:'Milestones', notesLog:'Notes', startDate:'Start date'};
const UNDO_MONEY = ['value','valueUSD','executionFees','fee','feeUSD','consultingSplitValue','pulseSplitValue','monthly','total','consulting','pulse'];
function undoVal(k, v){
  if(v===null || v===undefined || v==='') return '—';
  if(k==='phasing') return Array.isArray(v) && v.length ? v.map(p=>`Q${p.q} ${p.year} ${Math.round(p.pct*10)/10}%`).join(' · ') : 'none';
  if(k==='quarters') return 'saved quarterly phasing';
  if(UNDO_MONEY.includes(k) && typeof v==='number') return k==='valueUSD'||k==='feeUSD' ? '$'+Math.round(v).toLocaleString('en-US') : fmtMoney(v);
  if(k==='probability') return v+'%';
  if(Array.isArray(v) && v.some(x=>x && typeof x==='object')) return `${v.length} item${v.length===1?'':'s'}`;
  if(Array.isArray(v)) return v.join(', ') || '—';
  if(typeof v==='object') return 'updated';
  if(typeof v==='boolean') return v?'yes':'no';
  const s = String(v); return s.length>42 ? s.slice(0,42)+'…' : s;
}
function undoRecLabel(coll, rec, id){
  if(!rec) return String(id);
  return rec.name || rec.title || rec.desc || (coll==='manualInputs' ? (rec.kind==='retainer'?'Monthly retainer':'Manual input') : '') || String(id);
}
const undoCur = (coll, id) => (state[coll]||[]).find(r=>r.id===id);
// describe what undoing would do — and where it would overwrite later edits
function undoPlan(entry){
  const u = entry.undo, lines = []; let conflicts = 0;
  Object.keys(u.l||{}).forEach(coll=>{ const d = u.l[coll], area = UNDO_AREA[coll];
    d.a.forEach(id=>{ const r = undoCur(coll,id); lines.push({kind:'remove', html:`<b>${esc(undoRecLabel(coll,r,id))}</b> <span>(${area}) — added by this change, will be removed</span>${r?'':' <span class="u-warn">already gone</span>'}`}); });
    d.r.forEach(x=>{ const exists = undoCur(coll,x.rec.id); lines.push({kind:exists?'skip':'restore', html:`<b>${esc(undoRecLabel(coll,x.rec,x.rec.id))}</b> <span>(${area}) — ${exists?'is already back, nothing to restore':'removed by this change, will be restored'}</span>`}); });
    d.m.forEach(x=>{ const cur = undoCur(coll,x.id); const name = undoRecLabel(coll, cur||{}, x.id);
      Object.keys(x.a).forEach(f=>{ const now = cur ? cur[f] : undefined, changedSince = cur && !undoEq(now===undefined?null:now, x.a[f]); if(changedSince) conflicts++;
        lines.push({kind:'edit', html:`<b>${esc(name)}</b> <span>(${area}) — ${esc(UNDO_FIELD[f]||f)}: ${esc(undoVal(f,x.a[f]))} → back to <b>${esc(undoVal(f,x.b[f]))}</b></span>${!cur?' <span class="u-warn">record no longer exists</span>':changedSince?` <span class="u-warn">⚠ changed again since (now ${esc(undoVal(f,now))}) — this will overwrite it</span>`:''}`}); }); });
  });
  Object.keys(u.m||{}).forEach(coll=>{ const d = u.m[coll], area = UNDO_AREA[coll];
    d.a.forEach(k=>lines.push({kind:'remove', html:`<b>${esc(k)}</b> <span>(${area}) — added by this change, will be removed</span>`}));
    d.r.forEach(x=>lines.push({kind:'restore', html:`<b>${esc(x.k)}</b> <span>(${area}) — removed by this change, will be restored</span>`}));
    d.m.forEach(x=>{ const now = (state[coll]||{})[x.k], changedSince = !undoEq(now, x.a); if(changedSince) conflicts++;
      const keys = new Set(Object.keys(x.b||{}).concat(Object.keys(x.a||{}))); const diffs = [...keys].filter(f=>!undoEq((x.a||{})[f], (x.b||{})[f]));
      diffs.forEach(f=>lines.push({kind:'edit', html:`<b>${esc(x.k)}</b> <span>(${area}) — ${esc(UNDO_FIELD[f]||f)}: ${esc(undoVal(f,(x.a||{})[f]))} → back to <b>${esc(undoVal(f,(x.b||{})[f]))}</b></span>${changedSince?' <span class="u-warn">⚠ changed again since — this will overwrite it</span>':''}`}));
      if(!diffs.length) lines.push({kind:'edit', html:`<b>${esc(x.k)}</b> <span>(${area}) — restored to how it was</span>`}); });
  });
  Object.keys(u.s||{}).forEach(k=>{ const x = u.s[k]; const changedSince = !undoEq(state[k], x.a); if(changedSince) conflicts++;
    lines.push({kind:'edit', html:`<b>${esc(UNDO_AREA[k])}</b> <span>— ${k==='highPotentialThreshold'?'high-potential threshold':esc(k)}: ${esc(fmtMoney(x.a))} → back to <b>${esc(fmtMoney(x.b))}</b></span>${changedSince?' <span class="u-warn">⚠ changed again since — this will overwrite it</span>':''}`}); });
  return {lines, conflicts};
}
function undoApply(entry){
  const u = entry.undo, touched = new Set();
  Object.keys(u.l||{}).forEach(coll=>{ const d = u.l[coll]; let arr = state[coll] || (state[coll]=[]);
    d.a.forEach(id=>{ const i = arr.findIndex(r=>r.id===id); if(i>=0){ arr.splice(i,1); touched.add(coll); } });
    d.m.forEach(x=>{ const r = arr.find(y=>y.id===x.id); if(!r) return;
      Object.keys(x.a).forEach(f=>{ if(x.b['__has_'+f]===false) delete r[f]; else r[f] = undoClone(x.b[f]); }); touched.add(coll); });
    d.r.slice().sort((p,q)=>p.i-q.i).forEach(x=>{ if(!arr.some(r=>r.id===x.rec.id)){ arr.splice(Math.min(x.i, arr.length), 0, undoClone(x.rec)); touched.add(coll); } });
  });
  Object.keys(u.m||{}).forEach(coll=>{ const d = u.m[coll]; const obj = state[coll] || (state[coll]={});
    d.a.forEach(k=>{ delete obj[k]; touched.add(coll); }); d.r.forEach(x=>{ obj[x.k] = undoClone(x.v); touched.add(coll); }); d.m.forEach(x=>{ obj[x.k] = undoClone(x.b); touched.add(coll); }); });
  Object.keys(u.s||{}).forEach(k=>{ state[k] = undoClone(u.s[k].b); touched.add(k); });
  touched.forEach(k=>saveKey(UNDO_KEYMAP[k], state[k]));
  {   // if the year being viewed no longer exists (e.g. undoing "Start 2027"), step back to the latest year that does
    const real = new Set((state.opportunities||[]).map(o=>oppYear(o)).filter(Boolean).concat(Object.keys(state.yearTargets||{}).map(Number), Object.keys(state.yearActuals||{}).map(Number)));
    if(real.size && !real.has(state.activeYear)){ state.activeYear = Math.max(...real); saveKey('bdos:activeYear', state.activeYear); }
  }
}
// a one-line "what changed" for the Audit Trail row, taken from the recorded change
function undoSummary(e){
  if(!e.undo) return '';
  const u = e.undo, parts = [];
  const one = (name, area, f, from, to) => `${name}: ${UNDO_FIELD[f]||f} ${undoVal(f,from)} → ${undoVal(f,to)}`;
  Object.keys(u.l||{}).forEach(coll=>{ const d = u.l[coll];
    if(d.a.length) parts.push(`${d.a.length===1?'Added':'Added '+d.a.length}${d.a.length===1?' '+undoRecLabel(coll,undoCur(coll,d.a[0]),d.a[0]):' in '+UNDO_AREA[coll]}`);
    if(d.r.length) parts.push(`${d.r.length===1?'Removed '+undoRecLabel(coll,d.r[0].rec):'Removed '+d.r.length+' from '+UNDO_AREA[coll]}`);
    d.m.slice(0,2).forEach(x=>{ const cur = undoCur(coll,x.id), f = Object.keys(x.a)[0]; if(f) parts.push(one(undoRecLabel(coll,cur||{},x.id), UNDO_AREA[coll], f, x.b[f], x.a[f])); });
    if(d.m.length>2) parts.push(`+${d.m.length-2} more edited`); });
  Object.keys(u.m||{}).forEach(coll=>{ const d = u.m[coll]; if(d.a.length) parts.push(`Added ${d.a.join(', ')} (${UNDO_AREA[coll]})`); if(d.r.length) parts.push(`Removed ${d.r.map(x=>x.k).join(', ')} (${UNDO_AREA[coll]})`);
    d.m.forEach(x=>{ const keys = new Set(Object.keys(x.b||{}).concat(Object.keys(x.a||{}))); const f = [...keys].find(k=>!undoEq((x.a||{})[k],(x.b||{})[k])); if(f) parts.push(one(x.k, UNDO_AREA[coll], f, (x.b||{})[f], (x.a||{})[f])); }); });
  Object.keys(u.s||{}).forEach(k=>parts.push(`${UNDO_AREA[k]}: ${fmtMoney(u.s[k].b)} → ${fmtMoney(u.s[k].a)}`));
  const s = parts.slice(0,3).join(' · '); return s.length>150 ? s.slice(0,150)+'…' : s;
}
function undoStrip(html){ return String(html).replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim(); }
function openUndoModal(id){
  const e = state.activity.find(a=>a.id===id); if(!e) return;
  if(e.undone){ showToast('That change has already been undone'); return; }
  if(!e.undo){ showToast(e.undoTooBig ? 'That change is too large to undo' : e.undoExpired ? 'That change is too old to undo' : 'Nothing to undo for this entry'); return; }
  const plan = undoPlan(e), redo = e.type==='undo';
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:640px;">
      <div class="modal-head"><div class="modal-title">${redo?'Redo this change?':'Undo this change?'}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div style="font-size:13px;color:var(--text-1);line-height:1.55;margin-bottom:4px;">${e.text}</div>
        <div style="font-size:11.5px;color:var(--text-3);margin-bottom:14px;">${new Date(e.ts).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})}${e.user?` · by ${esc(e.user)}`:''}</div>
        <div class="panel-title-sm" style="text-transform:none;margin-bottom:6px;">${redo?'Redoing it will':'Undoing it will'}:</div>
        <div style="max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:10px;">
          ${plan.lines.map(l=>`<div class="u-line ${l.kind}">${l.html}</div>`).join('')}
        </div>
        ${plan.conflicts?`<div class="section-note" style="margin:12px 0 0 0;border-color:var(--amber);color:var(--amber);">${plan.conflicts} item${plan.conflicts===1?' was':'s were'} changed again after this entry. Undoing will overwrite those later edits.</div>`:''}
        <div class="section-note" style="margin:12px 0 0 0;">The ${redo?'redo':'undo'} is recorded in the Audit Trail under your name — and can itself be reversed.</div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="confirmUndo('${e.id}')">${plan.conflicts?(redo?'Redo anyway':'Undo anyway'):(redo?'Redo change':'Undo change')}</button>
      </div>
    </div>
  </div>`;
}
function confirmUndo(id){
  const e = state.activity.find(a=>a.id===id); if(!e || !e.undo || e.undone) return;
  const redo = e.type==='undo';
  undoApply(e);
  e.undone = {by:state.currentUser||'', ts:Date.now()};
  if(redo && e.undoOf){ const orig = state.activity.find(a=>a.id===e.undoOf); if(orig) delete orig.undone; }
  state._undoOf = e.id;
  logActivity('undo', `${redo?'Redid':'Undid'}: ${esc(undoStrip(e.text))}`);
  state._undoOf = null;
  closeModal(); closeDrawer && closeDrawer(); render();
  showToast(redo ? 'Change redone' : 'Change undone');
}
function undoCell(a){
  if(a.undone) return `<span class="role-tag" style="white-space:nowrap;">${a.type==='undo'?'Undone':'Undone'} · ${esc(a.undone.by||'—')}</span>`;
  if(a.undo){ if(!canEdit()) return ''; return `<button class="btn btn-ghost btn-sm" style="white-space:nowrap;" onclick="openUndoModal('${a.id}')" ${tipAttr(a.type==='undo'?'Redo this change':'Undo this change', [], 'Shows exactly what will be reverted before anything happens.')}>${a.type==='undo'?'↻ Redo':'↶ Undo'}</button>`; }
  if(a.undoTooBig) return `<span style="font-size:10.5px;color:var(--text-3);white-space:nowrap;">too large to undo</span>`;
  if(a.undoExpired) return `<span style="font-size:10.5px;color:var(--text-3);white-space:nowrap;">too old to undo</span>`;
  return '';
}

function pickRole(r){
  state.pendingRole = r;
  document.querySelectorAll('.role-opt').forEach(el=>el.classList.toggle('active', el.dataset.role===r));
}
function openWelcomeModal(switching){
  if(BDOS_STORE.mode==='server') return openAccountModal();
  const names = [...new Set((state.team||[]).map(t=>t.name))];
  const last = state.currentUser || state.lastUser || '';
  state.identityRequired = !switching;
  state.pendingRole = state.role || state.lastRole || 'editor';
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" ${switching?'onclick="if(event.target===this) closeModal()"':''}>
    <div class="modal" style="width:560px;">
      <div class="modal-head"><div class="modal-title">${switching?'Switch user':'Welcome to the TBC Business Development OS'}</div>${switching?`<div class="close-x" onclick="closeModal()">${ICONS.x}</div>`:''}</div>
      <div class="modal-body">
        <div style="font-size:13px;color:var(--text-2);line-height:1.6;margin-bottom:18px;">This workspace is shared with your team. Choose <b style="color:var(--text-1);">Editor</b> if you're one of the people making changes, or <b style="color:var(--text-1);">Viewer</b> if you're following along. Every change an Editor makes is recorded in the <b style="color:var(--text-1);">Audit Trail</b> under their name. This is a lightweight team convention, not a security login — anyone with this file can technically switch modes.</div>
        <div class="field"><label>Your Name</label>
          <input type="text" id="who-name" list="who-list" autocomplete="off" value="${esc(last)}" placeholder="e.g. Zeina Zafer" onkeydown="if(event.key==='Enter') confirmIdentity()">
          <datalist id="who-list">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
        </div>
        <div class="field"><label>Your Role</label>
          <div class="role-row">
            <div class="role-opt ${state.pendingRole==='editor'?'active':''}" data-role="editor" onclick="pickRole('editor')">✏️ Editor — I add &amp; amend proposals and data</div>
            <div class="role-opt ${state.pendingRole==='viewer'?'active':''}" data-role="viewer" onclick="pickRole('viewer')">👁 Viewer — I follow along</div>
          </div>
        </div>
      </div>
      <div class="modal-foot"><button class="btn btn-primary" onclick="confirmIdentity()">${switching?'Switch':'Enter Workspace'}</button></div>
    </div>
  </div>`;
  setTimeout(()=>{ const el=document.getElementById('who-name'); if(el){ el.focus(); el.select(); } }, 60);
}
function confirmIdentity(){
  const el = document.getElementById('who-name');
  let name = ((el&&el.value)||'').replace(/\s+/g,' ').trim();
  if(!name){ showToast('Please enter your name'); if(el) el.focus(); return; }
  const known = (state.team||[]).find(t=>t.name.toLowerCase()===name.toLowerCase());
  if(known) name = known.name;
  const prev = state.currentUser, prevRole = state.role;
  const role = state.pendingRole==='viewer' ? 'viewer' : 'editor';
  state.currentUser = name; state.lastUser = name; state.role = role; state.lastRole = role; state.identityRequired = false;
  saveKey('bdos:lastUser', name); saveKey('bdos:lastRole', role);
  closeModal();
  const roleWord = role==='viewer' ? 'Viewer' : 'Editor';
  logActivity('session', prev && prev!==name ? `Switched user from <b>${esc(prev)}</b> to <b>${esc(name)}</b> (${roleWord})` : (prev && prevRole!==role ? `<b>${esc(name)}</b> switched to <b>${roleWord}</b> mode` : `<b>${esc(name)}</b> entered the workspace as <b>${roleWord}</b>`));
  render();
  showToast(`Welcome, ${name} — ${roleWord} mode`);
}
// ---------- Viewer mode: look, search, filter and export — but change nothing ----------
function canEdit(){ return state.role !== 'viewer'; }
const EDIT_ACTIONS = ['openTargetModal','saveTarget','confirmAdvanceYear','advanceToNextYear','openManualInputModal','saveManualInput','deleteManualInput',
  'openOppModal','saveOpp','deleteOpp','changeOppStage','applyStageChange','openCrossPracticeSplitModal','confirmCrossPracticeSplit',
  'openFeesModal','saveFees','openProposalModal','saveProposal','deleteProposal',
  'assignOwner','openPrepItemModal','savePrepItem','deletePrepItem','openSubmitAttachModal','confirmSubmitWithAttachments','attachFilesToProposal','saveAttachments','markSubmitted',
  'openTeamModal','saveTeam','deleteTeam','openContactModal','saveContact','deleteContact','openInitiativeModal','saveInitiative','deleteInitiative','addInitiativeNote','deleteInitiativeNote','setStepStatus','toggleMilestone','openNewMeetingModal','createMeeting','setMeetingField','setMeetingItem','addMeetingStep','setMeetingStep','removeMeetingStep','removeMeetingItem','openAddMeetingItemModal','addMeetingItem','deleteMeeting',
  'openNewReportModal','createReport','deleteReport','saveHighPotentialThreshold','applyTrackerUpdate','setShowCompanyTarget','applyPlannedTarget','openStartYearModal','startNewYear','openPhasingModal','savePhasing','clearPhasing','openCustomBuilder','cbGenerate','crRefresh','openUndoModal','confirmUndo'];
const SILENT_EDIT_ACTIONS = ['saveReportEdits','saveAOPEdits','saveSnapshotEdits'];   // called as a step of "Export", so no pop-up
function installViewerGuards(){
  EDIT_ACTIONS.forEach(n=>{
    const orig = window[n]; if(typeof orig!=='function') return;
    window[n] = function(){ if(!canEdit()){ closeModal(); showToast(BDOS_STORE.mode==='server' ? 'View-only access: you can look around but not change anything. Ask an owner if you need editor access.' : 'Viewer mode — you can look around but not change anything. Click your name (top right) to switch to Editor.'); render(); return; } return orig.apply(this, arguments); };
  });
  SILENT_EDIT_ACTIONS.forEach(n=>{
    const orig = window[n]; if(typeof orig!=='function') return;
    window[n] = function(){ if(!canEdit()) return; return orig.apply(this, arguments); };
  });
}
function applyViewerLock(){
  if(canEdit()) return;
  const root = document.getElementById('view-root'); if(!root) return;
  root.querySelectorAll('[onchange*="changeOppStage"],[onchange*="assignOwner"]').forEach(el=>{ el.disabled = true; });
  const hide = sel => root.querySelectorAll(sel).forEach(el=>{ el.style.display='none'; });
  if(state.view==='reportEditor'){
    root.querySelectorAll('input,select,textarea').forEach(el=>{ el.disabled = true; });
    hide('[onclick="saveReportEdits()"],[onclick="saveAOPEdits()"],[onclick="saveSnapshotEdits()"],[onclick*="addClientRow"],[onclick*="addAOPInitiativeRow"],[onclick*="addSnapshotRiskRow"],.client-row .btn,.init-row .btn,.risk-row .btn');
  }
  if(state.view==='forecast') hide('[onclick*="applyPlannedTarget"]');
  if(state.view==='customPreview') hide('[onclick*="openCustomBuilder"],[onclick*="crRefresh"]');
  if(state.view==='settings'){ root.querySelectorAll('input').forEach(el=>{ el.disabled = true; }); hide('[onclick*="saveHighPotentialThreshold"]'); }
  if(state.view==='datamgmt'){ root.querySelectorAll('#import-year,#import-file').forEach(el=>{ el.disabled = true; }); hide('[onclick*="applyTrackerUpdate"]'); }
}
function showToast(msg){
  const root=document.getElementById('toast-root');
  root.innerHTML = `<div class="toast"><span class="dot"></span>${esc(msg)}</div>`;
  clearTimeout(window._toastT);
  window._toastT = setTimeout(()=>{ root.innerHTML=''; }, 2600);
}
