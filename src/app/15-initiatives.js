/* ===================== BD INITIATIVES ===================== */
// An initiative has an objective, a lead and a team, a timeframe, a written plan, steps and key
// milestones (each with dates and a responsible person), and a running log of notes.
// It can be exported as a report (PDF) or to Excel, one initiative or all of them.
//
// Older records ({name, task, dueDate, owner, supporting, status, notes}) still work: `task` is
// shown as the objective and `notes` as background notes.
const INITIATIVE_STATUSES = ['Not Started','Outreach Sent','Follow-ups','Calls Scheduled','No Show','In Progress','On Hold','Completed'];
const STEP_STATUSES = ['Not Started','In Progress','Done','Blocked'];
function initiativeStatusColor(s){
  const map = {
    'Completed':'var(--teal)', 'No Show':'var(--brick)', 'On Hold':'var(--text-3)',
    'Not Started':'var(--text-3)', 'Outreach Sent':'var(--blue)', 'Follow-ups':'var(--amber)',
    'Calls Scheduled':'var(--blue)', 'In Progress':'var(--brass)'
  };
  return map[s] || 'var(--text-2)';
}
function stepStatusColor(s){ return {'Done':'var(--teal)','In Progress':'var(--brass-bright)','Blocked':'var(--brick)'}[s] || 'var(--text-3)'; }
const todayISO = () => new Date().toISOString().slice(0,10);
const initSteps = i => Array.isArray(i.steps) ? i.steps : [];
const initMilestones = i => Array.isArray(i.milestones) ? i.milestones : [];
const initNotes = i => Array.isArray(i.notesLog) ? i.notesLog : [];
function initTeam(i){ return String(i.supporting||'').split(',').map(s=>s.trim()).filter(Boolean); }
function initProgress(i){
  const steps = initSteps(i), ms = initMilestones(i);
  const done = steps.filter(s=>s.status==='Done').length, msDone = ms.filter(m=>m.done).length;
  const total = steps.length + ms.length;
  return {done, steps:steps.length, msDone, ms:ms.length, pct: total ? Math.round((done+msDone)/total*100) : (i.status==='Completed'?100:0)};
}
function nextMilestone(i){ return initMilestones(i).filter(m=>!m.done).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))[0] || null; }
function timeframeText(i){
  if(i.startDate && i.dueDate) return `${fmtDate(i.startDate)} – ${fmtDate(i.dueDate)}`;
  if(i.dueDate) return `Due ${fmtDate(i.dueDate)}`;
  if(i.startDate) return `From ${fmtDate(i.startDate)}`;
  return '—';
}
function initOverdueCount(i){
  const t = todayISO();
  return initSteps(i).filter(s=>s.due && s.due<t && s.status!=='Done').length + initMilestones(i).filter(m=>m.due && m.due<t && !m.done).length;
}
const fmtNoteTime = ts => new Date(ts).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});

function filteredInitiatives(){
  let list = state.initiatives.slice();
  const f = state.initiativeFilters;
  if(f.status!=='All') list = list.filter(i=>i.status===f.status);
  if(hasSearch()) list = list.filter(i=>searchMatches(hayOf(i)));
  return list.sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
}
function setInitiativeFilter(k,v){ state.initiativeFilters[k]=v; render(); }

function progressBar(pct){
  return `<div style="display:flex;align-items:center;gap:8px;min-width:120px;"><div style="flex:1;height:6px;border-radius:4px;background:var(--panel-3);overflow:hidden;"><div style="width:${pct}%;height:100%;background:${pct>=100?'var(--teal)':'var(--brass)'};"></div></div><span style="font-size:11px;color:var(--text-2);font-family:var(--font-mono);">${pct}%</span></div>`;
}

