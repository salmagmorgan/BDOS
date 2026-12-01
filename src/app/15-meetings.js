/* ===================== BD UPDATES MEETING ===================== */
// One record per meeting. A new meeting starts with the top-potential open proposals on the
// agenda, plus anything still open from the previous meeting. For each proposal the team writes
// discussion notes and next steps (who, by when, done or not). Each proposal keeps a snapshot of
// its stage, fee and owner as they were in that meeting, so any meeting can be compared with an
// earlier one: what moved, which steps got done, what was said then and now.
//
// Stored under bdos:meetings:
// { id, date, attendees, notes, decisions, createdBy, createdAt,
//   items:[{ id, oppId, name, client, owner, snap:{stage,value,probability,expectedCloseDate},
//            discussion, nextSteps:[{id, text, owner, due, done, carried}] }] }
const MEETING_AGENDA_SIZE = 10;
const meetingsSorted = () => (state.meetings||[]).slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'') || (b.createdAt||0)-(a.createdAt||0));
const meetingById = id => (state.meetings||[]).find(m=>m.id===id);
const meetingTitle = m => `BD Updates Meeting — ${fmtDate(m.date)}`;
const meetingSteps = m => (m.items||[]).flatMap(it=>(it.nextSteps||[]).map(s=>Object.assign({item:it}, s)));
/** The meeting held before `m` (by date), or null. */
function previousMeeting(m){ return meetingsSorted().filter(x=>x.id!==m.id && (x.date<m.date || (x.date===m.date && (x.createdAt||0)<(m.createdAt||0))))[0] || null; }
const itemFor = (m, oppId) => m ? (m.items||[]).find(it=>it.oppId===oppId) : null;
const liveOpp = id => state.opportunities.find(o=>o.id===id);
function oppSnap(o){ return {stage:o.stage, value:Number(o.value)||0, probability:Number(o.probability)||0, expectedCloseDate:o.expectedCloseDate||''}; }

/** Open proposals ranked for discussion: biggest fee first, high-potential and high-likelihood flagged. */
function topPotentialProposals(){
  const t = state.highPotentialThreshold || 1000000;
  return state.opportunities.filter(o=>OPEN_STAGES.includes(o.stage))
    .map(o=>({o, high:(Number(o.value)||0) >= t, likely:(Number(o.probability)||0) >= 80}))
    .sort((a,b)=>(Number(b.o.value)||0)-(Number(a.o.value)||0));
}

/* ---------- list ---------- */
function renderMeetings(){
  if(state.meetingId && meetingById(state.meetingId)) return renderMeetingWorkspace(meetingById(state.meetingId));
  state.meetingId = null;
  const list = meetingsSorted();
  const latest = list[0];
  const today = new Date().toISOString().slice(0,10);
  const open = latest ? meetingSteps(latest).filter(s=>!s.done) : [];
  const top = topPotentialProposals().slice(0, 5);
  const head = `<div class="filter-bar">
    <div style="font-size:12px;color:var(--text-3);">${list.length} meeting${list.length===1?'':'s'} on record</div>
    ${canEdit()?`<button class="btn btn-primary btn-sm" style="margin-left:auto;" onclick="openNewMeetingModal()">${ICONS.plus} New meeting</button>`:''}
  </div>`;
  if(!list.length){
    return head + emptyState('meeting','No BD updates meetings yet','Start a meeting to go through the top potential proposals, agree next steps and keep notes. Each meeting can be compared with the one before.', canEdit()?'openNewMeetingModal()':null, canEdit()?'New meeting':null);
  }
  const meetingsTable = `<div class="panel" style="padding:0;">
    <div class="panel-head" style="padding:20px 20px 0 20px;"><div><div class="panel-title">Meetings</div><div class="panel-title-sm">Open one to see its notes and next steps, compare it with an earlier meeting, or export it</div></div></div>
    <table><thead><tr><th>Date</th><th>Attendees</th><th>Proposals</th><th>Next steps</th><th>Notes by</th></tr></thead><tbody>
    ${list.map(m=>{ const st = meetingSteps(m), done = st.filter(s=>s.done).length;
      return `<tr class="row" onclick="openMeeting('${m.id}')">
        <td><b>${fmtDate(m.date)}</b></td>
        <td style="color:var(--text-2);max-width:320px;">${esc(m.attendees||'—')}</td>
        <td style="font-family:var(--font-mono);">${(m.items||[]).length}</td>
        <td>${st.length?`${done}/${st.length} done`:'—'}</td>
        <td style="color:var(--text-3);font-size:12px;">${esc(m.createdBy||'')}</td>
      </tr>`; }).join('')}
    </tbody></table></div>`;
  const openPanel = `<div class="panel">
    <div class="panel-head"><div><div class="panel-title">Open next steps</div><div class="panel-title-sm">From the latest meeting (${fmtDate(latest.date)})</div></div></div>
    ${open.length ? open.sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')).map(s=>`<div class="activity-item"><span class="activity-dot" style="background:${s.due&&s.due<today?'var(--brick)':'var(--brass)'}"></span><div style="flex:1;"><div class="activity-text">${esc(s.text)}</div><div class="activity-time">${esc(s.item.name)} · ${esc(s.owner||'unassigned')}${s.due?` · <span style="color:${s.due<today?'var(--brick)':'inherit'};">due ${fmtDate(s.due)}</span>`:''}</div></div></div>`).join('') : '<div class="empty-sub" style="padding:10px 0;">Nothing open. Every next step from the last meeting is done.</div>'}
  </div>`;
  const topPanel = `<div class="panel">
    <div class="panel-head"><div><div class="panel-title">Top potential right now</div><div class="panel-title-sm">Open proposals with the largest fees: these go on the next agenda</div></div></div>
    ${top.map(({o, high, likely})=>`<div class="activity-item" style="cursor:pointer;" onclick="openOppDrawer('${o.id}')"><span class="activity-dot" style="background:${high?'var(--teal)':'var(--text-3)'}"></span><div style="flex:1;"><div class="activity-text"><b>${esc(o.name)}</b> — ${esc(o.client||'')}</div><div class="activity-time">${fmtOppValue(o)} · ${esc(o.owner||'unassigned')}${likely?' · high likelihood':''}</div></div></div>`).join('') || '<div class="empty-sub">No open proposals.</div>'}
  </div>`;
  return head + `<div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">${openPanel}${topPanel}</div>` + meetingsTable;
}
function openMeeting(id){ state.meetingId = id; render(); window.scrollTo(0,0); }
function closeMeeting(){ state.meetingId = null; render(); }

