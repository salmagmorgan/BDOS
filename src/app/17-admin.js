/* ===================== ADMINISTRATION: SETTINGS ===================== */
function renderSettings(){
  return `
  <div class="panel" style="max-width:640px;">
    <div class="panel-head"><div><div class="panel-title">High-Potential Threshold</div><div class="panel-title-sm">Pending proposals at or above this value are flagged as high-potential across the app</div></div></div>
    <div class="field-row" style="align-items:flex-end;">
      <div class="field" style="flex:1;"><label>Threshold (EGP)</label><input type="number" id="set-threshold" value="${state.highPotentialThreshold||1000000}"></div>
      <button class="btn btn-primary" style="margin-bottom:1px;" onclick="saveHighPotentialThreshold()">Save</button>
    </div>
  </div>

  <div class="panel" style="max-width:640px;">
    <div class="panel-head"><div><div class="panel-title">Executive Center</div><div class="panel-title-sm">What everyone sees on the first page</div></div></div>
    <label style="display:flex;gap:10px;align-items:center;font-size:13px;text-transform:none;letter-spacing:0;color:var(--text-1);">
      <input type="checkbox" id="set-show-target" ${showCompanyTarget()?'checked':''} onchange="setShowCompanyTarget(this.checked)"> Show the Company Target (the target panel and the target in the summary banner)
    </label>
    <div class="section-note" style="margin:10px 0 0 0;">Hidden for now. The targets stay saved and keep driving Reports and Forecast; only the Executive Center stops showing them.</div>
  </div>

  <div class="panel" style="max-width:640px;">
    <div class="panel-head"><div><div class="panel-title">Win Probability Bands</div><div class="panel-title-sm">Fixed mapping used by the manual High / Medium / Low potential selector</div></div></div>
    <div style="display:flex;gap:24px;">
      ${Object.entries(PROB_LEVELS).map(([label,val])=>`<div><div style="font-family:var(--font-display);font-size:20px;color:var(--parchment);">${val}%</div><div style="font-size:11px;color:var(--text-3);">${label}</div></div>`).join('')}
    </div>
    <div class="section-note" style="margin-top:12px;margin-bottom:0;">These power the weighted-pipeline calculation and are fixed for consistency across the workspace.</div>
  </div>

  <div class="panel" style="max-width:640px;">
    <div class="panel-head"><div><div class="panel-title">Attachments</div><div class="panel-title-sm">Storage limit for proposal PDF uploads</div></div></div>
    <div style="font-size:13px;color:var(--text-2);">Max file size: <b style="color:var(--text-1);">${(MAX_ATTACHMENT_BYTES/1024/1024).toFixed(0)}MB</b> per PDF, stored in the shared workspace database.</div>
  </div>

  <div class="panel" style="max-width:640px;">
    <div class="panel-head"><div><div class="panel-title">Active Year</div><div class="panel-title-sm">Currently tracking ${CURRENT_YEAR()} across the Executive Center, Pipeline, and Analytics</div></div></div>
    <button class="btn btn-ghost btn-sm" onclick="openTargetModal()">Edit ${CURRENT_YEAR()} Target →</button>
  </div>
  ${copilotSettingsHTML()}`;
}
function saveHighPotentialThreshold(){
  const val = Number(document.getElementById('set-threshold').value)||1000000;
  state.highPotentialThreshold = val;
  saveKey('bdos:highPotentialThreshold', val);
  logActivity('update', `High-potential threshold set to <b>${fmtMoney(val)}</b>`);
  render();
  showToast('Threshold saved');
}

