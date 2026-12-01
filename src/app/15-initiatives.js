/* ===================== BD INITIATIVES ===================== */
const INITIATIVE_STATUSES = ['Not Started','Outreach Sent','Follow-ups','Calls Scheduled','No Show','In Progress','On Hold','Completed'];
function initiativeStatusColor(s){
  const map = {
    'Completed':'var(--teal)', 'No Show':'var(--brick)', 'On Hold':'var(--text-3)',
    'Not Started':'var(--text-3)', 'Outreach Sent':'var(--blue)', 'Follow-ups':'var(--amber)',
    'Calls Scheduled':'var(--blue)', 'In Progress':'var(--brass)'
  };
  return map[s] || 'var(--text-2)';
}
function filteredInitiatives(){
  let list = state.initiatives.slice();
  const f = state.initiativeFilters;
  if(f.status!=='All') list = list.filter(i=>i.status===f.status);
  if(hasSearch()) list = list.filter(i=>searchMatches(hayOf(i)));
  return list.sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
}
function setInitiativeFilter(k,v){ state.initiativeFilters[k]=v; render(); }
function renderInitiatives(){
  if(!state.initiatives.length){
    return emptyState('initiatives','No BD initiatives on record','Track sector pushes and campaigns that sit outside the direct opportunity pipeline — a newsletter push into banking, a cold-outreach sprint into a new vertical, and so on.', 'openInitiativeModal()', 'New Initiative');
  }
  const list = filteredInitiatives();
  const today = new Date().toISOString().slice(0,10);

  const filterBar = `
  <div class="filter-bar">
    <select class="select" onchange="setInitiativeFilter('status',this.value)">
      <option value="All">All Statuses</option>
      ${INITIATIVE_STATUSES.map(s=>`<option ${state.initiativeFilters.status===s?'selected':''}>${s}</option>`).join('')}
    </select>
    <div style="margin-left:auto;font-size:12px;color:var(--text-3);">${list.length} of ${state.initiatives.length} initiatives</div>
    <button class="btn btn-primary btn-sm" onclick="openInitiativeModal()">${ICONS.plus} New Initiative</button>
  </div>`;

  const body = `<div class="panel" style="padding:0;">
    <table>
      <thead><tr><th>Initiative</th><th>Task</th><th>Due Date</th><th>Owner</th><th>Supporting</th><th>Status</th></tr></thead>
      <tbody>
        ${list.length ? list.map(i=>{
          const overdue = i.dueDate && i.dueDate < today && i.status!=='Completed';
          return `<tr class="row" onclick="openInitiativeModal('${i.id}')">
            <td><b>${esc(i.name)}</b></td>
            <td style="color:var(--text-2);max-width:280px;">${esc(i.task||'—')}</td>
            <td style="color:${overdue?'var(--brick)':'var(--text-2)'};">${i.dueDate?fmtDate(i.dueDate):'—'}</td>
            <td>${i.owner?`<span class="avatar" style="width:22px;height:22px;font-size:9.5px;margin-right:8px;">${initials(i.owner)}</span>${esc(i.owner)}`:'<span style="color:var(--text-3)">Unassigned</span>'}</td>
            <td>${i.supporting?`<span class="avatar" style="width:22px;height:22px;font-size:9.5px;margin-right:8px;">${initials(i.supporting)}</span>${esc(i.supporting)}`:'<span style="color:var(--text-3)">—</span>'}</td>
            <td><span class="pill" style="background:transparent;border:1px solid ${initiativeStatusColor(i.status)};color:${initiativeStatusColor(i.status)};"><span class="pill-dot" style="background:currentColor"></span>${esc(i.status||'Not Started')}</span></td>
          </tr>`;
        }).join('') : `<tr><td colspan="6" style="padding:0;border:none;">${emptyState('initiatives','No matches','Try adjusting filters or search.', null, null)}</td></tr>`}
      </tbody>
    </table>
  </div>`;

  return filterBar + body;
}
function openInitiativeModal(id){
  const editing = id ? state.initiatives.find(i=>i.id===id) : null;
  const i = editing || {id:uid('init'),name:'',task:'',dueDate:'',owner:'',supporting:'',status:'Not Started',notes:''};
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal">
      <div class="modal-head"><div class="modal-title">${editing?'Edit BD Initiative':'New BD Initiative'}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="field"><label>Initiative</label><input type="text" id="i-name" value="${esc(i.name)}" placeholder="e.g. Banking Sector Initiative"></div>
        <div class="field"><label>Task</label><textarea id="i-task" placeholder="e.g. Develop a newsletter and reach out to 20 banks">${esc(i.task||'')}</textarea></div>
        <div class="field-row">
          <div class="field"><label>Due Date</label><input type="date" id="i-due" value="${i.dueDate||''}"></div>
          <div class="field"><label>Owner</label><input type="text" id="i-owner" value="${esc(i.owner)}" placeholder="Who's driving it" list="owner-list-init">
            <datalist id="owner-list-init">${owners().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>Supporting Member</label><input type="text" id="i-supporting" value="${esc(i.supporting||'')}" placeholder="Optional — who's helping" list="owner-list-init-2">
            <datalist id="owner-list-init-2">${owners().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
          </div>
          <div class="field"><label>Status</label><select class="input" id="i-status">
            ${INITIATIVE_STATUSES.map(s=>`<option ${(i.status||'Not Started')===s?'selected':''}>${s}</option>`).join('')}
          </select></div>
        </div>
        <div class="field"><label>Notes</label><textarea id="i-notes" placeholder="Follow-up detail, who was contacted, next step...">${esc(i.notes||'')}</textarea></div>
      </div>
      <div class="modal-foot">
        ${editing?`<button class="btn btn-danger" onclick="deleteInitiative('${i.id}')">Delete</button>`:''}
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveInitiative('${i.id}', ${editing?'true':'false'})">${editing?'Save Changes':'Add Initiative'}</button>
      </div>
    </div>
  </div>`;
}
function saveInitiative(id, editing){
  const name = document.getElementById('i-name').value.trim();
  if(!name){ showToast('Initiative name is required'); return; }
  const rec = {
    id, name,
    task: document.getElementById('i-task').value.trim(),
    dueDate: document.getElementById('i-due').value,
    owner: document.getElementById('i-owner').value.trim(),
    supporting: document.getElementById('i-supporting').value.trim(),
    status: document.getElementById('i-status').value,
    notes: document.getElementById('i-notes').value.trim(),
  };
  if(editing){
    const idx = state.initiatives.findIndex(i=>i.id===id);
    state.initiatives[idx] = rec;
    logActivity('update', `<b>${esc(name)}</b> initiative updated — now ${esc(rec.status)}`);
  } else {
    state.initiatives.unshift(rec);
    logActivity('create', `<b>${esc(name)}</b> initiative created${rec.owner?` for <b>${esc(rec.owner)}</b>`:''}${rec.supporting?` with <b>${esc(rec.supporting)}</b> supporting`:''}`);
  }
  saveKey('bdos:initiatives', state.initiatives);
  closeModal(); render();
  showToast(editing?'Initiative updated':'Initiative added');
}
function deleteInitiative(id){
  const i = state.initiatives.find(x=>x.id===id);
  state.initiatives = state.initiatives.filter(x=>x.id!==id);
  saveKey('bdos:initiatives', state.initiatives);
  if(i) logActivity('update', `<b>${esc(i.name)}</b> initiative was removed`);
  closeModal(); render();
  showToast('Initiative deleted');
}