function renderInitiatives(){
  if(!state.initiatives.length){
    return emptyState('initiatives','No BD initiatives on record','Track sector pushes and campaigns that sit outside the direct opportunity pipeline — with a plan, steps, milestones and who is responsible for each.', 'openInitiativeModal()', 'New Initiative');
  }
  const list = filteredInitiatives();
  const today = todayISO();

  const filterBar = `
  <div class="filter-bar">
    <select class="select" onchange="setInitiativeFilter('status',this.value)">
      <option value="All">All Statuses</option>
      ${INITIATIVE_STATUSES.map(s=>`<option ${state.initiativeFilters.status===s?'selected':''}>${s}</option>`).join('')}
    </select>
    <div style="margin-left:auto;font-size:12px;color:var(--text-3);">${list.length} of ${state.initiatives.length} initiatives</div>
    <button class="btn btn-ghost btn-sm" onclick="exportInitiativesPDF(filteredInitiatives().map(i=>i.id))" title="A report of the initiatives shown, ready to print or save as PDF">Export report</button>
    <button class="btn btn-ghost btn-sm" onclick="exportInitiativesExcel(filteredInitiatives().map(i=>i.id))">Excel</button>
    ${canEdit()?`<button class="btn btn-primary btn-sm" onclick="openInitiativeModal()">${ICONS.plus} New Initiative</button>`:''}
  </div>`;

  const body = `<div class="panel" style="padding:0;">
    <table>
      <thead><tr><th>Initiative</th><th>Timeframe</th><th>Lead</th><th>Progress</th><th>Next milestone</th><th>Status</th></tr></thead>
      <tbody>
        ${list.length ? list.map(i=>{
          const overdue = i.dueDate && i.dueDate < today && i.status!=='Completed';
          const pr = initProgress(i), nm = nextMilestone(i), late = initOverdueCount(i);
          return `<tr class="row" onclick="openInitiativeView('${i.id}')">
            <td><b>${esc(i.name)}</b><div style="color:var(--text-3);font-size:11px;max-width:300px;">${esc(i.task||'')}</div></td>
            <td style="color:${overdue?'var(--brick)':'var(--text-2)'};white-space:nowrap;font-size:12px;">${timeframeText(i)}</td>
            <td>${i.owner?`<span class="avatar" style="width:22px;height:22px;font-size:9.5px;margin-right:8px;">${initials(i.owner)}</span>${esc(i.owner)}`:'<span style="color:var(--text-3)">Unassigned</span>'}</td>
            <td>${progressBar(pr.pct)}<div style="font-size:11px;color:var(--text-3);margin-top:3px;">${pr.done}/${pr.steps} steps · ${pr.msDone}/${pr.ms} milestones${late?` · <span style="color:var(--brick);">${late} overdue</span>`:''}</div></td>
            <td style="font-size:12px;">${nm?`<b>${esc(nm.title)}</b><div style="color:${nm.due&&nm.due<today?'var(--brick)':'var(--text-3)'};">${nm.due?fmtDate(nm.due):'no date'}${nm.owner?' · '+esc(nm.owner):''}</div>`:'<span style="color:var(--text-3)">—</span>'}</td>
            <td><span class="pill" style="background:transparent;border:1px solid ${initiativeStatusColor(i.status)};color:${initiativeStatusColor(i.status)};"><span class="pill-dot" style="background:currentColor"></span>${esc(i.status||'Not Started')}</span></td>
          </tr>`;
        }).join('') : `<tr><td colspan="6" style="padding:0;border:none;">${emptyState('initiatives','No matches','Try adjusting filters or search.', null, null)}</td></tr>`}
      </tbody>
    </table>
  </div>`;

  return filterBar + body;
}