/* ===================== ADMINISTRATION: DATA MANAGEMENT ===================== */
function renderDataManagement(){
  const counts = [
    {label:'Opportunities (all years)', n: state.opportunities.length},
    {label:'Opportunities ('+CURRENT_YEAR()+')', n: currentYearOpps().length},
    {label:'Proposals (all years)', n: state.proposals.length},
    {label:'Team Members', n: state.team.length},
    {label:'Contacts', n: state.contacts.length},
    {label:'BD Initiatives', n: state.initiatives.length},
    {label:'BD Updates Meetings', n: (state.meetings||[]).length},
    {label:'Proposals in Preparation', n: (state.prepItems||[]).length},
    {label:'Manual Inputs ('+CURRENT_YEAR()+')', n: currentYearManualInputs().length},
    {label:'Reports Generated', n: state.reports.length},
    {label:'Activity Log Entries', n: state.activity.length},
  ];
  const reportsSorted = state.reports.slice().sort((a,b)=>(b.createdDate||'').localeCompare(a.createdDate||''));
  return `
  <div class="kpi-row" style="grid-template-columns:repeat(3,1fr);margin-bottom:22px;">
    ${counts.map(c=>`<div class="kpi-card"><div class="kpi-label">${esc(c.label)}</div><div class="kpi-value">${c.n}</div></div>`).join('')}
  </div>
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Update from the proposal tracker</div><div class="panel-title-sm">Bring a year in line with the TBC proposal tracker (Proposal_Tracking.xlsx)</div></div></div>
    <div class="field-row" style="max-width:720px;">
      <div class="field" style="flex:0 0 140px;"><label for="import-year">Year</label><input type="number" id="import-year" value="${state.trackerYear||CURRENT_YEAR()}" placeholder="e.g. 2026"></div>
      <div class="field"><label for="import-file">Tracker file (.xlsx)</label><input type="file" id="import-file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></div>
    </div>
    <button class="btn btn-primary btn-sm" onclick="previewTrackerUpdate()">Preview changes</button>
    <div id="import-results" style="margin-top:14px;">${state.trackerPlan ? trackerPlanHTML(state.trackerPlan) : (state.lastImportMessage||'')}</div>
    <div class="section-note" style="margin:12px 0 0 0;">Reads the year's sheets (for example <b>2026 Consulting</b> and <b>2026 Pulse</b>). Each row is matched to the proposal already in BDOS by name, client and month. Only what the tracker records is updated: status, fees, department and splits, owner, client, industry, country, contract status and month. Notes, fee phasing, attachments, and links from meetings and initiatives stay. Nothing changes until you press Apply.</div>
  </div>
  <div class="panel" style="padding:0;">
    <div class="panel-head" style="padding:20px 20px 0 20px;"><div><div class="panel-title">Report Library</div><div class="panel-title-sm">Every report generated from Reports Center, in one place</div></div>
      <button class="btn btn-ghost btn-sm" onclick="setView('reports')">Open Reports Center →</button>
    </div>
    ${reportsSorted.length ? `<table>
      <thead><tr><th>Report</th><th>Type</th><th>Period</th><th>Created</th><th></th></tr></thead>
      <tbody>
        ${reportsSorted.map(r=>`<tr class="row" onclick="openReportEditor('${r.id}')">
          <td><b>${esc(r.title)}</b></td>
          <td><span class="pill pill-neutral">${esc(reportTypeLabel(r))}</span></td>
          <td>${esc(String(reportPeriodLabel(r)))}</td>
          <td>${fmtDate(r.createdDate)}</td>
          <td style="text-align:right;white-space:nowrap;" onclick="event.stopPropagation();">
            <button class="btn btn-ghost btn-sm" onclick="openExportChoiceModal('${r.id}')">Export</button>
            <button class="btn btn-ghost btn-sm" onclick="deleteReport('${r.id}')">Delete</button>
          </td>
        </tr>`).join('')}
      </tbody>
    </table>` : `<div class="empty" style="padding:20px 10px;"><div class="empty-sub">No reports generated yet — head to Reports Center to build your first one.</div></div>`}
  </div>
  <div class="panel" style="max-width:640px;">
    <div class="panel-head"><div><div class="panel-title">Export Workspace</div><div class="panel-title-sm">Download every record in this workspace as a single JSON file</div></div></div>
    <button class="btn btn-primary btn-sm" onclick="exportAllData()">${ICONS.plus} Export All Data (JSON)</button>
    <div class="section-note" style="margin-top:12px;margin-bottom:0;">Useful as a backup, or to hand off data before a migration. This does not delete or change anything in the workspace.</div>
  </div>`;
}
/* ---------- update a year from the proposal tracker ---------- */
async function previewTrackerUpdate(){
  const out = document.getElementById('import-results');
  const year = Number(document.getElementById('import-year').value);
  const file = document.getElementById('import-file').files[0];
  state.trackerPlan = null;
  if(!year || year < 2000 || year > 2100){ out.innerHTML = `<span style="color:var(--brick)">Enter a valid year.</span>`; return; }
  if(!file){ out.innerHTML = `<span style="color:var(--brick)">Choose the tracker file first.</span>`; return; }
  out.innerHTML = 'Reading the file…';
  try{
    const wb = XLSX.read(await file.arrayBuffer(), {type:'array'});
    const T = window.bdosTracker;
    const names = T.trackerSheets(wb.SheetNames, year);
    if(!names.length){ out.innerHTML = `<span style="color:var(--brick)">No sheets for ${year} in this file. Expected names like “${year} Consulting” and “${year} Pulse”; found: ${wb.SheetNames.map(esc).join(', ')}.</span>`; return; }
    const sheets = Object.fromEntries(names.map(n=>[n, XLSX.utils.sheet_to_json(wb.Sheets[n], {header:1, defval:''})]));
    const {records, skipped} = T.parseTracker(sheets, year, {teamNames: state.team.map(t=>t.name), otherNames: state.opportunities.map(o=>o.owner)});
    if(!records.length){ out.innerHTML = `<span style="color:var(--brick)">The ${names.map(esc).join(' and ')} sheet${names.length>1?'s have':' has'} no proposal rows.</span>`; return; }
    const plan = T.planTrackerSync(state.opportunities, records, year);
    state.trackerPlan = Object.assign(plan, {year, file:file.name, sheets:names, rows:records.length, skipped});
    state.trackerYear = year;
    out.innerHTML = trackerPlanHTML(state.trackerPlan);
  }catch(e){
    console.error(e);
    out.innerHTML = `<span style="color:var(--brick)">Couldn't read that file: ${esc(e.message||'unknown error')}</span>`;
  }
}
function trackerPlanHTML(plan){
  const fv = (f, v) => f==='stage' ? stageLabel(v) : undoVal(f, v);
  const label = f => ({stage:'Status', owner:'Owner', serviceLine:'Department', consultingSplitValue:'Consulting share', pulseSplitValue:'Pulse share', createdDate:'Month', expectedCloseDate:'Expected close'})[f] || UNDO_FIELD[f] || f;
  const changeRows = plan.changes.map(c=>c.fields.filter(f=>f.field!=='expectedCloseDate').map((f,i)=>`<tr>
    ${i===0?`<td rowspan="${c.fields.filter(x=>x.field!=='expectedCloseDate').length}"><b>${esc(c.opp.name)}</b><div style="color:var(--text-3);font-size:11px;">${esc(c.opp.client||'')}</div></td>`:''}
    <td>${esc(label(f.field))}</td><td style="color:var(--text-3);">${esc(fv(f.field, f.from))}</td><td><b>${esc(fv(f.field, f.to))}</b></td></tr>`).join('')).join('');
  const editable = canEdit();
  return `<div style="font-size:13px;color:var(--text-2);margin-bottom:10px;">
      <b style="color:var(--text-1);">${esc(plan.file)}</b> · ${plan.sheets.map(esc).join(' + ')} · ${plan.rows} rows for ${plan.year}
    </div>
    <div class="kpi-row" style="grid-template-columns:repeat(4,1fr);margin-bottom:14px;">
      <div class="kpi-card"><div class="kpi-label">Already up to date</div><div class="kpi-value">${plan.unchanged}</div></div>
      <div class="kpi-card"><div class="kpi-label">Will be updated</div><div class="kpi-value">${plan.changes.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">New proposals</div><div class="kpi-value">${plan.adds.length}</div></div>
      <div class="kpi-card"><div class="kpi-label">In BDOS, not in the tracker</div><div class="kpi-value">${plan.missing.length}</div></div>
    </div>
    ${plan.skipped.length?`<div class="section-note" style="margin:0 0 10px 0;">${plan.skipped.length} row${plan.skipped.length===1?'':'s'} had no month and were dated January: ${plan.skipped.map(s=>esc(s.name)).join(', ')}.</div>`:''}
    ${plan.changes.length?`<div style="font-weight:600;margin:6px 0;">Changes</div><div style="max-height:320px;overflow:auto;border:1px solid var(--line);border-radius:10px;"><table><thead><tr><th>Proposal</th><th>Field</th><th>In BDOS now</th><th>From the tracker</th></tr></thead><tbody>${changeRows}</tbody></table></div>`:''}
    ${plan.adds.length?`<div style="font-weight:600;margin:14px 0 6px;">New proposals</div><div style="max-height:260px;overflow:auto;border:1px solid var(--line);border-radius:10px;"><table><thead><tr><th>Proposal</th><th>Client</th><th>Month</th><th>Fee</th><th>Status</th><th>Owner</th></tr></thead><tbody>
      ${plan.adds.map(r=>`<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.client||'—')}</td><td>${esc(monthLabel(r.createdDate))}</td><td style="font-family:var(--font-mono);">${r.value?fmtMoney(r.value):r.valueUSD?'$'+Math.round(r.valueUSD).toLocaleString('en-US'):'—'}</td><td>${esc(stageLabel(r.stage))}</td><td>${esc(r.owner||'—')}</td></tr>`).join('')}
    </tbody></table></div>`:''}
    ${plan.missing.length?`<div style="font-weight:600;margin:14px 0 6px;">In BDOS for ${plan.year} but not in the tracker</div>
      <div class="section-note" style="margin:0 0 6px 0;">These may have been added in BDOS after the tracker was saved. They are kept unless you tick the box.</div>
      <div style="max-height:200px;overflow:auto;border:1px solid var(--line);border-radius:10px;padding:6px 12px;font-size:13px;">${plan.missing.map(o=>`<div>${esc(o.name)} <span style="color:var(--text-3);">— ${esc(o.client||'')} · ${esc(stageLabel(o.stage))}</span></div>`).join('')}</div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px;text-transform:none;letter-spacing:0;color:var(--text-1);"><input type="checkbox" id="tracker-remove-missing"> Remove these ${plan.missing.length} from BDOS</label>`:''}
    <div style="display:flex;gap:8px;margin-top:14px;">
      ${editable && (plan.changes.length || plan.adds.length || plan.missing.length) ? `<button class="btn btn-primary btn-sm" onclick="applyTrackerUpdate()">Apply ${plan.changes.length+plan.adds.length} change${plan.changes.length+plan.adds.length===1?'':'s'}</button>` : ''}
      ${!plan.changes.length && !plan.adds.length && !plan.missing.length ? `<span style="color:var(--teal);font-size:13px;">BDOS already matches the tracker for ${plan.year}.</span>` : ''}
      <button class="btn btn-ghost btn-sm" onclick="state.trackerPlan=null; render();">Cancel</button>
    </div>`;
}
async function applyTrackerUpdate(){
  const plan = state.trackerPlan; if(!plan) return;
  const removeMissing = !!(document.getElementById('tracker-remove-missing')||{}).checked;
  if(removeMissing && !confirm(`Remove ${plan.missing.length} proposal${plan.missing.length===1?'':'s'} for ${plan.year} that are not in the tracker? Their notes and attachments go too.`)) return;
  const res = window.bdosTracker.applyTrackerSync({opportunities: state.opportunities, proposals: state.proposals}, plan, {removeMissing, newId: uid, sourceName: plan.file});
  state.opportunities = res.opportunities;
  state.proposals = res.proposals;
  await saveKey('bdos:opportunities', state.opportunities);
  await saveKey('bdos:proposals', state.proposals);
  const parts = [`${plan.changes.length} updated`, `${plan.adds.length} added`].concat(res.removed ? [`${res.removed} removed`] : []);
  logActivity('update', `<b>${plan.year}</b> brought in line with the proposal tracker (${esc(plan.file)}): ${parts.join(', ')}`);
  state.trackerPlan = null;
  state.lastImportMessage = `<span style="color:var(--teal)">${plan.year} now matches ${esc(plan.file)}: ${parts.join(', ')}.</span>`;
  render();
  showToast(`${plan.year} updated from the tracker: ${parts.join(', ')}`);
}
function exportAllData(){
  const payload = {
    exportedAt: new Date().toISOString(),
    activeYear: state.activeYear,
    yearTargets: state.yearTargets,
    opportunities: state.opportunities,
    proposals: state.proposals,
    team: state.team,
    contacts: state.contacts,
    initiatives: state.initiatives,
    meetings: state.meetings,
    prepItems: state.prepItems,
    manualInputs: state.manualInputs,
    activity: state.activity,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
  bdosSaveFile(`bdos-export-${new Date().toISOString().slice(0,10)}.json`, blob).then(ok=>{
    if(ok){ logActivity('update', 'Full workspace data was exported'); showToast('Export saved'); }
  });
}

/* ===================== ADMINISTRATION: AUDIT TRAIL ===================== */
function setAuditUser(v){ state.auditUser = v; render(); }
function filteredActivity(){
  let list = state.activity.slice();
  const who = state.auditUser || '';
  if(who==='__none') list = list.filter(a=>!a.user);
  else if(who) list = list.filter(a=>a.user===who);
  if(state.search.trim()){
    const q = state.search.toLowerCase();
    list = list.filter(a=> matchQ(((a.text||'').replace(/<[^>]*>/g,'')+' '+(a.user||'')+' '+(a.type||'')).toLowerCase(), searchTokens(q)));
  }
  return list;
}
function renderAuditTrail(){
  if(!state.activity.length){
    return emptyState('audit','No activity recorded yet','Every change made across the workspace — proposals, team updates, targets, stage changes — will appear here as it happens, with the name of the person who made it.', null, null);
  }
  const list = filteredActivity();
  const counts = {};
  state.activity.forEach(a=>{ const k=a.user||'__none'; counts[k]=(counts[k]||0)+1; });
  const people = Object.keys(counts).filter(k=>k!=='__none').sort((x,y)=>counts[y]-counts[x]);
  const who = state.auditUser || '';
  const filterBar = `<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;flex-wrap:wrap;">
    <select class="select" onchange="setAuditUser(this.value)">
      <option value="" ${!who?'selected':''}>Everyone</option>
      ${people.map(p=>`<option value="${esc(p)}" ${who===p?'selected':''}>${esc(p)} (${counts[p]})</option>`).join('')}
      ${counts['__none']?`<option value="__none" ${who==='__none'?'selected':''}>No name recorded (${counts['__none']})</option>`:''}
    </select>
    <div style="font-size:12px;color:var(--text-3);">${list.length} of ${state.activity.length} entries</div>
  </div>`;
  const body = list.length ? `<div class="panel">
    ${list.map(a=>`
      <div class="activity-item">
        <span class="activity-dot" style="background:${activityColor(a.type)}"></span>
        <div>
          <div class="activity-text">${a.text}</div>
          <div class="activity-time">${new Date(a.ts).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})} · ${a.user?`by <b style="color:var(--text-2);">${esc(a.user)}</b>`:'<span style="opacity:0.7;">no name recorded</span>'}${a.undone?` · <span style="color:var(--amber);">undone ${new Date(a.undone.ts).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</span>`:''}</div>
          ${undoSummary(a)?`<div class="activity-time" style="margin-top:3px;font-style:italic;">${esc(undoSummary(a))}</div>`:''}
        </div>
        <div style="margin-left:auto;padding-left:14px;flex-shrink:0;align-self:center;">${undoCell(a)}</div>
      </div>
    `).join('')}
  </div>` : emptyState('audit','No matches','Try a different person or search term.', null, null);
  return filterBar + body;
}
