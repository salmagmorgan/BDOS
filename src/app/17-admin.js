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
  <div class="panel" style="max-width:640px;">
    <div class="panel-head"><div><div class="panel-title">Import Year Data</div><div class="panel-title-sm">Upload an Excel file of opportunities for a given year — they'll be added to the pipeline, proposal library, and every dashboard/analytics view for that year</div></div></div>
    <div class="field-row">
      <div class="field"><label>Year</label><input type="number" id="import-year" value="${CURRENT_YEAR()}" placeholder="e.g. 2025"></div>
      <div class="field"><label>Excel File (.xlsx)</label><input type="file" id="import-file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></div>
    </div>
    <button class="btn btn-primary btn-sm" onclick="importYearExcel()">${ICONS.plus} Import</button>
    <div id="import-results" style="${state.lastImportMessage?'display:block;':'display:none;'}margin-top:12px;font-size:12.5px;">${state.lastImportMessage||''}</div>
    <div class="hairline"></div>
    <div class="section-note" style="margin-bottom:0;">
      Recognized column headers (case-insensitive, other names are also matched loosely): <b>Proposal Name</b> (or Opportunity/Name), <b>Client</b>, <b>Sector</b> (or Category/Industry), <b>Department</b> (or Service Line — Consulting / Pulse / Cross-Practice), <b>Status</b> (Commissioned/Won, Lost, or blank for Submitted), <b>Value EGP</b> (or Value $), <b>Responsible Person</b> (or Owner), and <b>Month</b>. If your workbook has separate sheets named "Consulting" and "Pulse," the department is inferred from the sheet name automatically.
    </div>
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
async function importYearExcel(){
  const resultsEl = document.getElementById('import-results');
  const year = Number(document.getElementById('import-year').value);
  const file = document.getElementById('import-file').files[0];
  resultsEl.style.display = 'block';
  if(!year || year < 2000 || year > 2100){ resultsEl.innerHTML = `<span style="color:var(--brick)">Enter a valid year.</span>`; return; }
  if(!file){ resultsEl.innerHTML = `<span style="color:var(--brick)">Choose an Excel file first.</span>`; return; }
  if(typeof XLSX === 'undefined'){ resultsEl.innerHTML = `<span style="color:var(--brick)">The Excel reader didn't load — check your internet connection and try again.</span>`; return; }
  resultsEl.innerHTML = 'Reading file…';
  try{
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, {type:'array'});
    const MONTHS = {january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12,
      jan:1,feb:2,mar:3,apr:4,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
    let totalRows = 0, skipped = 0;
    const newOpps = [];
    const newProps = [];
    wb.SheetNames.forEach(sheetName=>{
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], {defval:''});
      const sheetDept = /pulse/i.test(sheetName) && /consult/i.test(sheetName) ? 'Cross-Practice' : /pulse/i.test(sheetName) ? 'Pulse' : /consult/i.test(sheetName) ? 'Consulting' : null;
      rows.forEach(row=>{
        totalRows++;
        const norm = {};
        Object.keys(row).forEach(k=>{ norm[String(k).trim().toLowerCase()] = row[k]; });
        const getField = (...names)=>{
          for(const n of names){ if(norm[n]!==undefined && String(norm[n]).trim()!=='') return norm[n]; }
          for(const key of Object.keys(norm)){
            for(const n of names){ if(key.includes(n) && String(norm[key]).trim()!=='') return norm[key]; }
          }
          return '';
        };
        const name = String(getField('proposal name','opportunity','name','project')).trim();
        if(!name){ skipped++; return; }
        const client = String(getField('client','company')).trim();
        const sector = String(getField('sector','category','industry')).trim() || 'Other';
        let dept = String(getField('department','service line','serviceline')).trim();
        if(!dept) dept = sheetDept || 'Consulting';
        else if(/pulse/i.test(dept) && /consult/i.test(dept)) dept = 'Cross-Practice';
        else if(/pulse/i.test(dept)) dept = 'Pulse';
        else if(/cross/i.test(dept)) dept = 'Cross-Practice';
        else if(/consult/i.test(dept)) dept = 'Consulting';
        else dept = sheetDept || 'Consulting';
        const statusRaw = String(getField('status','stage','outcome')).trim().toLowerCase();
        let stage = 'Submitted';
        if(/won|commission/.test(statusRaw)) stage='Won';
        else if(/lost/.test(statusRaw)) stage='Lost';
        let value = Number(String(getField('value egp','egp value','value')).replace(/[^0-9.-]/g,''))||0;
        if(!value){ value = Number(String(getField('value $','value usd','usd value')).replace(/[^0-9.-]/g,''))||0; }
        const owner = String(getField('responsible person','owner','lead','responsible')).trim();
        const monthRaw = String(getField('month','date')).trim().toLowerCase();
        let mm = '01';
        if(MONTHS[monthRaw]) mm = String(MONTHS[monthRaw]).padStart(2,'0');
        else { const mNum = parseInt(monthRaw,10); if(mNum>=1 && mNum<=12) mm = String(mNum).padStart(2,'0'); }
        const dateStr = `${year}-${mm}-01`;
        const oppId = uid('opp');
        newOpps.push({
          id: oppId, name, client, sector, serviceLine: dept, stage, value, valueUSD:0, executionFees:0,
          country:'EGY', contractStatus:'', probability: stage==='Won'?100:stage==='Lost'?0:STAGE_PROB['Submitted'],
          owner, createdDate: dateStr, expectedCloseDate: dateStr, notes: `Imported from ${esc(file.name)} (sheet: ${esc(sheetName)}).`
        });
        newProps.push({
          id: uid('prop'), opportunityId: oppId, title: name, client, sector, serviceLine: dept,
          outcome: stage, submittedDate: dateStr, team: owner, tags: [dept].filter(Boolean),
          summary: '', winLossReason: '', link: ''
        });
      });
    });
    if(!newOpps.length){
      resultsEl.innerHTML = `<span style="color:var(--brick)">No usable rows found — make sure a column like "Proposal Name" or "Opportunity" has a value in each row.</span>`;
      return;
    }
    state.opportunities = state.opportunities.concat(newOpps);
    state.proposals = state.proposals.concat(newProps);
    await saveKey('bdos:opportunities', state.opportunities);
    await saveKey('bdos:proposals', state.proposals);
    logActivity('create', `Imported <b>${newOpps.length}</b> opportunities for <b>${year}</b> from ${esc(file.name)}`);
    state.lastImportMessage = `<span style="color:var(--teal)">Imported ${newOpps.length} of ${totalRows} rows into ${year}.</span>${skipped?` ${skipped} row${skipped===1?'':'s'} skipped (no name found).`:''}`;
    resultsEl.innerHTML = state.lastImportMessage;
    document.getElementById('import-file').value = '';
    render();
    showToast(`Imported ${newOpps.length} records for ${year}`);
  }catch(e){
    resultsEl.innerHTML = `<span style="color:var(--brick)">Couldn't read that file: ${esc(e.message||'unknown error')}</span>`;
  }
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