/* ---------- new meeting ---------- */
function openNewMeetingModal(){
  const prev = meetingsSorted()[0] || null;
  const carried = prev ? (prev.items||[]).filter(it=>{ const o = liveOpp(it.oppId); return (it.nextSteps||[]).some(s=>!s.done) || (o && OPEN_STAGES.includes(o.stage)); }).map(it=>it.oppId) : [];
  const ranked = topPotentialProposals();
  const pre = new Set(carried.concat(ranked.filter(r=>r.high||r.likely).slice(0, MEETING_AGENDA_SIZE).map(r=>r.o.id)));
  if(pre.size < 5) ranked.slice(0, 5).forEach(r=>pre.add(r.o.id));
  const ids = [...new Set([...carried, ...ranked.map(r=>r.o.id)])].filter(id=>liveOpp(id));
  const row = id => { const o = liveOpp(id), r = ranked.find(x=>x.o.id===id) || {};
    return `<label style="display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;padding:7px 4px;border-bottom:1px solid var(--line);cursor:pointer;">
      <input type="checkbox" class="mt-pick" value="${esc(id)}" ${pre.has(id)?'checked':''}>
      <span><b>${esc(o.name)}</b> <span style="color:var(--text-3);font-size:12px;">— ${esc(o.client||'')} · ${esc(o.owner||'unassigned')}</span>
        ${carried.includes(id)?' <span class="pill" style="font-size:9.5px;">From last meeting</span>':''}${r.high?' <span class="pill" style="font-size:9.5px;color:var(--teal);">High potential</span>':''}</span>
      <span style="font-family:var(--font-mono);font-size:12px;">${fmtOppValue(o)} · ${esc(stageLabel(o.stage))}</span>
    </label>`; };
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:760px;max-width:96vw;">
      <div class="modal-head"><div class="modal-title">New BD updates meeting</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body" style="max-height:70vh;overflow:auto;">
        <datalist id="mt-people">${owners().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
        <div class="field-row">
          <div class="field"><label for="mt-date">Date</label><input type="date" id="mt-date" value="${new Date().toISOString().slice(0,10)}"></div>
          <div class="field" style="flex:3;"><label for="mt-attendees">Attendees</label><input type="text" id="mt-attendees" list="mt-people" placeholder="Names, separated by commas" value="${esc(prev && prev.attendees || '')}"></div>
        </div>
        <div style="font-weight:600;margin:6px 0 4px;">Proposals to discuss</div>
        <div class="section-note" style="margin:0 0 8px 0;">Ticked: high-potential and high-likelihood open proposals${prev?', and everything still open from the last meeting (its open next steps carry over)':''}. Largest fees first.</div>
        <div>${ids.map(row).join('') || '<div class="empty-sub">No open proposals in the pipeline.</div>'}</div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="createMeeting()">Start meeting</button>
      </div>
    </div>
  </div>`;
}
function createMeeting(){
  const date = document.getElementById('mt-date').value || new Date().toISOString().slice(0,10);
  const picked = [...document.querySelectorAll('.mt-pick:checked')].map(el=>el.value);
  const draft = {id:uid('meet'), date, createdAt:Date.now()};
  const prev = previousMeeting(draft);
  const items = picked.map(id=>{
    const o = liveOpp(id), before = itemFor(prev, id);
    const carried = before ? (before.nextSteps||[]).filter(s=>!s.done).map(s=>({id:uid('step'), text:s.text, owner:s.owner, due:s.due, done:false, carried:true})) : [];
    return {id:uid('mi'), oppId:id, name:o.name, client:o.client||'', owner:o.owner||'', snap:oppSnap(o), discussion:'', nextSteps:carried};
  });
  const m = Object.assign(draft, {attendees:document.getElementById('mt-attendees').value.trim(), notes:'', decisions:'', createdBy:state.currentUser||'', items});
  state.meetings = (state.meetings||[]).concat([m]);
  saveKey('bdos:meetings', state.meetings);
  logActivity('create', `<b>${esc(meetingTitle(m))}</b> started with ${items.length} proposal${items.length===1?'':'s'}`);
  closeModal();
  openMeeting(m.id);
}

/* ---------- the meeting itself ---------- */
function deltaBadges(before, now){
  if(!before || !now) return '';
  const out = [];
  if(before.stage!==now.stage) out.push(`${esc(stageLabel(before.stage))} → <b>${esc(stageLabel(now.stage))}</b>`);
  if((before.value||0)!==(now.value||0)) out.push(`fee ${fmtMoney(before.value)} → <b>${fmtMoney(now.value)}</b>`);
  if((before.probability||0)!==(now.probability||0)) out.push(`likelihood ${before.probability||0}% → <b>${now.probability||0}%</b>`);
  return out.map(x=>`<span class="pill" style="font-size:10.5px;background:var(--blue-dim);">${x}</span>`).join(' ');
}
function stepRow(m, it, s, edit){
  const today = new Date().toISOString().slice(0,10), late = s.due && s.due<today && !s.done;
  if(!edit) return `<div style="display:flex;gap:8px;align-items:baseline;padding:4px 0;font-size:13px;"><span>${s.done?'✓':'○'}</span><span style="flex:1;${s.done?'text-decoration:line-through;color:var(--text-3);':''}">${esc(s.text)}${s.carried?' <span style="font-size:10.5px;color:var(--text-3);">(carried over)</span>':''}</span><span style="color:var(--text-3);font-size:12px;">${esc(s.owner||'')}</span><span style="font-size:12px;color:${late?'var(--brick)':'var(--text-3)'};">${s.due?fmtDate(s.due):''}</span></div>`;
  return `<div style="display:grid;grid-template-columns:auto 2.4fr 1.2fr 1fr auto;gap:6px;align-items:center;margin-bottom:6px;">
    <input type="checkbox" ${s.done?'checked':''} onchange="setMeetingStep('${m.id}','${it.id}','${s.id}','done',this.checked)" aria-label="Done">
    <input type="text" value="${esc(s.text)}" onchange="setMeetingStep('${m.id}','${it.id}','${s.id}','text',this.value)" placeholder="Next step" aria-label="Next step" style="${s.done?'text-decoration:line-through;':''}">
    <input type="text" value="${esc(s.owner||'')}" list="mt-people" onchange="setMeetingStep('${m.id}','${it.id}','${s.id}','owner',this.value)" placeholder="Who" aria-label="Who">
    <input type="date" value="${esc(s.due||'')}" onchange="setMeetingStep('${m.id}','${it.id}','${s.id}','due',this.value)" aria-label="By when" style="${late?'color:var(--brick);':''}">
    <button class="btn btn-ghost btn-sm" type="button" onclick="removeMeetingStep('${m.id}','${it.id}','${s.id}')" title="Remove">✕</button>
  </div>`;
}
function renderMeetingWorkspace(m){
  const edit = canEdit(), prev = previousMeeting(m);
  const steps = meetingSteps(m), done = steps.filter(s=>s.done).length;
  const value = (m.items||[]).reduce((s,it)=>{ const o = liveOpp(it.oppId); return s + (o ? Number(o.value)||0 : it.snap.value||0); }, 0);
  const earlier = meetingsSorted().filter(x=>x.id!==m.id && x.date<=m.date);
  const head = `<div class="filter-bar" style="flex-wrap:wrap;gap:8px;">
    <button class="btn btn-ghost btn-sm" onclick="closeMeeting()">← All meetings</button>
    <div style="font-family:var(--font-display);font-size:18px;color:var(--parchment);margin:0 8px;">${esc(meetingTitle(m))}</div>
    <div style="margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;">
      ${earlier.length?`<button class="btn btn-ghost btn-sm" onclick="openMeetingCompare('${m.id}')">⇄ Compare with earlier meeting</button>`:''}
      <button class="btn btn-ghost btn-sm" onclick="exportMeetingPDF('${m.id}')">Export report</button>
      <button class="btn btn-ghost btn-sm" onclick="exportMeetingExcel('${m.id}')">Excel</button>
      <button class="btn btn-ghost btn-sm" onclick="shareMeeting('${m.id}')">✉ Share via Outlook</button>
      ${edit?`<button class="btn btn-ghost btn-sm" onclick="openAddMeetingItemModal('${m.id}')">${ICONS.plus} Add proposal</button><button class="btn btn-danger btn-sm" onclick="deleteMeeting('${m.id}')">Delete</button>`:''}
    </div>
  </div>`;
  const info = `<div class="panel">
    <datalist id="mt-people">${owners().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
    <div class="field-row">
      <div class="field" style="flex:0 0 180px;"><label>Date</label><input type="date" value="${esc(m.date)}" ${edit?`onchange="setMeetingField('${m.id}','date',this.value)"`:'disabled'}></div>
      <div class="field"><label>Attendees</label><input type="text" value="${esc(m.attendees||'')}" list="mt-people" placeholder="Names, separated by commas" ${edit?`onchange="setMeetingField('${m.id}','attendees',this.value)"`:'disabled'}></div>
    </div>
    <div style="display:flex;gap:34px;flex-wrap:wrap;font-size:13px;color:var(--text-2);">
      <div><span style="color:var(--text-3);">Proposals</span> <b style="color:var(--text-1);">${(m.items||[]).length}</b></div>
      <div><span style="color:var(--text-3);">Fees on the table</span> <b style="color:var(--text-1);">${fmtMoney(value)}</b></div>
      <div><span style="color:var(--text-3);">Next steps done</span> <b style="color:var(--text-1);">${done}/${steps.length}</b></div>
      <div><span style="color:var(--text-3);">Previous meeting</span> <b style="color:var(--text-1);">${prev?fmtDate(prev.date):'none'}</b></div>
    </div>
  </div>`;
  const items = (m.items||[]).map((it, n)=>{
    const o = liveOpp(it.oppId), before = itemFor(prev, it.oppId);
    const nowSnap = o ? oppSnap(o) : null;
    return `<div class="panel">
      <div class="panel-head" style="align-items:flex-start;">
        <div>
          <div class="panel-title">${n+1}. ${esc(it.name)}</div>
          <div class="panel-title-sm" style="text-transform:none;letter-spacing:0;">${esc(it.client||'')} · ${fmtMoney(it.snap.value)} · ${esc(stageLabel(it.snap.stage))} · ${esc(it.owner||'unassigned')}${o?` · <a href="#" onclick="event.preventDefault();openOppDrawer('${o.id}')" style="color:var(--brass-bright);">open proposal</a>`:''}</div>
          <div style="margin-top:6px;display:flex;gap:6px;flex-wrap:wrap;">
            ${before?deltaBadges(before.snap, it.snap).replace(/class="pill"/g,'class="pill" title="Since the previous meeting"'):'<span class="pill" style="font-size:10.5px;">First time discussed</span>'}
            ${nowSnap && deltaBadges(it.snap, nowSnap) ? `<span style="font-size:11px;color:var(--text-3);">since this meeting:</span> ${deltaBadges(it.snap, nowSnap)}` : ''}
          </div>
        </div>
        ${edit?`<button class="btn btn-ghost btn-sm" onclick="removeMeetingItem('${m.id}','${it.id}')" title="Take off this meeting's agenda">Remove</button>`:''}
      </div>
      <div style="display:grid;grid-template-columns:${before?'1fr 1.4fr':'1fr'};gap:18px;">
        ${before?`<div style="border-right:1px solid var(--line);padding-right:16px;">
          <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-3);font-weight:700;margin-bottom:6px;">Last meeting · ${fmtDate(prev.date)}</div>
          <div style="font-size:13px;line-height:1.6;white-space:pre-wrap;color:var(--text-2);">${esc(before.discussion||'No notes.')}</div>
          ${(before.nextSteps||[]).length?`<div style="margin-top:8px;">${before.nextSteps.map(s=>stepRow(prev, before, s, false)).join('')}</div>`:''}
        </div>`:''}
        <div>
          <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-3);font-weight:700;margin-bottom:6px;">Discussion</div>
          ${edit?`<textarea style="width:100%;min-height:80px;" placeholder="What was discussed, where it stands, risks…" onchange="setMeetingItem('${m.id}','${it.id}','discussion',this.value)" aria-label="Discussion notes for ${esc(it.name)}">${esc(it.discussion||'')}</textarea>`:`<div style="font-size:13px;line-height:1.6;white-space:pre-wrap;">${esc(it.discussion||'No notes.')}</div>`}
          <div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-3);font-weight:700;margin:12px 0 6px;">Next steps</div>
          ${(it.nextSteps||[]).map(s=>stepRow(m, it, s, edit)).join('') || '<div style="font-size:13px;color:var(--text-3);margin-bottom:6px;">None yet.</div>'}
          ${edit?`<button class="btn btn-ghost btn-sm" onclick="addMeetingStep('${m.id}','${it.id}')">${ICONS.plus} Add next step</button>`:''}
        </div>
      </div>
    </div>`;
  }).join('');
  const general = `<div class="panel">
    <div class="panel-head"><div><div class="panel-title">Meeting notes</div><div class="panel-title-sm">Anything beyond the proposals above</div></div></div>
    <div class="field-row">
      <div class="field"><label>Notes</label>${edit?`<textarea style="min-height:110px;" onchange="setMeetingField('${m.id}','notes',this.value)" placeholder="Market news, team matters, things to follow up…">${esc(m.notes||'')}</textarea>`:`<div style="white-space:pre-wrap;font-size:13px;">${esc(m.notes||'—')}</div>`}</div>
      <div class="field"><label>Decisions</label>${edit?`<textarea style="min-height:110px;" onchange="setMeetingField('${m.id}','decisions',this.value)" placeholder="What was agreed">${esc(m.decisions||'')}</textarea>`:`<div style="white-space:pre-wrap;font-size:13px;">${esc(m.decisions||'—')}</div>`}</div>
    </div>
    ${prev && (prev.notes||prev.decisions) ? `<div class="section-note" style="margin:6px 0 0 0;white-space:pre-wrap;"><b>Last meeting (${fmtDate(prev.date)}):</b> ${esc([prev.notes, prev.decisions && ('Decisions: '+prev.decisions)].filter(Boolean).join('\n'))}</div>` : ''}
  </div>`;
  return head + info + (items || `<div class="panel"><div class="empty-sub">No proposals on this meeting's agenda.${edit?' Use Add proposal.':''}</div></div>`) + general;
}