/* ---------- detail view (everyone) ---------- */
function openInitiativeView(id){
  const i = state.initiatives.find(x=>x.id===id);
  if(!i) return;
  const t = todayISO(), pr = initProgress(i), edit = canEdit();
  const steps = initSteps(i), ms = initMilestones(i).slice().sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
  const notes = initNotes(i).slice().sort((a,b)=>b.ts-a.ts);
  const section = (title, inner) => `<div style="margin-top:18px;"><div style="font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--text-3);font-weight:700;margin-bottom:8px;">${title}</div>${inner}</div>`;
  const dateCell = (d, done) => d ? `<span style="color:${!done && d<t?'var(--brick)':'var(--text-2)'};">${fmtDate(d)}</span>` : '<span style="color:var(--text-3)">—</span>';
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:900px;max-width:96vw;">
      <div class="modal-head"><div class="modal-title">${esc(i.name)}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body" style="max-height:72vh;overflow:auto;">
        <div style="display:flex;gap:28px;flex-wrap:wrap;font-size:13px;color:var(--text-2);">
          <div><div style="font-size:11px;color:var(--text-3);">Status</div><span style="color:${initiativeStatusColor(i.status)};font-weight:600;">${esc(i.status||'Not Started')}</span></div>
          <div><div style="font-size:11px;color:var(--text-3);">Timeframe</div>${timeframeText(i)}</div>
          <div><div style="font-size:11px;color:var(--text-3);">Lead</div>${esc(i.owner||'Unassigned')}</div>
          <div><div style="font-size:11px;color:var(--text-3);">Team</div>${initTeam(i).map(esc).join(', ')||'—'}</div>
          <div style="min-width:160px;"><div style="font-size:11px;color:var(--text-3);">Progress</div>${progressBar(pr.pct)}</div>
        </div>
        ${i.task?section('Objective', `<div style="font-size:13px;line-height:1.6;white-space:pre-wrap;">${esc(i.task)}</div>`):''}
        ${section('Plan', i.plan?`<div style="font-size:13px;line-height:1.6;white-space:pre-wrap;">${esc(i.plan)}</div>`:'<div style="font-size:13px;color:var(--text-3);">No plan written yet.</div>')}
        ${section(`Steps (${pr.done}/${steps.length} done)`, steps.length?`<table><thead><tr><th>#</th><th>Step</th><th>Responsible</th><th>Start</th><th>Due</th><th>Status</th></tr></thead><tbody>
          ${steps.map((s,n)=>`<tr><td style="color:var(--text-3);">${n+1}</td><td>${esc(s.title)}</td><td>${esc(s.owner||'—')}</td><td>${dateCell(s.start, true)}</td><td>${dateCell(s.due, s.status==='Done')}</td>
            <td>${edit?`<select class="select" onchange="setStepStatus('${i.id}','${s.id}',this.value)" style="color:${stepStatusColor(s.status)};" aria-label="Status of ${esc(s.title)}">${STEP_STATUSES.map(x=>`<option ${(s.status||'Not Started')===x?'selected':''}>${x}</option>`).join('')}</select>`:`<span style="color:${stepStatusColor(s.status)};font-weight:600;">${esc(s.status||'Not Started')}</span>`}</td></tr>`).join('')}
          </tbody></table>`:'<div style="font-size:13px;color:var(--text-3);">No steps yet.</div>')}
        ${section(`Key milestones (${pr.msDone}/${ms.length} reached)`, ms.length?`<table><thead><tr><th>Milestone</th><th>Responsible</th><th>Target date</th><th>Reached</th></tr></thead><tbody>
          ${ms.map(m=>`<tr><td>${m.done?'✓ ':''}${esc(m.title)}</td><td>${esc(m.owner||'—')}</td><td>${dateCell(m.due, m.done)}</td>
            <td>${edit?`<input type="checkbox" ${m.done?'checked':''} onchange="toggleMilestone('${i.id}','${m.id}',this.checked)" aria-label="${esc(m.title)} reached">`:(m.done?'Yes':'No')}</td></tr>`).join('')}
          </tbody></table>`:'<div style="font-size:13px;color:var(--text-3);">No milestones yet.</div>')}
        ${i.notes?section('Background notes', `<div style="font-size:13px;line-height:1.6;white-space:pre-wrap;">${esc(i.notes)}</div>`):''}
        ${section(`Notes (${notes.length})`, `
          ${edit?`<div style="display:flex;gap:8px;align-items:flex-start;margin-bottom:10px;"><textarea id="init-note" aria-label="New note" placeholder="Add a note: an update, a decision, who was contacted, the next step…" style="flex:1;min-height:60px;"></textarea><button class="btn btn-primary btn-sm" onclick="addInitiativeNote('${i.id}')">Save note</button></div>`:''}
          ${notes.length?notes.map(n=>`<div class="activity-item"><span class="activity-dot" style="background:var(--brass)"></span><div style="flex:1;"><div class="activity-text" style="white-space:pre-wrap;">${esc(n.text)}</div><div class="activity-time">${esc(n.author||'')} · ${fmtNoteTime(n.ts)}</div></div>${edit?`<span class="cp-hbtn" title="Delete note" onclick="deleteInitiativeNote('${i.id}','${n.id}')">✕</span>`:''}</div>`).join(''):'<div style="font-size:13px;color:var(--text-3);">No notes yet.</div>'}
        `)}
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="exportInitiativesPDF(['${i.id}'])">Export report</button>
        <button class="btn btn-ghost" onclick="exportInitiativesExcel(['${i.id}'])">Excel</button>
        <button class="btn btn-ghost" onclick="shareInitiative('${i.id}')">✉ Share via Outlook</button>
        ${edit?`<button class="btn btn-primary" onclick="openInitiativeModal('${i.id}')">Edit</button>`:''}
      </div>
    </div>
  </div>`;
}

function saveInitiatives(){ saveKey('bdos:initiatives', state.initiatives); }
function addInitiativeNote(id){
  const el = document.getElementById('init-note'), text = (el && el.value || '').trim();
  if(!text){ showToast('Write the note first'); return; }
  const i = state.initiatives.find(x=>x.id===id); if(!i) return;
  i.notesLog = initNotes(i).concat([{id:uid('note'), ts:Date.now(), author:state.currentUser||'', text}]);
  saveInitiatives();
  logActivity('update', `Note added to <b>${esc(i.name)}</b>`);
  render(); openInitiativeView(id);
  showToast('Note saved');
}
function deleteInitiativeNote(id, noteId){
  const i = state.initiatives.find(x=>x.id===id); if(!i) return;
  if(!confirm('Delete this note?')) return;
  i.notesLog = initNotes(i).filter(n=>n.id!==noteId);
  saveInitiatives();
  logActivity('update', `A note was deleted from <b>${esc(i.name)}</b>`);
  render(); openInitiativeView(id);
}
function setStepStatus(id, stepId, status){
  const i = state.initiatives.find(x=>x.id===id); if(!i) return;
  const s = initSteps(i).find(x=>x.id===stepId); if(!s) return;
  s.status = status;
  saveInitiatives();
  logActivity('update', `<b>${esc(i.name)}</b>: step “${esc(s.title)}” is now ${esc(status)}`);
  render(); openInitiativeView(id);
}
function toggleMilestone(id, msId, done){
  const i = state.initiatives.find(x=>x.id===id); if(!i) return;
  const m = initMilestones(i).find(x=>x.id===msId); if(!m) return;
  m.done = !!done; m.doneDate = done ? todayISO() : '';
  saveInitiatives();
  logActivity('update', `<b>${esc(i.name)}</b>: milestone “${esc(m.title)}” ${done?'reached':'reopened'}`);
  render(); openInitiativeView(id);
}

/* ---------- add / edit (editors) ---------- */
function peopleList(id){ return `<datalist id="${id}">${owners().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`; }
function stepRowHTML(s){
  return `<div class="init-step" data-id="${esc(s.id)}" style="display:grid;grid-template-columns:2.2fr 1.3fr 1fr 1fr 1fr auto;gap:6px;margin-bottom:6px;">
    <input type="text" class="st-title" value="${esc(s.title||'')}" placeholder="Step" aria-label="Step">
    <input type="text" class="st-owner" value="${esc(s.owner||'')}" placeholder="Responsible" list="init-people" aria-label="Responsible">
    <input type="date" class="st-start" value="${esc(s.start||'')}" aria-label="Start" title="Start">
    <input type="date" class="st-due" value="${esc(s.due||'')}" aria-label="Due" title="Due">
    <select class="input st-status" aria-label="Status">${STEP_STATUSES.map(x=>`<option ${(s.status||'Not Started')===x?'selected':''}>${x}</option>`).join('')}</select>
    <button class="btn btn-ghost btn-sm" type="button" onclick="this.parentElement.remove()" title="Remove step">✕</button>
  </div>`;
}
function milestoneRowHTML(m){
  return `<div class="init-ms" data-id="${esc(m.id)}" data-done-date="${esc(m.doneDate||'')}" style="display:grid;grid-template-columns:2.4fr 1.4fr 1fr auto auto;gap:6px;margin-bottom:6px;align-items:center;">
    <input type="text" class="ms-title" value="${esc(m.title||'')}" placeholder="Milestone" aria-label="Milestone">
    <input type="text" class="ms-owner" value="${esc(m.owner||'')}" placeholder="Responsible" list="init-people" aria-label="Responsible">
    <input type="date" class="ms-due" value="${esc(m.due||'')}" aria-label="Target date" title="Target date">
    <label style="font-size:12px;color:var(--text-2);white-space:nowrap;"><input type="checkbox" class="ms-done" ${m.done?'checked':''}> Reached</label>
    <button class="btn btn-ghost btn-sm" type="button" onclick="this.parentElement.remove()" title="Remove milestone">✕</button>
  </div>`;
}
function addInitStepRow(){ document.getElementById('init-steps').insertAdjacentHTML('beforeend', stepRowHTML({id:uid('step')})); }
function addInitMilestoneRow(){ document.getElementById('init-ms').insertAdjacentHTML('beforeend', milestoneRowHTML({id:uid('ms')})); }

function openInitiativeModal(id){
  const editing = id ? state.initiatives.find(i=>i.id===id) : null;
  const i = editing || {id:uid('init'),name:'',task:'',startDate:'',dueDate:'',owner:'',supporting:'',status:'Not Started',plan:'',notes:'',steps:[],milestones:[],notesLog:[]};
  const steps = initSteps(i).length ? initSteps(i) : (editing ? [] : [{id:uid('step')}]);
  const ms = initMilestones(i).length ? initMilestones(i) : (editing ? [] : [{id:uid('ms')}]);
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:900px;max-width:96vw;">
      <div class="modal-head"><div class="modal-title">${editing?'Edit BD Initiative':'New BD Initiative'}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body" style="max-height:72vh;overflow:auto;">
        ${peopleList('init-people')}
        <div class="field-row">
          <div class="field" style="flex:2;"><label for="i-name">Initiative</label><input type="text" id="i-name" value="${esc(i.name)}" placeholder="e.g. Banking Sector Initiative"></div>
          <div class="field"><label for="i-status">Status</label><select class="input" id="i-status">
            ${INITIATIVE_STATUSES.map(s=>`<option ${(i.status||'Not Started')===s?'selected':''}>${s}</option>`).join('')}
          </select></div>
        </div>
        <div class="field"><label for="i-task">Objective</label><textarea id="i-task" placeholder="What this initiative should achieve, e.g. win 3 banking clients by Q3">${esc(i.task||'')}</textarea></div>
        <div class="field-row">
          <div class="field"><label for="i-start">Start date</label><input type="date" id="i-start" value="${esc(i.startDate||'')}"></div>
          <div class="field"><label for="i-due">End date</label><input type="date" id="i-due" value="${esc(i.dueDate||'')}"></div>
          <div class="field"><label for="i-owner">Lead</label><input type="text" id="i-owner" value="${esc(i.owner)}" placeholder="Who's driving it" list="init-people"></div>
        </div>
        <div class="field"><label for="i-supporting">Responsible team</label><input type="text" id="i-supporting" value="${esc(i.supporting||'')}" placeholder="Everyone involved, separated by commas" list="init-people"></div>
        <div class="field"><label for="i-plan">Plan</label><textarea id="i-plan" style="min-height:90px;" placeholder="The approach: target list, channels, messages, budget, how success is measured…">${esc(i.plan||'')}</textarea></div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 8px;"><label style="font-weight:600;">Steps</label><button class="btn btn-ghost btn-sm" type="button" onclick="addInitStepRow()">${ICONS.plus} Add step</button></div>
        <div style="display:grid;grid-template-columns:2.2fr 1.3fr 1fr 1fr 1fr auto;gap:6px;font-size:10.5px;color:var(--text-3);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px;"><span>Step</span><span>Responsible</span><span>Start</span><span>Due</span><span>Status</span><span style="width:34px;"></span></div>
        <div id="init-steps">${steps.map(stepRowHTML).join('')}</div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin:14px 0 8px;"><label style="font-weight:600;">Key milestones</label><button class="btn btn-ghost btn-sm" type="button" onclick="addInitMilestoneRow()">${ICONS.plus} Add milestone</button></div>
        <div style="display:grid;grid-template-columns:2.4fr 1.4fr 1fr auto auto;gap:6px;font-size:10.5px;color:var(--text-3);text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px;"><span>Milestone</span><span>Responsible</span><span>Target date</span><span></span><span style="width:34px;"></span></div>
        <div id="init-ms">${ms.map(milestoneRowHTML).join('')}</div>

        <div class="field" style="margin-top:14px;"><label for="i-notes">Background notes</label><textarea id="i-notes" placeholder="Context worth keeping with the initiative">${esc(i.notes||'')}</textarea></div>
        ${editing?'':`<div class="field"><label for="i-firstnote">First note (optional)</label><textarea id="i-firstnote" placeholder="Saved to the notes log with today's date"></textarea></div>`}
        <div class="section-note" style="margin:0;">${editing?'Add dated notes from the initiative view.':'After saving, open the initiative to add dated notes as it moves.'}</div>
      </div>
      <div class="modal-foot">
        ${editing?`<button class="btn btn-danger" onclick="deleteInitiative('${i.id}')">Delete</button>`:''}
        <button class="btn btn-ghost" onclick="${editing?`openInitiativeView('${i.id}')`:'closeModal()'}">Cancel</button>
        <button class="btn btn-primary" onclick="saveInitiative('${i.id}', ${editing?'true':'false'})">${editing?'Save Changes':'Add Initiative'}</button>
      </div>
    </div>
  </div>`;
}
function readInitiativeRows(){
  const steps = [...document.querySelectorAll('#init-steps .init-step')].map(r=>({
    id: r.dataset.id || uid('step'),
    title: r.querySelector('.st-title').value.trim(),
    owner: r.querySelector('.st-owner').value.trim(),
    start: r.querySelector('.st-start').value,
    due: r.querySelector('.st-due').value,
    status: r.querySelector('.st-status').value,
  })).filter(s=>s.title);
  const milestones = [...document.querySelectorAll('#init-ms .init-ms')].map(r=>{
    const done = r.querySelector('.ms-done').checked;
    return {
      id: r.dataset.id || uid('ms'),
      title: r.querySelector('.ms-title').value.trim(),
      owner: r.querySelector('.ms-owner').value.trim(),
      due: r.querySelector('.ms-due').value,
      done, doneDate: done ? (r.dataset.doneDate || todayISO()) : '',
    };
  }).filter(m=>m.title);
  return {steps, milestones};
}
function saveInitiative(id, editing){
  const name = document.getElementById('i-name').value.trim();
  if(!name){ showToast('Initiative name is required'); return; }
  const v = k=>document.getElementById(k).value;
  const {steps, milestones} = readInitiativeRows();
  const startDate = v('i-start'), dueDate = v('i-due');
  if(startDate && dueDate && dueDate < startDate){ showToast('The end date is before the start date'); return; }
  const badStep = steps.find(s=>s.start && s.due && s.due < s.start);
  if(badStep){ showToast(`Step “${badStep.title}” ends before it starts`); return; }
  const prev = editing ? state.initiatives.find(i=>i.id===id) : null;
  const rec = Object.assign({}, prev||{}, {
    id, name,
    task: v('i-task').trim(),
    startDate, dueDate,
    owner: v('i-owner').trim(),
    supporting: v('i-supporting').split(',').map(s=>s.trim()).filter(Boolean).join(', '),
    status: v('i-status'),
    plan: v('i-plan').trim(),
    notes: v('i-notes').trim(),
    steps, milestones,
    notesLog: prev ? initNotes(prev) : [],
  });
  if(!editing){
    const first = (document.getElementById('i-firstnote')||{}).value;
    if(first && first.trim()) rec.notesLog = [{id:uid('note'), ts:Date.now(), author:state.currentUser||'', text:first.trim()}];
  }
  if(editing){
    const idx = state.initiatives.findIndex(i=>i.id===id);
    state.initiatives[idx] = rec;
    logActivity('update', `<b>${esc(name)}</b> initiative updated — now ${esc(rec.status)}`);
  } else {
    state.initiatives.unshift(rec);
    logActivity('create', `<b>${esc(name)}</b> initiative created${rec.owner?` led by <b>${esc(rec.owner)}</b>`:''} with ${steps.length} step${steps.length===1?'':'s'} and ${milestones.length} milestone${milestones.length===1?'':'s'}`);
  }
  saveInitiatives();
  render();
  openInitiativeView(id);
  showToast(editing?'Initiative updated':'Initiative added');
}
function deleteInitiative(id){
  const i = state.initiatives.find(x=>x.id===id);
  if(!confirm(`Delete “${i ? i.name : 'this initiative'}” with its plan, steps, milestones and notes?`)) return;
  state.initiatives = state.initiatives.filter(x=>x.id!==id);
  saveInitiatives();
  if(i) logActivity('update', `<b>${esc(i.name)}</b> initiative was removed`);
  closeModal(); render();
  showToast('Initiative deleted');
}

/* ---------- export ---------- */
const INIT_REPORT_CSS = `*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
body{font-family:'Segoe UI',Arial,sans-serif;color:#1a1a2e;margin:0;padding:32px 40px;font-size:12.5px;line-height:1.5;}
h1{font-size:22px;margin:0 0 4px;color:#2B2D6E;} .sub{color:#6b6f8a;margin-bottom:24px;}
.init{page-break-inside:avoid;border-top:3px solid #6C68D6;padding-top:14px;margin-top:26px;}
.init:first-of-type{margin-top:0;}
h2{font-size:17px;margin:0 0 8px;color:#1a1a2e;}
h3{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#6C68D6;margin:16px 0 6px;}
.meta{display:flex;flex-wrap:wrap;gap:22px;margin-bottom:6px;} .meta div span{display:block;font-size:10px;color:#6b6f8a;text-transform:uppercase;letter-spacing:.06em;}
.bar{height:7px;background:#e6e5f5;border-radius:4px;overflow:hidden;width:180px;margin-top:4px;} .bar i{display:block;height:100%;background:#6C68D6;}
table{width:100%;border-collapse:collapse;margin-top:4px;} th{text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#6b6f8a;border-bottom:1px solid #d9d8ec;padding:5px 6px;}
td{border-bottom:1px solid #eeeef6;padding:6px;vertical-align:top;} .late{color:#c62828;font-weight:600;} .done{color:#2e7d4f;font-weight:600;}
.text{white-space:pre-wrap;} .note{border-left:3px solid #d9d8ec;padding:4px 0 4px 10px;margin:6px 0;} .note small{color:#6b6f8a;}
.foot{margin-top:30px;color:#9a9db5;font-size:10.5px;}
@page{margin:14mm;}`;
function initiativeReportSection(i){
  const t = todayISO(), pr = initProgress(i);
  const d = x => x ? fmtDate(x) : '—';
  const late = (x, done) => x && !done && x < t ? ' class="late"' : '';
  const notes = initNotes(i).slice().sort((a,b)=>a.ts-b.ts);
  return `<div class="init">
    <h2>${esc(i.name)}</h2>
    <div class="meta">
      <div><span>Status</span>${esc(i.status||'Not Started')}</div>
      <div><span>Timeframe</span>${timeframeText(i)}</div>
      <div><span>Lead</span>${esc(i.owner||'Unassigned')}</div>
      <div><span>Team</span>${initTeam(i).map(esc).join(', ')||'—'}</div>
      <div><span>Progress</span>${pr.pct}% · ${pr.done}/${pr.steps} steps · ${pr.msDone}/${pr.ms} milestones<div class="bar"><i style="width:${pr.pct}%"></i></div></div>
    </div>
    ${i.task?`<h3>Objective</h3><div class="text">${esc(i.task)}</div>`:''}
    ${i.plan?`<h3>Plan</h3><div class="text">${esc(i.plan)}</div>`:''}
    ${initSteps(i).length?`<h3>Steps</h3><table><thead><tr><th>#</th><th>Step</th><th>Responsible</th><th>Start</th><th>Due</th><th>Status</th></tr></thead><tbody>
      ${initSteps(i).map((s,n)=>`<tr><td>${n+1}</td><td>${esc(s.title)}</td><td>${esc(s.owner||'—')}</td><td>${d(s.start)}</td><td${late(s.due, s.status==='Done')}>${d(s.due)}</td><td${s.status==='Done'?' class="done"':''}>${esc(s.status||'Not Started')}</td></tr>`).join('')}
    </tbody></table>`:''}
    ${initMilestones(i).length?`<h3>Key milestones</h3><table><thead><tr><th>Milestone</th><th>Responsible</th><th>Target date</th><th>Reached</th></tr></thead><tbody>
      ${initMilestones(i).slice().sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')).map(m=>`<tr><td>${esc(m.title)}</td><td>${esc(m.owner||'—')}</td><td${late(m.due, m.done)}>${d(m.due)}</td><td${m.done?' class="done"':''}>${m.done?'Yes'+(m.doneDate?' ('+fmtDate(m.doneDate)+')':''):'Not yet'}</td></tr>`).join('')}
    </tbody></table>`:''}
    ${i.notes?`<h3>Background notes</h3><div class="text">${esc(i.notes)}</div>`:''}
    ${notes.length?`<h3>Notes</h3>${notes.map(n=>`<div class="note"><div class="text">${esc(n.text)}</div><small>${esc(n.author||'')} · ${fmtNoteTime(n.ts)}</small></div>`).join('')}`:''}
  </div>`;
}
function buildInitiativesReportHTML(ids){
  const list = ids.map(id=>state.initiatives.find(i=>i.id===id)).filter(Boolean);
  const title = list.length===1 ? `${list[0].name} — Initiative Report` : 'BD Initiatives Report';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${INIT_REPORT_CSS}</style></head><body>
    <h1>${esc(title)}</h1>
    <div class="sub">The Board Consulting · Business Development · ${fmtDate(todayISO())}${list.length>1?` · ${list.length} initiatives`:''}</div>
    ${list.map(initiativeReportSection).join('')}
    <div class="foot">Exported from BDOS by ${esc(state.currentUser||'')}.</div>
  </body></html>`;
}
function exportInitiativesPDF(ids){
  if(!ids.length){ showToast('No initiatives to export'); return; }
  const html = buildInitiativesReportHTML(ids);
  const name = ids.length===1 ? (state.initiatives.find(i=>i.id===ids[0])||{}).name : 'BD Initiatives';
  let win = null; try{ win = window.open('', '_blank'); }catch(e){ win = null; }
  if(!win){
    bdosSaveFile(`${String(name).replace(/[^a-z0-9]+/gi,'_')}_Report.html`, html).then(ok=>{ if(ok) showToast('Saved a print-ready file — open it and choose Print → Save as PDF'); });
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(()=>{ win.print(); }, 350);
}
function exportInitiativesExcel(ids){
  const list = ids.map(id=>state.initiatives.find(i=>i.id===id)).filter(Boolean);
  if(!list.length){ showToast('No initiatives to export'); return; }
  const wb = XLSX.utils.book_new();
  const sheet = (rows, name) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length?rows:[{}]), name);
  sheet(list.map(i=>{ const pr = initProgress(i); return {Initiative:i.name, Status:i.status||'Not Started', Objective:i.task||'', Lead:i.owner||'', Team:initTeam(i).join(', '), Start:i.startDate||'', End:i.dueDate||'', 'Progress %':pr.pct, 'Steps done':`${pr.done}/${pr.steps}`, 'Milestones reached':`${pr.msDone}/${pr.ms}`, Plan:i.plan||'', 'Background notes':i.notes||''}; }), 'Initiatives');
  sheet(list.flatMap(i=>initSteps(i).map((s,n)=>({Initiative:i.name, '#':n+1, Step:s.title, Responsible:s.owner||'', Start:s.start||'', Due:s.due||'', Status:s.status||'Not Started'}))), 'Steps');
  sheet(list.flatMap(i=>initMilestones(i).map(m=>({Initiative:i.name, Milestone:m.title, Responsible:m.owner||'', 'Target date':m.due||'', Reached:m.done?'Yes':'No', 'Reached on':m.doneDate||''}))), 'Milestones');
  sheet(list.flatMap(i=>initNotes(i).map(n=>({Initiative:i.name, Date:new Date(n.ts).toISOString().slice(0,16).replace('T',' '), Author:n.author||'', Note:n.text}))), 'Notes');
  const out = XLSX.write(wb, {bookType:'xlsx', type:'array'});
  const name = list.length===1 ? list[0].name : 'BD Initiatives';
  bdosSaveFile(`${String(name).replace(/[^a-z0-9]+/gi,'_')}_${todayISO()}.xlsx`, new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
}
function shareInitiative(id){
  const i = state.initiatives.find(x=>x.id===id); if(!i) return;
  const people = [i.owner].concat(initTeam(i), initSteps(i).map(s=>s.owner), initMilestones(i).map(m=>m.owner)).filter(Boolean);
  const emails = [...new Set(people.map(teamEmail).filter(Boolean))];
  const missing = [...new Set(people.filter(p=>!teamEmail(p)))];
  const pr = initProgress(i), nm = nextMilestone(i), t = todayISO();
  const open = initSteps(i).filter(s=>s.status!=='Done');
  const body = [
    `Hi all,`, '',
    `Update on ${i.name} (${i.status||'Not Started'}, ${pr.pct}% done).`,
    `Timeframe: ${timeframeText(i)} · Lead: ${i.owner||'unassigned'}`,
    i.task ? `Objective: ${i.task}` : '',
    nm ? `Next milestone: ${nm.title}${nm.due?' — '+fmtDate(nm.due):''}${nm.owner?' ('+nm.owner+')':''}` : '',
    open.length ? `\nOpen steps:\n${open.map(s=>`• ${s.title} — ${s.owner||'unassigned'}${s.due?', due '+fmtDate(s.due)+(s.due<t?' (overdue)':''):''}`).join('\n')}` : '',
    `\nOpen BDOS for the full plan and notes: ${bdosLink()}`, '', state.currentUser||'',
  ].filter(x=>x!=='').join('\n');
  openShareModal({to:emails, cc:[], missing, subject:`Initiative update: ${i.name}`, body});
}