/* ---------- editing (editors) ---------- */
function saveMeetings(){ saveKey('bdos:meetings', state.meetings); }
function setMeetingField(id, field, value){
  const m = meetingById(id); if(!m) return;
  m[field] = field==='attendees' ? value.split(',').map(s=>s.trim()).filter(Boolean).join(', ') : value;
  saveMeetings();
  logActivity('update', `<b>${esc(meetingTitle(m))}</b>: ${field==='notes'?'meeting notes':field==='decisions'?'decisions':field} updated`);
  if(field==='date') render();
}
function setMeetingItem(id, itemId, field, value){
  const m = meetingById(id), it = m && (m.items||[]).find(x=>x.id===itemId); if(!it) return;
  it[field] = value;
  saveMeetings();
  logActivity('update', `<b>${esc(meetingTitle(m))}</b>: notes on <b>${esc(it.name)}</b> updated`);
}
function addMeetingStep(id, itemId){
  const m = meetingById(id), it = m && (m.items||[]).find(x=>x.id===itemId); if(!it) return;
  it.nextSteps = (it.nextSteps||[]).concat([{id:uid('step'), text:'', owner:it.owner||'', due:'', done:false}]);
  saveMeetings(); render();
  const inputs = document.querySelectorAll(`input[aria-label="Next step"]`);
  const last = [...inputs].reverse().find(el=>!el.value); if(last) last.focus();
}
function setMeetingStep(id, itemId, stepId, field, value){
  const m = meetingById(id), it = m && (m.items||[]).find(x=>x.id===itemId), s = it && (it.nextSteps||[]).find(x=>x.id===stepId); if(!s) return;
  s[field] = field==='text' || field==='owner' ? String(value).trim() : value;
  saveMeetings();
  if(field==='done'){ logActivity('update', `<b>${esc(it.name)}</b>: next step “${esc(s.text)}” ${value?'done':'reopened'}`); render(); }
  else if(field==='text' && s.text) logActivity('update', `<b>${esc(meetingTitle(m))}</b>: next step on <b>${esc(it.name)}</b> — ${esc(s.text)}`);
}
function removeMeetingStep(id, itemId, stepId){
  const m = meetingById(id), it = m && (m.items||[]).find(x=>x.id===itemId); if(!it) return;
  it.nextSteps = (it.nextSteps||[]).filter(x=>x.id!==stepId);
  saveMeetings(); render();
}
function removeMeetingItem(id, itemId){
  const m = meetingById(id), it = m && (m.items||[]).find(x=>x.id===itemId); if(!it) return;
  if(!confirm(`Take “${it.name}” off this meeting, with its notes and next steps?`)) return;
  m.items = m.items.filter(x=>x.id!==itemId);
  saveMeetings();
  logActivity('update', `<b>${esc(it.name)}</b> taken off <b>${esc(meetingTitle(m))}</b>`);
  render();
}
function openAddMeetingItemModal(id){
  const m = meetingById(id); if(!m) return;
  const have = new Set((m.items||[]).map(it=>it.oppId));
  const options = state.opportunities.filter(o=>!have.has(o.id)).sort((a,b)=>(OPEN_STAGES.includes(b.stage)-OPEN_STAGES.includes(a.stage)) || (Number(b.value)||0)-(Number(a.value)||0)).slice(0, 400);
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:560px;">
      <div class="modal-head"><div class="modal-title">Add a proposal to this meeting</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="field"><label for="mt-add">Proposal</label><select class="input" id="mt-add">${options.map(o=>`<option value="${esc(o.id)}">${esc(o.name)} — ${esc(o.client||'')} (${esc(stageLabel(o.stage))}, ${fmtOppValue(o)})</option>`).join('')}</select></div>
        <div class="section-note" style="margin:0;">Open proposals are listed first, largest fees first.</div>
      </div>
      <div class="modal-foot"><button class="btn btn-ghost" onclick="openMeeting('${m.id}'); closeModal();">Cancel</button><button class="btn btn-primary" onclick="addMeetingItem('${m.id}')">Add</button></div>
    </div>
  </div>`;
}
function addMeetingItem(id){
  const m = meetingById(id), o = liveOpp(document.getElementById('mt-add').value); if(!m || !o) return;
  const before = itemFor(previousMeeting(m), o.id);
  const carried = before ? (before.nextSteps||[]).filter(s=>!s.done).map(s=>({id:uid('step'), text:s.text, owner:s.owner, due:s.due, done:false, carried:true})) : [];
  m.items = (m.items||[]).concat([{id:uid('mi'), oppId:o.id, name:o.name, client:o.client||'', owner:o.owner||'', snap:oppSnap(o), discussion:'', nextSteps:carried}]);
  saveMeetings();
  logActivity('update', `<b>${esc(o.name)}</b> added to <b>${esc(meetingTitle(m))}</b>`);
  closeModal(); render();
}
function deleteMeeting(id){
  const m = meetingById(id); if(!m) return;
  if(!confirm(`Delete ${meetingTitle(m)} with all its notes and next steps?`)) return;
  state.meetings = state.meetings.filter(x=>x.id!==id);
  saveMeetings();
  logActivity('update', `<b>${esc(meetingTitle(m))}</b> was deleted`);
  closeMeeting();
}

/* ---------- compare two meetings ---------- */
function meetingComparison(earlier, later){
  const ids = [...new Set((earlier.items||[]).map(i=>i.oppId).concat((later.items||[]).map(i=>i.oppId)))];
  return ids.map(id=>{
    const a = itemFor(earlier, id), b = itemFor(later, id), any = b || a;
    const aSteps = a ? a.nextSteps||[] : [], bSteps = b ? b.nextSteps||[] : [];
    // A step from the earlier meeting counts as done if it was ticked there, or carried over and ticked later.
    const doneLater = s => s.done || bSteps.some(x=>x.carried && x.text===s.text && x.done);
    return {
      id, name:any.name, client:any.client, a, b,
      status: !a ? 'new' : !b ? 'dropped' : 'both',
      moved: a && b ? deltaBadges(a.snap, b.snap) : '',
      stepsDone: aSteps.filter(doneLater).length, stepsTotal: aSteps.length,
      newSteps: bSteps.filter(s=>!s.carried).length,
    };
  }).sort((x,y)=>({both:0,new:1,dropped:2}[x.status]-{both:0,new:1,dropped:2}[y.status]));
}
function openMeetingCompare(id, otherId){
  const m = meetingById(id); if(!m) return;
  const earlier = meetingsSorted().filter(x=>x.id!==m.id && x.date<=m.date);
  if(!earlier.length) return;
  const a = meetingById(otherId) || previousMeeting(m) || earlier[0];
  const rows = meetingComparison(a, m);
  const notes = (it, mm) => it ? `<div style="white-space:pre-wrap;font-size:12.5px;">${esc(it.discussion||'—')}</div>${(it.nextSteps||[]).length?`<div style="margin-top:6px;">${it.nextSteps.map(s=>stepRow(mm, it, s, false)).join('')}</div>`:''}` : '<span style="color:var(--text-3);">Not discussed</span>';
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:1080px;max-width:97vw;">
      <div class="modal-head"><div class="modal-title">Compare meetings</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body" style="max-height:74vh;overflow:auto;">
        <div class="filter-bar" style="margin-bottom:10px;">
          <select class="select" onchange="openMeetingCompare('${m.id}', this.value)" aria-label="Earlier meeting">${earlier.map(x=>`<option value="${x.id}" ${x.id===a.id?'selected':''}>${fmtDate(x.date)}</option>`).join('')}</select>
          <span style="color:var(--text-3);">vs</span><b>${fmtDate(m.date)}</b>
          <span style="margin-left:auto;font-size:12px;color:var(--text-3);">${rows.filter(r=>r.status==='both').length} discussed in both · ${rows.filter(r=>r.status==='new').length} new · ${rows.filter(r=>r.status==='dropped').length} dropped</span>
        </div>
        <table><thead><tr><th style="width:20%;">Proposal</th><th style="width:16%;">What changed</th><th style="width:32%;">${fmtDate(a.date)}</th><th style="width:32%;">${fmtDate(m.date)}</th></tr></thead><tbody>
          ${rows.map(r=>`<tr>
            <td><b>${esc(r.name)}</b><div style="color:var(--text-3);font-size:11px;">${esc(r.client||'')}</div>${r.status==='new'?'<span class="pill" style="font-size:9.5px;color:var(--teal);">New on agenda</span>':r.status==='dropped'?'<span class="pill" style="font-size:9.5px;color:var(--amber);">Not discussed this time</span>':''}</td>
            <td style="font-size:12px;">${r.moved||'<span style="color:var(--text-3);">No change in stage or fee</span>'}${r.stepsTotal?`<div style="margin-top:6px;">${r.stepsDone}/${r.stepsTotal} earlier steps done</div>`:''}${r.newSteps?`<div>${r.newSteps} new step${r.newSteps===1?'':'s'}</div>`:''}</td>
            <td>${notes(r.a, a)}</td><td>${notes(r.b, m)}</td>
          </tr>`).join('')}
        </tbody></table>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:14px;font-size:12.5px;">
          <div><b>Notes · ${fmtDate(a.date)}</b><div style="white-space:pre-wrap;color:var(--text-2);">${esc([a.notes, a.decisions && ('Decisions: '+a.decisions)].filter(Boolean).join('\n')||'—')}</div></div>
          <div><b>Notes · ${fmtDate(m.date)}</b><div style="white-space:pre-wrap;color:var(--text-2);">${esc([m.notes, m.decisions && ('Decisions: '+m.decisions)].filter(Boolean).join('\n')||'—')}</div></div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="exportMeetingPDF('${m.id}','${a.id}')">Export comparison</button>
        <button class="btn btn-primary" onclick="closeModal()">Close</button>
      </div>
    </div>
  </div>`;
}

/* ---------- export and share ---------- */
function meetingReportHTML(m, compareWith){
  const a = compareWith ? meetingById(compareWith) : null;
  const today = new Date().toISOString().slice(0,10);
  const stepsTable = (steps, mm) => steps.length ? `<table><thead><tr><th>Next step</th><th>Who</th><th>By when</th><th>Done</th></tr></thead><tbody>${steps.map(s=>`<tr><td>${esc(s.text)}${s.carried?' <small>(carried over)</small>':''}</td><td>${esc(s.owner||'—')}</td><td${s.due&&s.due<today&&!s.done?' class="late"':''}>${s.due?fmtDate(s.due):'—'}</td><td${s.done?' class="done"':''}>${s.done?'Yes':'No'}</td></tr>`).join('')}</tbody></table>` : '<div class="muted">No next steps.</div>';
  const strip = h => String(h).replace(/<[^>]+>/g,'');
  const body = a ? `
    <h2>Comparison with ${esc(fmtDate(a.date))}</h2>
    <table><thead><tr><th>Proposal</th><th>What changed</th><th>${esc(fmtDate(a.date))}</th><th>${esc(fmtDate(m.date))}</th></tr></thead><tbody>
      ${meetingComparison(a, m).map(r=>`<tr><td><b>${esc(r.name)}</b><br><small>${esc(r.client||'')}${r.status==='new'?' · new on agenda':r.status==='dropped'?' · not discussed this time':''}</small></td>
        <td>${esc(strip(r.moved).replace(/→/g,' → ')) || 'No change in stage or fee'}${r.stepsTotal?`<br><small>${r.stepsDone}/${r.stepsTotal} earlier steps done</small>`:''}</td>
        <td class="text">${r.a?esc(r.a.discussion||'—'):'Not discussed'}</td><td class="text">${r.b?esc(r.b.discussion||'—'):'Not discussed'}</td></tr>`).join('')}
    </tbody></table>` : (m.items||[]).map((it,n)=>`<div class="item">
      <h2>${n+1}. ${esc(it.name)}</h2>
      <div class="muted">${esc(it.client||'')} · ${fmtMoney(it.snap.value)} · ${esc(stageLabel(it.snap.stage))} · ${esc(it.owner||'unassigned')}</div>
      <h3>Discussion</h3><div class="text">${esc(it.discussion||'No notes.')}</div>
      <h3>Next steps</h3>${stepsTable(it.nextSteps||[], m)}
    </div>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(meetingTitle(m))}</title><style>${INIT_REPORT_CSS}
    .item{page-break-inside:avoid;border-top:2px solid #6C68D6;padding-top:10px;margin-top:18px;} .muted{color:#6b6f8a;} small{color:#6b6f8a;}</style></head><body>
    <h1>${esc(meetingTitle(m))}${a?' — compared':''}</h1>
    <div class="sub">The Board Consulting · Business Development · Attendees: ${esc(m.attendees||'—')}</div>
    ${body}
    ${(m.notes||m.decisions)?`<h2 style="margin-top:22px;">Meeting notes</h2>${m.notes?`<div class="text">${esc(m.notes)}</div>`:''}${m.decisions?`<h3>Decisions</h3><div class="text">${esc(m.decisions)}</div>`:''}`:''}
    <div class="foot">Exported from BDOS by ${esc(state.currentUser||'')} on ${fmtDate(today)}.</div>
  </body></html>`;
}
function exportMeetingPDF(id, compareWith){
  const m = meetingById(id); if(!m) return;
  const html = meetingReportHTML(m, compareWith);
  let win = null; try{ win = window.open('', '_blank'); }catch(e){ win = null; }
  if(!win){
    bdosSaveFile(`BD_Meeting_${m.date}${compareWith?'_comparison':''}.html`, html).then(ok=>{ if(ok) showToast('Saved a print-ready file — open it and choose Print → Save as PDF'); });
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(()=>{ win.print(); }, 350);
}
function exportMeetingExcel(id){
  const m = meetingById(id); if(!m) return;
  const wb = XLSX.utils.book_new();
  const add = (rows, name) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{}]), name);
  add((m.items||[]).map((it,n)=>({'#':n+1, Proposal:it.name, Client:it.client, Owner:it.owner, Stage:stageLabel(it.snap.stage), Fee:Math.round(it.snap.value||0), 'Likelihood %':it.snap.probability||'', Discussion:it.discussion||''})), 'Proposals');
  add(meetingSteps(m).map(s=>({Proposal:s.item.name, 'Next step':s.text, Who:s.owner||'', 'By when':s.due||'', Done:s.done?'Yes':'No', 'Carried over':s.carried?'Yes':''})), 'Next steps');
  add([{Date:m.date, Attendees:m.attendees||'', Notes:m.notes||'', Decisions:m.decisions||''}], 'Meeting notes');
  const out = XLSX.write(wb, {bookType:'xlsx', type:'array'});
  bdosSaveFile(`BD_Meeting_${m.date}.xlsx`, new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
}
function shareMeeting(id){
  const m = meetingById(id); if(!m) return;
  const people = String(m.attendees||'').split(',').map(s=>s.trim()).filter(Boolean).concat(meetingSteps(m).map(s=>s.owner).filter(Boolean));
  const to = [...new Set(people.map(teamEmail).filter(Boolean))];
  const missing = [...new Set(people.filter(p=>!teamEmail(p)))];
  const lines = (m.items||[]).map((it,n)=>{
    const st = (it.nextSteps||[]).filter(s=>!s.done);
    return `${n+1}. ${it.name} — ${it.client||''} (${fmtMoney(it.snap.value)}, ${stageLabel(it.snap.stage)})` +
      (it.discussion ? `\n   ${it.discussion.replace(/\n/g,'\n   ')}` : '') +
      (st.length ? '\n' + st.map(s=>`   → ${s.text} — ${s.owner||'unassigned'}${s.due?', by '+fmtDate(s.due):''}`).join('\n') : '');
  }).join('\n\n');
  openShareModal({
    to: to.length ? to : coreTeamEmails(), cc: [], missing,
    subject: `${meetingTitle(m)}: notes and next steps`,
    body: `Hi all,\n\nNotes and next steps from today's BD updates meeting.\n\n${lines}${m.decisions?`\n\nDecisions:\n${m.decisions}`:''}${m.notes?`\n\nOther notes:\n${m.notes}`:''}\n\nOpen BDOS for the full notes: ${bdosLink()}\n\n${state.currentUser||''}`,
  });
}
