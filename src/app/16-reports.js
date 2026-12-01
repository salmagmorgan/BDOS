/* ===================== INSIGHTS & REPORTS ===================== */
function oppQuarterYear(o){
  const dateStr = o.expectedCloseDate || o.createdDate;
  if(!dateStr) return null;
  const y = yearOf(dateStr);
  const m = parseInt(String(dateStr).slice(5,7),10);
  if(!y || isNaN(m)) return null;
  return {year:y, quarter:Math.ceil(m/3)};
}
function inMonthRange(o, year, start, end){
  const dateStr = o.expectedCloseDate || o.createdDate;
  if(!dateStr) return false;
  const y = yearOf(dateStr);
  const m = parseInt(String(dateStr).slice(5,7),10);
  return y===year && m>=start && m<=end;
}
function periodMonthRange(type, year, sub){
  if(type==='QBR') return {start:(sub-1)*3+1, end:sub*3, label:`Q${sub} ${year}`, lastLabel:`Q${sub} ${year-1}`};
  if(type==='Half-Year Review') return {start: sub===1?1:7, end: sub===1?6:12, label:`H${sub} ${year}`, lastLabel:`H${sub} ${year-1}`};
  return {start:1, end:12, label:`FY ${year}`, lastLabel:`FY ${year-1}`};
}
function generateReportData(type, year, sub){
  const period = periodMonthRange(type, year, sub);
  const partsFor = yy => state.opportunities.filter(o=>o.stage==='Won').map(o=>{ const v = Number(o.value)||0, val = oppValueInMonths(o, yy, period.start, period.end); return {o, value:val, frac: v ? val/v : 0}; }).filter(x=>x.value>0);
  const wonPeriod = partsFor(year);
  const achievedPeriod = wonPeriod.reduce((s,x)=>s+x.value,0);
  const yt = (state.yearTargets && state.yearTargets[year]) || {total:0,consulting:0,pulse:0};
  const consultingActual = wonPeriod.reduce((s,x)=>s+deptContribution(x.o).consulting*x.frac,0);
  const pulseActual = wonPeriod.reduce((s,x)=>s+deptContribution(x.o).pulse*x.frac,0);
  const lastYearAchieved = partsFor(year-1).reduce((s,x)=>s+x.value,0);
  const clientMap = {};
  wonPeriod.forEach(x=>{
    const c = x.o.client || 'Unknown Client';
    clientMap[c] = (clientMap[c]||0) + x.value;
  });
  const keyClients = Object.entries(clientMap).map(([name,value])=>({name,value})).sort((a,b)=>b.value-a.value).slice(0,12);

  // Financial Overview mirrors the Executive Center exactly: full annual target vs. full year-to-date achieved
  const offYear = officialActuals(year);
  const achievedYearToDate = offYear ? offYear.total : wonRevenueOpps(year).reduce((s,x)=>s+x.value,0)
    + manualYearTotal(year);

  const periodFraction = (period.end-period.start+1)/12;
  const q0 = Math.ceil(period.start/3)-1, q1 = Math.ceil(period.end/3)-1;       // quarters this period covers
  const phased = (arr, whole) => arr ? arr.slice(q0,q1+1).reduce((a,b)=>a+b,0) : Math.round((whole||0)*periodFraction);
  const periodTarget = phased(yt.quarters && yt.quarters.total, yt.total);
  const periodConsultingTarget = phased(yt.quarters && yt.quarters.consulting, yt.consulting);
  const periodPulseTarget = phased(yt.quarters && yt.quarters.pulse, yt.pulse);

  const title = type==='QBR' ? `Q${sub} ${year} Business Review`
    : type==='Half-Year Review' ? `H${sub} ${year} Review`
    : `${year} Full Year Analysis`;

  return {
    id: uid('report'), type, year, sub: sub||null,
    title,
    createdDate: new Date().toISOString().slice(0,10),
    sectionsEnabled: {overview:true, yoy:true, deptSplit:true, keyClients:true},
    data: {
      overview: { target: yt.total||0, actual: achievedYearToDate, secured: 0 },
      yoy: { thisYear: (type==='Full Year Analysis' && offYear) ? offYear.total : achievedPeriod,
             lastYear: (type==='Full Year Analysis' && officialActuals(year-1)) ? officialActuals(year-1).total : lastYearAchieved,
             thisLabel: period.label, lastLabel: period.lastLabel },
      deptSplit: {
        totalTarget: periodTarget, totalActual: (type==='Full Year Analysis' && offYear) ? offYear.total : achievedPeriod,
        consultingTarget: periodConsultingTarget, consultingActual: (type==='Full Year Analysis' && offYear) ? offYear.consulting : consultingActual,
        pulseTarget: periodPulseTarget, pulseActual: (type==='Full Year Analysis' && offYear) ? offYear.pulse : pulseActual
      },
      keyClients
    }
  };
}
function generateAOPData(year){
  const yt = (state.yearTargets && state.yearTargets[year]) || {total:0,consulting:0,pulse:0};
  const quarterlyPlan = [1,2,3,4].map(q=>({ quarter:q, target: (yt.quarters && yt.quarters.total) ? yt.quarters.total[q-1] : Math.round((yt.total||0)/4) }));
  const initiatives = (state.initiatives||[]).map(i=>({name:i.name||'', owner:i.owner||'', supporting:i.supporting||'', status:i.status||'Not Started'}));
  return {
    id: uid('report'), type:'Annual Operating Plan', year, sub:null,
    title: `${year} Annual Operating Plan`,
    createdDate: new Date().toISOString().slice(0,10),
    sectionsEnabled: {targets:true, quarterlyPlan:true, initiatives:true},
    data: {
      targets: { total: yt.total||0, consulting: yt.consulting||0, pulse: yt.pulse||0 },
      quarterlyPlan,
      initiatives
    }
  };
}
function generateSnapshotData(year){
  const yearOpps = state.opportunities.filter(o=>oppYear(o)===year);
  const open = yearOpps.filter(o=>OPEN_STAGES.includes(o.stage));
  const openPipeline = open.reduce((s,o)=>s+(Number(o.value)||0),0);
  const won = yearOpps.filter(o=>o.stage==='Won');
  const lost = yearOpps.filter(o=>o.stage==='Lost');
  const submitted = yearOpps.filter(o=>o.stage==='Submitted');
  const hsSnap = hitStats(yearOpps);
  const winRate = hsSnap.vol==null ? 0 : hsSnap.vol;      // volume hit rate
  const valueHitRate = hsSnap.val==null ? 0 : hsSnap.val;  // value hit rate
  const yt = (state.yearTargets && state.yearTargets[year]) || {total:0,consulting:0,pulse:0};
  const offSnap = officialActuals(year);
  const totalWon = offSnap ? offSnap.total : wonRevenueOpps(year).reduce((s,x)=>s+x.value,0)
    + manualYearTotal(year);
  const activeProposals = submitted.length;
  const highPotential = submitted.filter(o=>nearestProbLevel(o.probability||STAGE_PROB[o.stage]||0)==='High').length;

  const monthValues = Array(12).fill(0);
  state.opportunities.filter(o=>o.stage==='Won').forEach(o=>{
    oppMonthParts(o).forEach(p=>{ if(yearOf(p.ym)===year){ const m = parseInt(p.ym.slice(5,7),10); if(m>=1 && m<=12) monthValues[m-1] += p.amount; } });
  });

  const consultingVal = offSnap ? offSnap.consulting : wonRevenueOpps(year).reduce((s,x)=>s+deptContribution(x.o).consulting*x.frac,0);
  const pulseVal = offSnap ? offSnap.pulse : wonRevenueOpps(year).reduce((s,x)=>s+deptContribution(x.o).pulse*x.frac,0);

  const risks = [];
  if(year===CURRENT_YEAR()){
    prepQueue().slice(0,6).forEach(o=>risks.push(`${o.name} — ${o.client||'no client'} has no valid owner assigned (${fmtOppValue(o)})`));
    (state.prepItems||[]).filter(p=>p.dueDate && p.dueDate < new Date().toISOString().slice(0,10)).slice(0,6).forEach(p=>risks.push(`${p.name} is overdue in preparation (due ${fmtDate(p.dueDate)})`));
  }
  if(!risks.length) risks.push('No open risks flagged right now.');

  const createdDate = new Date().toISOString().slice(0,10);
  return {
    id: uid('report'), type:'Snapshot Summary', year, sub:null,
    title: `Executive Snapshot — ${fmtDate(createdDate)}`,
    createdDate,
    sectionsEnabled: {kpis:true, target:true, trend:true, split:true, stages:true, risks:true},
    data: {
      kpis: { openPipeline, winRate, valueHitRate, activeProposals, totalWon, highPotential },
      target: { target: yt.total||0, achieved: totalWon },
      trend: { months:['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], values: monthValues },
      split: { consulting: consultingVal, pulse: pulseVal },
      stages: { submitted: submitted.length, won: won.length, lost: lost.length },
      risks
    }
  };
}
const SNAPSHOT_CARD = { type:'Snapshot Summary', icon:'📄', title:'Snapshot Summary — 1-Pager', desc:'A single page — pipeline, hit rate (volume and value), monthly trend, department split, and top risks — formatted for sharing with management. Shows a live preview before you export. Or pick exactly which components it contains.' };
const REPORT_TYPE_CARDS = [
  { type:'QBR', icon:'📊', title:'Quarterly Business Review', desc:'Target vs. actual, year-over-year comparison, Consulting vs. Pulse split, and top clients for a single quarter.' },
  { type:'Half-Year Review', icon:'📈', title:'Half-Year Review', desc:'Same structure as a QBR, scoped to H1 or H2 — target vs. actual, YoY, department split, and top clients.' },
  { type:'Annual Operating Plan', icon:'🗓️', title:'Annual Operating Plan', desc:'A forward-looking plan — annual target, quarterly pacing, and current BD Initiatives for the year ahead.' },
  { type:'Full Year Analysis', icon:'🧭', title:'Full Year Analysis', desc:'Full-year actuals — target vs. achieved, year-over-year comparison, department split, and top clients.' },
];
function renderReports(){
  const list = state.reports.slice().sort((a,b)=>(b.createdDate||'').localeCompare(a.createdDate||''));

  const snapshotCard = `
  <div class="panel" style="margin-bottom:20px;display:flex;align-items:center;gap:24px;">
    <div style="flex:1;">
      <div style="font-size:11px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">${SNAPSHOT_CARD.icon} ${esc(SNAPSHOT_CARD.title)}</div>
      <div style="font-size:12.5px;color:var(--text-2);line-height:1.5;">${esc(SNAPSHOT_CARD.desc)}</div>
    </div>
    <div style="display:flex;flex-direction:column;gap:8px;flex-shrink:0;">
      <button class="btn btn-primary" onclick="openNewReportModal('${SNAPSHOT_CARD.type}')">${ICONS.plus} Generate 1-Pager</button>
      <button class="btn btn-ghost" onclick="openCustomBuilder('onepager')">☑ Custom 1-Pager — choose components</button>
    </div>
  </div>`;

  const periodicLabel = `<div style="font-family:var(--font-display);font-size:15px;color:var(--parchment);margin:4px 0 12px 0;">Periodic Reports</div>`;
  const cards = `
  <div class="card-grid" style="margin-bottom:24px;">
    ${REPORT_TYPE_CARDS.map(c=>`
    <div class="panel" style="margin-bottom:0;">
      <div style="font-size:11px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;">${c.icon} ${esc(c.title)}</div>
      <div style="font-size:12.5px;color:var(--text-2);line-height:1.5;margin-bottom:14px;min-height:56px;">${esc(c.desc)}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;"><button class="btn btn-primary btn-sm" onclick="openNewReportModal('${c.type}')">${ICONS.plus} Generate</button>
      <button class="btn btn-ghost btn-sm" onclick="openCustomBuilder('reference','${c.type}')" title="Attach an example report and get a similar one built from your live data">📎 From a reference</button></div>
    </div>`).join('')}
  </div>`;

  const tableHead = `
  <div class="filter-bar">
    <div style="font-family:var(--font-display);font-size:15px;color:var(--parchment);">Saved Reports</div>
    <div style="margin-left:auto;font-size:12px;color:var(--text-3);">${list.length} report${list.length===1?'':'s'} saved</div>
  </div>`;
  if(!list.length){
    return snapshotCard + periodicLabel + cards + tableHead + emptyState('reports','No reports yet','Pick a report type above to generate your first one — fully editable before you export.', null, null);
  }
  const body = `<div class="panel" style="padding:0;">
    <table>
      <thead><tr><th>Report</th><th>Type</th><th>Period</th><th>Created</th><th></th></tr></thead>
      <tbody>
        ${list.map(r=>`<tr class="row" onclick="openReportEditor('${r.id}')">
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
    </table>
  </div>`;
  return snapshotCard + periodicLabel + cards + tableHead + body;
}
const REPORT_TYPES = ['Snapshot Summary', 'QBR', 'Half-Year Review', 'Annual Operating Plan', 'Full Year Analysis'];
function openNewReportModal(presetType){
  const years = availableYears();
  const nextYear = CURRENT_YEAR()+1;
  const yearOptions = years.includes(nextYear) ? years : years.concat([nextYear]);
  const type = presetType || 'QBR';
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:420px;">
      <div class="modal-head"><div class="modal-title">New ${esc(type)}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <input type="hidden" id="nr-type" value="${esc(type)}">
        <div class="field-row">
          <div class="field"><label>Year</label><select class="input" id="nr-year">${yearOptions.map(y=>`<option ${y===CURRENT_YEAR()?'selected':''}>${y}</option>`).join('')}</select></div>
          <div class="field" id="nr-sub-wrap"></div>
        </div>
        <div class="section-note" style="margin-bottom:0;" id="nr-note"></div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="createReport()">Generate Draft →</button>
      </div>
    </div>
  </div>`;
  updateNewReportFields();
}
function updateNewReportFields(){
  const type = document.getElementById('nr-type').value;
  const wrap = document.getElementById('nr-sub-wrap');
  const note = document.getElementById('nr-note');
  if(type==='QBR'){
    wrap.style.display='block';
    wrap.innerHTML = `<label>Quarter</label><select class="input" id="nr-quarter"><option value="1">Q1</option><option value="2">Q2</option><option value="3">Q3</option><option value="4">Q4</option></select>`;
    note.textContent = 'Pulls target, achieved revenue, department split, and top clients automatically from real data — you can edit every number and toggle sections off before exporting.';
  } else if(type==='Half-Year Review'){
    wrap.style.display='block';
    wrap.innerHTML = `<label>Half</label><select class="input" id="nr-quarter"><option value="1">H1 (Jan–Jun)</option><option value="2">H2 (Jul–Dec)</option></select>`;
    note.textContent = 'Same structure as a QBR, scoped to a half-year period instead of a quarter.';
  } else if(type==='Annual Operating Plan'){
    wrap.innerHTML=''; wrap.style.display='none';
    note.textContent = 'A forward-looking plan: the annual target, an even quarterly pacing plan, and current BD Initiatives for that year — all editable.';
  } else if(type==='Snapshot Summary'){
    wrap.innerHTML=''; wrap.style.display='none';
    note.textContent = 'A one-page pulse check on the whole year so far: pipeline, hit rate (volume and value), monthly trend, department split, and open risks — pulled straight from the Executive Center.';
  } else {
    wrap.innerHTML=''; wrap.style.display='none';
    note.textContent = 'Full-year actuals: target vs. achieved, year-over-year comparison, department split, and top clients for the whole year.';
  }
}
function createReport(){
  const type = document.getElementById('nr-type').value;
  const year = Number(document.getElementById('nr-year').value);
  const subEl = document.getElementById('nr-quarter');
  const sub = subEl ? Number(subEl.value) : null;
  let report;
  if(type==='Annual Operating Plan') report = generateAOPData(year);
  else if(type==='Snapshot Summary') report = generateSnapshotData(year);
  else report = generateReportData(type, year, sub);
  state.reports.unshift(report);
  saveKey('bdos:reports', state.reports);
  logActivity('create', `<b>${esc(report.title)}</b> report drafted`);
  closeModal();
  state.editingReportId = report.id;
  setView(report.type==='Snapshot Summary' ? 'snapshotPreview' : 'reportEditor');
}
function openReportEditor(id){
  state.editingReportId = id;
  const r = state.reports.find(x=>x.id===id);
  setView(r && r.type==='Snapshot Summary' ? 'snapshotPreview' : isCustomReport(r) ? 'customPreview' : 'reportEditor');
}
function clientRowHTML(c,i){
  return `<div class="field-row client-row" style="align-items:flex-end;">
    <div class="field"><label>${i===0?'Client Name':''}</label><input type="text" class="input client-name" value="${esc(c.name)}"></div>
    <div class="field"><label>${i===0?'Value (EGP)':''}</label><input type="number" class="input client-value" value="${c.value}"></div>
    <button class="btn btn-ghost btn-sm" style="margin-bottom:1px;" onclick="this.closest('.client-row').remove()">${ICONS.x}</button>
  </div>`;
}
function renderReportEditor(){
  const report = state.reports.find(r=>r.id===state.editingReportId);
  if(!report){
    return emptyState('reports','Report not found','It may have been deleted. Head back to the Reports Center to create a new one.', 'setView(\'reports\')', 'Back to Reports Center');
  }
  if(isCustomReport(report)) return renderCustomPreview();
  if(report.type==='Annual Operating Plan'){
    return renderAOPEditor(report);
  }
  if(report.type==='Snapshot Summary'){
    return renderSnapshotEditor(report);
  }
  const d = report.data;
  const se = report.sectionsEnabled;
  const toggle = (key,label) => `<label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-2);cursor:pointer;">
    <input type="checkbox" id="se-${key}" ${se[key]?'checked':''} style="width:15px;height:15px;accent-color:var(--brass);"> ${label}
  </label>`;
  return `
  <div class="panel">
    <div class="panel-head">
      <div style="flex:1;"><label style="font-size:11px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.06em;">Report Title</label><br>
        <input type="text" id="report-title" value="${esc(report.title)}" class="input" style="font-family:var(--font-display);font-size:17px;margin-top:6px;width:100%;max-width:420px;">
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-ghost btn-sm" onclick="setView('reports')">← Back</button>
        <button class="btn btn-ghost btn-sm" onclick="saveReportEdits()">Save Draft</button>
        <button class="btn btn-primary btn-sm" onclick="saveReportEdits();openExportChoiceModal('${report.id}')">${ICONS.plus} Export</button>
      </div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Section 1 — Financial Overview</div><div class="panel-title-sm">Toggle sections off to leave them out of the export</div></div></div>
    <div style="display:flex;gap:20px;margin-bottom:16px;flex-wrap:wrap;">
      ${toggle('overview','Target / Actual / Secured')}
      ${toggle('yoy','Year-over-Year Comparison')}
      ${toggle('deptSplit','Consulting vs. Pulse Split')}
      ${toggle('keyClients','Key Clients')}
    </div>

    <div class="hairline"></div>
    <div style="font-size:12.5px;color:var(--text-2);font-weight:600;margin-bottom:10px;">Target / Actual / Secured (EGP)</div>
    <div class="field-row">
      <div class="field"><label>Target</label><input type="number" class="input" id="ov-target" value="${d.overview.target}"></div>
      <div class="field"><label>Actual (achieved sales)</label><input type="number" class="input" id="ov-actual" value="${d.overview.actual}"></div>
      <div class="field"><label>Secured (manual entry)</label><input type="number" class="input" id="ov-secured" value="${d.overview.secured}" placeholder="Enter manually"></div>
    </div>
    <div class="section-note" style="margin-top:8px;margin-bottom:0;">Target and Actual mirror the Executive Center exactly — the full-year target and year-to-date achieved revenue (won opportunities plus manual inputs). Secured has no equivalent tracked in the pipeline yet, so it's blank by default — enter it yourself.</div>

    <div class="hairline"></div>
    <div style="font-size:12.5px;color:var(--text-2);font-weight:600;margin-bottom:10px;">Year-over-Year Comparison</div>
    <div class="field-row">
      <div class="field"><label>Prior-Year Label</label><input type="text" class="input" id="yoy-last-label" value="${esc(d.yoy.lastLabel)}"></div>
      <div class="field"><label>Prior-Year Value (EGP)</label><input type="number" class="input" id="yoy-last" value="${d.yoy.lastYear}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>This-Year Label</label><input type="text" class="input" id="yoy-this-label" value="${esc(d.yoy.thisLabel)}"></div>
      <div class="field"><label>This-Year Value (EGP)</label><input type="number" class="input" id="yoy-this" value="${d.yoy.thisYear}"></div>
    </div>

    <div class="hairline"></div>
    <div style="font-size:12.5px;color:var(--text-2);font-weight:600;margin-bottom:10px;">Consulting vs. Pulse — Target vs. Actual</div>
    <div class="field-row">
      <div class="field"><label>Total Target</label><input type="number" class="input" id="ds-total-target" value="${d.deptSplit.totalTarget}"></div>
      <div class="field"><label>Total Actual</label><input type="number" class="input" id="ds-total-actual" value="${d.deptSplit.totalActual}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Consulting Target</label><input type="number" class="input" id="ds-consulting-target" value="${d.deptSplit.consultingTarget}"></div>
      <div class="field"><label>Consulting Actual</label><input type="number" class="input" id="ds-consulting-actual" value="${d.deptSplit.consultingActual}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Pulse Target</label><input type="number" class="input" id="ds-pulse-target" value="${d.deptSplit.pulseTarget}"></div>
      <div class="field"><label>Pulse Actual</label><input type="number" class="input" id="ds-pulse-actual" value="${d.deptSplit.pulseActual}"></div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Key Clients</div><div class="panel-title-sm">Ranked highest to lowest by value — edit, add, or remove. Client logos aren't stored in this workspace, so names are used instead.</div></div></div>
    <div id="client-rows">
      ${d.keyClients.length ? d.keyClients.map((c,i)=>clientRowHTML(c,i)).join('') : clientRowHTML({name:'',value:0},0)}
    </div>
    <button class="btn btn-ghost btn-sm" onclick="addClientRow()">${ICONS.plus} Add Client</button>
  </div>
  `;
}
function addClientRow(){
  const wrap = document.getElementById('client-rows');
  const tmp = document.createElement('div');
  tmp.innerHTML = clientRowHTML({name:'',value:0}, wrap.children.length);
  wrap.appendChild(tmp.firstElementChild);
}
function initiativeRowHTML(i,idx){
  return `<div class="field-row init-row" style="align-items:flex-end;">
    <div class="field"><label>${idx===0?'Initiative':''}</label><input type="text" class="input init-name" value="${esc(i.name)}"></div>
    <div class="field"><label>${idx===0?'Owner':''}</label><input type="text" class="input init-owner" value="${esc(i.owner||'')}"></div>
    <div class="field"><label>${idx===0?'Status':''}</label><select class="input init-status">
      ${INITIATIVE_STATUSES.map(s=>`<option ${(i.status||'Not Started')===s?'selected':''}>${s}</option>`).join('')}
    </select></div>
    <button class="btn btn-ghost btn-sm" style="margin-bottom:1px;" onclick="this.closest('.init-row').remove()">${ICONS.x}</button>
  </div>`;
}
function addAOPInitiativeRow(){
  const wrap = document.getElementById('aop-init-rows');
  const tmp = document.createElement('div');
  tmp.innerHTML = initiativeRowHTML({name:'',owner:'',status:'Not Started'}, wrap.children.length);
  wrap.appendChild(tmp.firstElementChild);
}
function renderAOPEditor(report){
  const d = report.data;
  const se = report.sectionsEnabled;
  const toggle = (key,label) => `<label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-2);cursor:pointer;">
    <input type="checkbox" id="se-${key}" ${se[key]?'checked':''} style="width:15px;height:15px;accent-color:var(--brass);"> ${label}
  </label>`;
  return `
  <div class="panel">
    <div class="panel-head">
      <div style="flex:1;"><label style="font-size:11px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.06em;">Report Title</label><br>
        <input type="text" id="report-title" value="${esc(report.title)}" class="input" style="font-family:var(--font-display);font-size:17px;margin-top:6px;width:100%;max-width:420px;">
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-ghost btn-sm" onclick="setView('reports')">← Back</button>
        <button class="btn btn-ghost btn-sm" onclick="saveAOPEdits()">Save Draft</button>
        <button class="btn btn-primary btn-sm" onclick="saveAOPEdits();openExportChoiceModal('${report.id}')">${ICONS.plus} Export</button>
      </div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Annual Target</div><div class="panel-title-sm">Toggle sections off to leave them out of the export</div></div></div>
    <div style="display:flex;gap:20px;margin-bottom:16px;flex-wrap:wrap;">
      ${toggle('targets','Annual Target')}
      ${toggle('quarterlyPlan','Quarterly Pacing Plan')}
      ${toggle('initiatives','Key BD Initiatives')}
    </div>
    <div class="hairline"></div>
    <div class="field-row">
      <div class="field"><label>Total Target (EGP)</label><input type="number" class="input" id="aop-total" value="${d.targets.total}"></div>
      <div class="field"><label>Consulting Target (EGP)</label><input type="number" class="input" id="aop-consulting" value="${d.targets.consulting}"></div>
      <div class="field"><label>Pulse Target (EGP)</label><input type="number" class="input" id="aop-pulse" value="${d.targets.pulse}"></div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Quarterly Pacing Plan</div><div class="panel-title-sm">Follows the quarterly phasing saved in the Pipeline Forecast planner, or an even split if there isn't one — adjust as needed</div></div></div>
    <div class="field-row">
      ${d.quarterlyPlan.map(q=>`<div class="field"><label>Q${q.quarter} Target</label><input type="number" class="input aop-q-target" data-q="${q.quarter}" value="${q.target}"></div>`).join('')}
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Key BD Initiatives</div><div class="panel-title-sm">Pulled from BD Initiatives — edit, add, or remove for this plan</div></div></div>
    <div id="aop-init-rows">
      ${d.initiatives.length ? d.initiatives.map((i,idx)=>initiativeRowHTML(i,idx)).join('') : initiativeRowHTML({name:'',owner:'',status:'Not Started'},0)}
    </div>
    <button class="btn btn-ghost btn-sm" onclick="addAOPInitiativeRow()">${ICONS.plus} Add Initiative</button>
  </div>
  `;
}
function saveAOPEdits(){
  const report = state.reports.find(r=>r.id===state.editingReportId);
  if(!report) return;
  report.title = document.getElementById('report-title').value.trim() || report.title;
  report.sectionsEnabled = {
    targets: document.getElementById('se-targets').checked,
    quarterlyPlan: document.getElementById('se-quarterlyPlan').checked,
    initiatives: document.getElementById('se-initiatives').checked,
  };
  report.data.targets = {
    total: Number(document.getElementById('aop-total').value)||0,
    consulting: Number(document.getElementById('aop-consulting').value)||0,
    pulse: Number(document.getElementById('aop-pulse').value)||0,
  };
  report.data.quarterlyPlan = Array.from(document.querySelectorAll('.aop-q-target')).map(el=>({
    quarter: Number(el.dataset.q), target: Number(el.value)||0
  }));
  report.data.initiatives = Array.from(document.querySelectorAll('.init-row')).map(row=>({
    name: row.querySelector('.init-name').value.trim(),
    owner: row.querySelector('.init-owner').value.trim(),
    status: row.querySelector('.init-status').value
  })).filter(i=>i.name);
  saveKey('bdos:reports', state.reports);
  logActivity('update', `Report draft saved — <b>${esc(report.title)}</b>`);
  showToast('Draft saved');
}
function riskRowHTML(text,idx){
  return `<div class="field-row risk-row" style="align-items:flex-end;">
    <div class="field" style="flex:1;"><label>${idx===0?'Risk / Alert':''}</label><input type="text" class="input risk-text" value="${esc(text)}"></div>
    <button class="btn btn-ghost btn-sm" style="margin-bottom:1px;" onclick="this.closest('.risk-row').remove()">${ICONS.x}</button>
  </div>`;
}
function addSnapshotRiskRow(){
  const wrap = document.getElementById('snap-risk-rows');
  const tmp = document.createElement('div');
  tmp.innerHTML = riskRowHTML('', wrap.children.length);
  wrap.appendChild(tmp.firstElementChild);
}
function openReportEditorRaw(id){
  state.editingReportId = id;
  setView('reportEditor');
}
function renderSnapshotPreview(){
  const report = state.reports.find(r=>r.id===state.editingReportId);
  if(!report || report.type!=='Snapshot Summary'){
    return emptyState('reports','Nothing to preview','Head back to Reports Center to generate a Snapshot Summary.', 'setView(\'reports\')', 'Back to Reports Center');
  }
  const d = report.data;
  const se = report.sectionsEnabled;
  const target = d.target || {target:0, achieved:0};
  const pct = target.target ? Math.min(100, Math.round((target.achieved/target.target)*100)) : 0;

  const splitTotal = (d.split.consulting||0) + (d.split.pulse||0);
  const consultingPct = splitTotal ? Math.round((d.split.consulting/splitTotal)*100) : 50;
  const pulsePct = 100 - consultingPct;
  const pieGradient = `conic-gradient(#6C68D6 0% ${consultingPct}%, #C9C5F0 ${consultingPct}% 100%)`;

  const maxTrend = Math.max(...d.trend.values, 1);
  const stages = d.stages || {submitted:0, won:0, lost:0};
  const maxStage = Math.max(stages.submitted, stages.won, stages.lost, 1);

  return `
  <div class="panel">
    <div class="panel-head">
      <div><div class="panel-title">Preview — ${esc(report.title)}</div><div class="panel-title-sm">This is exactly what will export. Confirm to download, or edit the underlying data first.</div></div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-ghost btn-sm" onclick="setView('reports')">← Back</button>
        <button class="btn btn-ghost btn-sm" onclick="openReportEditorRaw('${report.id}')">Edit Data</button>
        <button class="btn btn-primary btn-sm" onclick="openExportChoiceModal('${report.id}')">${ICONS.plus} Confirm &amp; Export</button>
      </div>
    </div>
  </div>
  <div style="background:#FFFFFF;border-radius:14px;padding:36px 40px;color:#1a1a2e;font-family:'Segoe UI',Arial,sans-serif;box-shadow:0 20px 50px -20px rgba(0,0,0,0.6);">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:24px;flex-wrap:wrap;gap:10px;">
      <div>
        <div style="font-size:24px;font-weight:700;">${esc(report.title)}</div>
        <div style="font-size:12.5px;color:#666;margin-top:2px;">The Board Consulting · Insights . Strategy . Impact</div>
      </div>
      <div style="font-size:11.5px;color:#888;text-align:right;">Generated ${fmtDate(report.createdDate)}</div>
    </div>

    ${se.kpis ? `
    <div style="display:flex;gap:14px;flex-wrap:wrap;margin-bottom:28px;">
      ${[
        [fmtMoney(d.kpis.openPipeline),'Open Pipeline','Total value of proposals submitted and still waiting for a decision.'],
        [d.kpis.winRate+'%','Hit Rate · Volume','Commissioned proposals ÷ all proposals sent, by number. Pending proposals count as not won yet.'],
        ...(d.kpis.valueHitRate!==undefined ? [[d.kpis.valueHitRate+'%','Hit Rate · Value','£ value of commissioned proposals ÷ £ value of all proposals sent.']] : []),
        [String(d.kpis.activeProposals),'Active Proposals','Submitted proposals with no answer yet.'],
        [fmtMoney(d.kpis.totalWon),'Total Won','Revenue won this year (the official year-end total for a closed year).'],
        [String(d.kpis.highPotential),'High-Potential Pending','Pending proposals rated High potential (80% win chance).']
      ].map(([num,lbl,note])=>`<div ${tipAttr(lbl, [['Value', num]], note)} style="flex:1;min-width:130px;border:1px solid #eee;border-radius:10px;padding:14px;">
        <div style="font-size:19px;font-weight:700;color:#2b2d6e;">${num}</div>
        <div style="font-size:10.5px;color:#888;text-transform:uppercase;letter-spacing:0.04em;margin-top:4px;">${lbl}</div>
      </div>`).join('')}
    </div>` : ''}

    ${se.target ? `
    <div style="margin-bottom:30px;">
      <div style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:10px;">Target vs. Achieved — ${report.year}</div>
      <div ${tipAttr('Target vs. achieved — '+report.year, [['Achieved', fmtMoney(target.achieved)],['Target', fmtMoney(target.target)],['Reached', pct+'%']], 'Revenue won this year against the company target.')} style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
        <div><span style="font-size:22px;font-weight:700;color:#2b2d6e;">${fmtMoney(target.achieved)}</span><span style="font-size:12.5px;color:#888;"> achieved of ${fmtMoney(target.target)}</span></div>
        <div style="font-size:18px;font-weight:700;color:#6C68D6;">${pct}%</div>
      </div>
      <div ${tipAttr('Progress to target', [['Reached', pct+'%']], 'Share of the year target already won.')} style="height:14px;border-radius:8px;background:#EFEDF9;overflow:hidden;">
        <div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#8B87E0,#6C68D6);border-radius:8px;"></div>
      </div>
    </div>` : ''}

    <div style="display:flex;gap:32px;flex-wrap:wrap;margin-bottom:30px;">
      ${se.trend ? `<div style="flex:2;min-width:320px;">
        <div style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:14px;">Won Value Trend — ${report.year}</div>
        <div style="display:flex;align-items:flex-end;gap:6px;height:170px;">
          ${d.trend.months.map((m,i)=>`<div ${tipAttr(m+' '+report.year+' — '+fmtMoney(d.trend.values[i]||0), [['Won value', fmtMoney(d.trend.values[i]||0)]], 'Total £ value of proposals commissioned in that month.')} style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;">
            <div style="font-size:9px;color:#999;margin-bottom:3px;">${d.trend.values[i]?fmtMoney(d.trend.values[i]):''}</div>
            <div style="width:100%;max-width:22px;min-height:2px;height:${Math.max(2,Math.round((d.trend.values[i]/maxTrend)*100))}%;background:#6C68D6;border-radius:3px 3px 0 0;"></div>
            <div style="font-size:10px;color:#888;margin-top:6px;">${m}</div>
          </div>`).join('')}
        </div>
      </div>` : ''}

      ${se.split ? `<div style="flex:1;min-width:200px;display:flex;flex-direction:column;align-items:center;">
        <div style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:14px;align-self:flex-start;">Split by Department</div>
        <div ${tipAttr('Split by department', [['Consulting', fmtMoney(d.split.consulting)+' ('+consultingPct+'%)'],['Pulse', fmtMoney(d.split.pulse)+' ('+pulsePct+'%)']], 'Won revenue shared between the two departments.')} style="width:150px;height:150px;border-radius:50%;background:${pieGradient};box-shadow:0 0 0 1px #eee inset;"></div>
        <div style="display:flex;gap:16px;margin-top:14px;font-size:11.5px;color:#555;">
          <div ${tipAttr('Consulting', [['Won revenue', fmtMoney(d.split.consulting)],['Share', consultingPct+'%']], 'Consulting share of won revenue.')}><span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:#6C68D6;margin-right:5px;"></span>Consulting — ${fmtMoney(d.split.consulting)} (${consultingPct}%)</div>
          <div ${tipAttr('Pulse', [['Won revenue', fmtMoney(d.split.pulse)],['Share', pulsePct+'%']], 'Pulse share of won revenue.')}><span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:#C9C5F0;margin-right:5px;"></span>Pulse — ${fmtMoney(d.split.pulse)} (${pulsePct}%)</div>
        </div>
      </div>` : ''}
    </div>

    ${se.stages ? `
    <div style="margin-bottom:${se.risks?'30px':'0'};">
      <div style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:14px;">Pipeline by Stage — Current Status</div>
      <div style="display:flex;align-items:flex-end;gap:24px;height:120px;">
        ${[['Submitted',stages.submitted,'#9a97c9'],['Won',stages.won,'#6C68D6'],['Lost',stages.lost,'#e7a3a8']].map(([lbl,val,color])=>`
        <div ${tipAttr(lbl+' — '+val+' proposal'+(val===1?'':'s'), [['Count', val]], lbl==='Submitted'?'Waiting for a client decision.':lbl==='Won'?'Commissioned proposals.':'Proposals the client declined.')} style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;">
          <div style="font-size:13px;font-weight:700;color:#2b2d6e;margin-bottom:6px;">${val}</div>
          <div style="width:60%;max-width:60px;min-height:2px;height:${Math.max(4,Math.round((val/maxStage)*100))}%;background:${color};border-radius:4px 4px 0 0;"></div>
          <div style="font-size:11.5px;color:#888;margin-top:8px;">${lbl}</div>
        </div>`).join('')}
      </div>
    </div>` : ''}

    ${se.risks ? `<div>
      <div style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:10px;">Top Risks &amp; Alerts</div>
      <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.9;color:#333;">
        ${d.risks.map(r=>`<li>${esc(r)}</li>`).join('')}
      </ul>
    </div>` : ''}
  </div>
  `;
}
function renderSnapshotEditor(report){
  const d = report.data;
  const se = report.sectionsEnabled;
  const toggle = (key,label) => `<label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-2);cursor:pointer;">
    <input type="checkbox" id="se-${key}" ${se[key]?'checked':''} style="width:15px;height:15px;accent-color:var(--brass);"> ${label}
  </label>`;
  return `
  <div class="panel">
    <div class="panel-head">
      <div style="flex:1;"><label style="font-size:11px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.06em;">Report Title</label><br>
        <input type="text" id="report-title" value="${esc(report.title)}" class="input" style="font-family:var(--font-display);font-size:17px;margin-top:6px;width:100%;max-width:420px;">
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-ghost btn-sm" onclick="setView('reports')">← Back</button>
        <button class="btn btn-ghost btn-sm" onclick="saveSnapshotEdits()">Save Draft</button>
        <button class="btn btn-primary btn-sm" onclick="saveSnapshotEdits();setView('snapshotPreview')">${ICONS.plus} Preview &amp; Export</button>
      </div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Snapshot KPIs</div><div class="panel-title-sm">Toggle sections off to leave them out of the export</div></div></div>
    <div style="display:flex;gap:20px;margin-bottom:16px;flex-wrap:wrap;">
      ${toggle('kpis','KPI Row')}
      ${toggle('target','Target vs. Achieved')}
      ${toggle('trend','Monthly Won Value Trend')}
      ${toggle('split','Split by Department (Pie)')}
      ${toggle('stages','Pipeline by Stage')}
      ${toggle('risks','Top Risks & Alerts')}
    </div>
    <div class="hairline"></div>
    <div class="field-row">
      <div class="field"><label>Open Pipeline (EGP)</label><input type="number" class="input" id="snap-pipeline" value="${d.kpis.openPipeline}"></div>
      <div class="field"><label>Hit Rate — Volume (%)</label><input type="number" class="input" id="snap-winrate" value="${d.kpis.winRate}"></div>
      <div class="field"><label>Hit Rate — Value (%)</label><input type="number" class="input" id="snap-valuerate" value="${d.kpis.valueHitRate!==undefined?d.kpis.valueHitRate:0}"></div>
      <div class="field"><label>Active Proposals</label><input type="number" class="input" id="snap-active" value="${d.kpis.activeProposals}"></div>
    </div>
    <div class="field-row">
      <div class="field"><label>Total Won (EGP)</label><input type="number" class="input" id="snap-won" value="${d.kpis.totalWon}"></div>
      <div class="field"><label>High-Potential Pending</label><input type="number" class="input" id="snap-highpotential" value="${d.kpis.highPotential}"></div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Target vs. Achieved</div><div class="panel-title-sm">Mirrors the Executive Center's target bar</div></div></div>
    <div class="field-row">
      <div class="field"><label>Target (EGP)</label><input type="number" class="input" id="snap-target" value="${(d.target&&d.target.target)||0}"></div>
      <div class="field"><label>Achieved (EGP)</label><input type="number" class="input" id="snap-achieved" value="${(d.target&&d.target.achieved)||0}"></div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Split by Department (Won, EGP)</div><div class="panel-title-sm">Rendered as a two-color pie chart</div></div></div>
    <div class="field-row">
      <div class="field"><label>Consulting</label><input type="number" class="input" id="snap-consulting" value="${d.split.consulting}"></div>
      <div class="field"><label>Pulse</label><input type="number" class="input" id="snap-pulse" value="${d.split.pulse}"></div>
    </div>
    <div class="section-note" style="margin-bottom:0;">The monthly trend chart uses live computed data and isn't hand-edited here — toggle it off above if you don't want it in the export.</div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Pipeline by Stage</div><div class="panel-title-sm">Current status — count of opportunities per stage</div></div></div>
    <div class="field-row">
      <div class="field"><label>Submitted</label><input type="number" class="input" id="snap-stage-submitted" value="${(d.stages&&d.stages.submitted)||0}"></div>
      <div class="field"><label>Won</label><input type="number" class="input" id="snap-stage-won" value="${(d.stages&&d.stages.won)||0}"></div>
      <div class="field"><label>Lost</label><input type="number" class="input" id="snap-stage-lost" value="${(d.stages&&d.stages.lost)||0}"></div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Top Risks & Alerts</div><div class="panel-title-sm">Edit, add, or remove lines — pulled from unassigned proposals and overdue prep items</div></div></div>
    <div id="snap-risk-rows">
      ${d.risks.length ? d.risks.map((r,i)=>riskRowHTML(r,i)).join('') : riskRowHTML('',0)}
    </div>
    <button class="btn btn-ghost btn-sm" onclick="addSnapshotRiskRow()">${ICONS.plus} Add Line</button>
  </div>
  `;
}
function saveSnapshotEdits(){
  const report = state.reports.find(r=>r.id===state.editingReportId);
  if(!report) return;
  report.title = document.getElementById('report-title').value.trim() || report.title;
  report.sectionsEnabled = {
    kpis: document.getElementById('se-kpis').checked,
    target: document.getElementById('se-target').checked,
    trend: document.getElementById('se-trend').checked,
    split: document.getElementById('se-split').checked,
    stages: document.getElementById('se-stages').checked,
    risks: document.getElementById('se-risks').checked,
  };
  report.data.kpis = {
    openPipeline: Number(document.getElementById('snap-pipeline').value)||0,
    winRate: Number(document.getElementById('snap-winrate').value)||0,
    valueHitRate: Number(document.getElementById('snap-valuerate').value)||0,
    activeProposals: Number(document.getElementById('snap-active').value)||0,
    totalWon: Number(document.getElementById('snap-won').value)||0,
    highPotential: Number(document.getElementById('snap-highpotential').value)||0,
  };
  report.data.target = {
    target: Number(document.getElementById('snap-target').value)||0,
    achieved: Number(document.getElementById('snap-achieved').value)||0,
  };
  report.data.split = {
    consulting: Number(document.getElementById('snap-consulting').value)||0,
    pulse: Number(document.getElementById('snap-pulse').value)||0,
  };
  report.data.stages = {
    submitted: Number(document.getElementById('snap-stage-submitted').value)||0,
    won: Number(document.getElementById('snap-stage-won').value)||0,
    lost: Number(document.getElementById('snap-stage-lost').value)||0,
  };
  report.data.risks = Array.from(document.querySelectorAll('.risk-text')).map(el=>el.value.trim()).filter(Boolean);
  saveKey('bdos:reports', state.reports);
  logActivity('update', `Report draft saved — <b>${esc(report.title)}</b>`);
  showToast('Draft saved');
}
function saveReportEdits(){
  const report = state.reports.find(r=>r.id===state.editingReportId);
  if(!report) return;
  report.title = document.getElementById('report-title').value.trim() || report.title;
  report.sectionsEnabled = {
    overview: document.getElementById('se-overview').checked,
    yoy: document.getElementById('se-yoy').checked,
    deptSplit: document.getElementById('se-deptSplit').checked,
    keyClients: document.getElementById('se-keyClients').checked,
  };
  report.data.overview = {
    target: Number(document.getElementById('ov-target').value)||0,
    actual: Number(document.getElementById('ov-actual').value)||0,
    secured: Number(document.getElementById('ov-secured').value)||0,
  };
  report.data.yoy = {
    lastLabel: document.getElementById('yoy-last-label').value.trim(),
    lastYear: Number(document.getElementById('yoy-last').value)||0,
    thisLabel: document.getElementById('yoy-this-label').value.trim(),
    thisYear: Number(document.getElementById('yoy-this').value)||0,
  };
  report.data.deptSplit = {
    totalTarget: Number(document.getElementById('ds-total-target').value)||0,
    totalActual: Number(document.getElementById('ds-total-actual').value)||0,
    consultingTarget: Number(document.getElementById('ds-consulting-target').value)||0,
    consultingActual: Number(document.getElementById('ds-consulting-actual').value)||0,
    pulseTarget: Number(document.getElementById('ds-pulse-target').value)||0,
    pulseActual: Number(document.getElementById('ds-pulse-actual').value)||0,
  };
  const rows = Array.from(document.querySelectorAll('.client-row'));
  report.data.keyClients = rows.map(row=>({
    name: row.querySelector('.client-name').value.trim(),
    value: Number(row.querySelector('.client-value').value)||0
  })).filter(c=>c.name).sort((a,b)=>b.value-a.value);
  saveKey('bdos:reports', state.reports);
  logActivity('update', `Report draft saved — <b>${esc(report.title)}</b>`);
  showToast('Draft saved');
}
function deleteReport(id){
  const r = state.reports.find(x=>x.id===id);
  state.reports = state.reports.filter(x=>x.id!==id);
  saveKey('bdos:reports', state.reports);
  if(r) logActivity('update', `<b>${esc(r.title)}</b> report deleted`);
  render();
  showToast('Report deleted');
}
function buildReportHTML(report){
  if(isCustomReport(report)) return buildCustomHTML(report);
  if(report.type==='Annual Operating Plan') return buildAOPHTML(report);
  if(report.type==='Snapshot Summary') return buildSnapshotHTML(report);
  const d = report.data;
  const se = report.sectionsEnabled;
  const barPct = (v,max)=> max>0 ? Math.max(2, Math.round((Math.abs(v)/max)*100)) : 2;

  const maxOv = Math.max(d.overview.target, d.overview.actual, d.overview.secured, 1);
  const overviewSection = se.overview ? `
    <div class="section">
      <h2>Financial Overview</h2>
      <div class="chart-row">
        <div class="bar-col"><div class="bar-value">${fmtMoney(d.overview.target)}</div><div class="bar" style="height:${barPct(d.overview.target,maxOv)}%;background:#9a97c9;"></div><div class="bar-label">Target</div></div>
        <div class="bar-col"><div class="bar-value">${fmtMoney(d.overview.actual)}</div><div class="bar" style="height:${barPct(d.overview.actual,maxOv)}%;background:#c9c5f0;"></div><div class="bar-label">Actual</div></div>
        <div class="bar-col"><div class="bar-value">${fmtMoney(d.overview.secured)}</div><div class="bar" style="height:${barPct(d.overview.secured,maxOv)}%;background:#6C68D6;"></div><div class="bar-label">Secured</div></div>
      </div>
    </div>` : '';

  const maxYoy = Math.max(d.yoy.lastYear, d.yoy.thisYear, 1);
  const yoySection = se.yoy ? `
    <div class="section">
      <h2>Year-over-Year Comparison</h2>
      <div class="chart-row">
        <div class="bar-col"><div class="bar-value">${fmtMoney(d.yoy.lastYear)}</div><div class="bar" style="height:${barPct(d.yoy.lastYear,maxYoy)}%;background:#c4c4c4;"></div><div class="bar-label">${esc(d.yoy.lastLabel)}</div></div>
        <div class="bar-col"><div class="bar-value">${fmtMoney(d.yoy.thisYear)}</div><div class="bar" style="height:${barPct(d.yoy.thisYear,maxYoy)}%;background:#6C68D6;"></div><div class="bar-label">${esc(d.yoy.thisLabel)}</div></div>
      </div>
    </div>` : '';

  const maxDs = Math.max(d.deptSplit.totalTarget, d.deptSplit.totalActual, d.deptSplit.consultingTarget, d.deptSplit.consultingActual, d.deptSplit.pulseTarget, d.deptSplit.pulseActual, 1);
  const dsGroup = (label, target, actual) => `
    <div class="ds-group">
      <div class="chart-row" style="gap:8px;">
        <div class="bar-col narrow"><div class="bar-value">${fmtMoney(target)}</div><div class="bar" style="height:${barPct(target,maxDs)}%;background:#b7b2e4;"></div></div>
        <div class="bar-col narrow"><div class="bar-value">${fmtMoney(actual)}</div><div class="bar" style="height:${barPct(actual,maxDs)}%;background:#6C68D6;"></div></div>
      </div>
      <div class="ds-label">${esc(label)}</div>
    </div>`;
  const deptSection = se.deptSplit ? `
    <div class="section">
      <h2>Consulting vs. Pulse — Target vs. Actual</h2>
      <div class="legend"><span class="sw" style="background:#b7b2e4;"></span> Target &nbsp;&nbsp; <span class="sw" style="background:#6C68D6;"></span> Actual</div>
      <div class="chart-row" style="align-items:flex-end;">
        ${dsGroup(`Total`, d.deptSplit.totalTarget, d.deptSplit.totalActual)}
        ${dsGroup('Consulting', d.deptSplit.consultingTarget, d.deptSplit.consultingActual)}
        ${dsGroup('Pulse', d.deptSplit.pulseTarget, d.deptSplit.pulseActual)}
      </div>
    </div>` : '';

  const clientsSection = se.keyClients ? `
    <div class="section">
      <h2>Key Clients</h2>
      <div class="note">Ranked by value, highest to lowest.</div>
      ${d.keyClients.length ? `<table class="client-table">
        <thead><tr><th>#</th><th>Client</th><th>Value</th></tr></thead>
        <tbody>${d.keyClients.map((c,i)=>`<tr><td>${i+1}</td><td>${esc(c.name)}</td><td>${fmtMoney(c.value)}</td></tr>`).join('')}</tbody>
      </table>` : `<div class="note">No clients recorded for this period.</div>`}
    </div>` : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(report.title)}</title>
  <style>
    *{box-sizing:border-box; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; color-adjust:exact !important;}
    body{font-family:'Segoe UI',Arial,sans-serif;color:#1a1a2e;margin:0;padding:40px 50px;}
    h1{font-size:26px;margin:0 0 4px 0;}
    .sub{color:#666;font-size:13px;margin-bottom:10px;}
    h2{font-size:16px;color:#2b2d6e;border-bottom:2px solid #6C68D6;padding-bottom:6px;margin:34px 0 18px 0;}
    .section{page-break-inside:avoid;}
    .chart-row{display:flex;gap:30px;align-items:flex-end;height:220px;margin-bottom:8px;}
    .bar-col{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;flex:1;height:100%;}
    .bar-col.narrow{flex:none;width:50px;}
    .bar{width:60px;min-height:3px;border-radius:4px 4px 0 0;border:1px solid rgba(0,0,0,0.15);}
    .bar-col.narrow .bar{width:34px;}
    .bar-value{font-weight:700;font-size:13px;margin-bottom:6px;}
    .bar-label{font-size:12px;color:#555;margin-top:8px;}
    .ds-group{display:flex;flex-direction:column;align-items:center;flex:1;}
    .ds-label{font-size:12px;color:#555;margin-top:8px;font-weight:600;}
    .legend{font-size:12px;color:#555;margin-bottom:10px;}
    .sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:middle;}
    .note{font-size:11.5px;color:#888;margin-bottom:10px;font-style:italic;}
    table.client-table{width:100%;border-collapse:collapse;font-size:13px;}
    table.client-table th{text-align:left;color:#888;font-weight:600;font-size:11px;text-transform:uppercase;border-bottom:1px solid #ddd;padding:6px 8px;}
    table.client-table td{padding:7px 8px;border-bottom:1px solid #eee;}
    @media print{ body{padding:20px 30px;} }
  </style>
  </head><body>
    <h1>${esc(report.title)}</h1>
    <div class="sub">The Board Consulting — Generated ${fmtDate(new Date().toISOString().slice(0,10))}</div>
    ${overviewSection}${yoySection}${deptSection}${clientsSection}
  </body></html>`;
}
function openExportChoiceModal(id){
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:380px;">
      <div class="modal-head"><div class="modal-title">Export Report</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:10px;">
        <button class="btn btn-primary" style="justify-content:flex-start;" onclick="closeModal();exportReportPDF('${id}')">${ICONS.plus} Export as PDF</button>
        <button class="btn btn-ghost" style="justify-content:flex-start;" onclick="closeModal();exportReportPPTX('${id}')">${ICONS.plus} Export as PowerPoint (.pptx)</button>
      </div>
    </div>
  </div>`;
}
async function exportReportPPTX(id){
  const report = state.reports.find(r=>r.id===id);
  if(!report) return;
  if(typeof PptxGenJS === 'undefined'){
    showToast("Couldn't load the PowerPoint library — check your internet connection and try again");
    return;
  }
  const d = report.data;
  const se = report.sectionsEnabled;
  const ACCENT = '6C68D6', ACCENT_LIGHT = 'B7B2E4', HEAD = '2B2D6E';
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name:'BDOS_16x9', width:10, height:5.63 });
  pptx.layout = 'BDOS_16x9';

  let slide = pptx.addSlide();
  slide.background = { color:'0A0B1A' };
  slide.addText(report.title, { x:0.6, y:2.1, w:8.8, h:1, fontSize:32, bold:true, color:'FFFFFF', fontFace:'Arial' });
  slide.addText(`The Board Consulting  ·  Generated ${fmtDate(new Date().toISOString().slice(0,10))}`, { x:0.6, y:3.0, w:8.8, h:0.5, fontSize:13, color:'C9C5F0' });

  if(isCustomReport(report)){
    await crExportPPTX(report, pptx, HEAD, ACCENT);
    try{
      await bdosWritePptx(pptx, `${report.title.replace(/[^a-z0-9]+/gi,'_')}.pptx`);
      logActivity('update', `<b>${esc(report.title)}</b> exported to PowerPoint`);
    }catch(e){ showToast("Couldn't generate the PowerPoint file"); }
    return;
  }
  if(report.type==='Annual Operating Plan'){
    if(se.targets){
      slide = pptx.addSlide();
      slide.addText('Annual Target', { x:0.5, y:0.3, w:9, h:0.6, fontSize:24, bold:true, color:HEAD });
      slide.addChart(pptx.ChartType.bar, [
        { name:'EGP', labels:['Total','Consulting','Pulse'], values:[d.targets.total, d.targets.consulting, d.targets.pulse] }
      ], { x:1, y:1.1, w:8, h:4, barDir:'col', chartColors:[ACCENT], showValue:true, dataLabelFormatCode:'#,##0' });
    }
    if(se.quarterlyPlan){
      slide = pptx.addSlide();
      slide.addText('Quarterly Pacing Plan', { x:0.5, y:0.3, w:9, h:0.6, fontSize:24, bold:true, color:HEAD });
      slide.addChart(pptx.ChartType.bar, [
        { name:'EGP', labels:d.quarterlyPlan.map(q=>`Q${q.quarter}`), values:d.quarterlyPlan.map(q=>q.target) }
      ], { x:1, y:1.1, w:8, h:4, barDir:'col', chartColors:[ACCENT], showValue:true, dataLabelFormatCode:'#,##0' });
    }
    if(se.initiatives){
      slide = pptx.addSlide();
      slide.addText('Key BD Initiatives', { x:0.5, y:0.3, w:9, h:0.6, fontSize:24, bold:true, color:HEAD });
      if(d.initiatives.length){
        const rows = [[{text:'Initiative',options:{bold:true,fill:{color:'EFEDF9'}}}, {text:'Owner',options:{bold:true,fill:{color:'EFEDF9'}}}, {text:'Status',options:{bold:true,fill:{color:'EFEDF9'}}}]];
        d.initiatives.forEach(i=> rows.push([i.name, i.owner||'Unassigned', i.status]));
        slide.addTable(rows, { x:0.5, y:1.1, w:9, fontSize:12, border:{type:'solid',color:'DDDDDD',pt:0.5}, autoPage:true });
      } else {
        slide.addText('No initiatives recorded.', { x:0.5, y:1.1, w:9, fontSize:13, italic:true, color:'888888' });
      }
    }
    try{
      await bdosWritePptx(pptx, `${report.title.replace(/[^a-z0-9]+/gi,'_')}.pptx`);
      logActivity('update', `<b>${esc(report.title)}</b> exported to PowerPoint`);
    }catch(e){
      showToast("Couldn't generate the PowerPoint file");
    }
    return;
  }

  if(report.type==='Snapshot Summary'){
    if(se.kpis){
      slide = pptx.addSlide();
      slide.addText('Snapshot KPIs', { x:0.5, y:0.3, w:9, h:0.6, fontSize:24, bold:true, color:HEAD });
      const kpiLabels = ['Open Pipeline','Hit Rate · Volume'].concat(d.kpis.valueHitRate!==undefined?['Hit Rate · Value']:[]).concat(['Active Proposals','Total Won','High-Potential']);
      const kpiVals = [fmtMoney(d.kpis.openPipeline), d.kpis.winRate+'%'].concat(d.kpis.valueHitRate!==undefined?[d.kpis.valueHitRate+'%']:[]).concat([String(d.kpis.activeProposals), fmtMoney(d.kpis.totalWon), String(d.kpis.highPotential)]);
      const kw = (9 - (kpiLabels.length-1)*0.12) / kpiLabels.length;
      kpiLabels.forEach((lbl,i)=>{
        const x = 0.5 + i*(kw+0.12);
        slide.addShape(pptx.ShapeType.roundRect, { x, y:1.3, w:kw, h:1.3, rectRadius:0.06, fill:{color:'F5F4FB'}, line:{color:'D8D5F0', width:1} });
        slide.addText([
          { text: kpiVals[i], options:{ fontSize:15, bold:true, color:'2B2D6E', breakLine:true } },
          { text: lbl, options:{ fontSize:8, color:'6C68D6' } }
        ], { x:x+0.04, y:1.4, w:kw-0.08, h:1.1, align:'center', valign:'middle' });
      });
    }
    if(se.target){
      slide = pptx.addSlide();
      const t = d.target || {target:0,achieved:0};
      slide.addText(`Target vs. Achieved — ${report.year}`, { x:0.5, y:0.3, w:9, h:0.6, fontSize:22, bold:true, color:HEAD });
      slide.addChart(pptx.ChartType.bar, [
        { name:'EGP', labels:['Target','Achieved'], values:[t.target, t.achieved] }
      ], { x:1.5, y:1.1, w:7, h:4, barDir:'col', chartColors:[ACCENT], showValue:true, dataLabelFormatCode:'#,##0' });
    }
    if(se.trend){
      slide = pptx.addSlide();
      slide.addText(`Monthly Won Value — ${report.year}`, { x:0.5, y:0.3, w:9, h:0.6, fontSize:22, bold:true, color:HEAD });
      slide.addChart(pptx.ChartType.line, [
        { name:'EGP', labels:d.trend.months, values:d.trend.values }
      ], { x:0.7, y:1.1, w:8.6, h:4, chartColors:[ACCENT], showValue:false, lineSize:3 });
    }
    if(se.split){
      slide = pptx.addSlide();
      slide.addText('Split by Department — Won Revenue', { x:0.5, y:0.3, w:9, h:0.6, fontSize:22, bold:true, color:HEAD });
      slide.addChart(pptx.ChartType.pie, [
        { name:'EGP', labels:['Consulting','Pulse'], values:[d.split.consulting||0.0001, d.split.pulse||0.0001] }
      ], { x:2.5, y:1.1, w:5, h:4, chartColors:[ACCENT, ACCENT_LIGHT], showValue:true, showPercent:true, showLegend:true, legendPos:'b', dataLabelFormatCode:'#,##0' });
    }
    if(se.stages){
      slide = pptx.addSlide();
      const st = d.stages || {submitted:0,won:0,lost:0};
      slide.addText('Pipeline by Stage — Current Status', { x:0.5, y:0.3, w:9, h:0.6, fontSize:22, bold:true, color:HEAD });
      slide.addChart(pptx.ChartType.bar, [
        { name:'Count', labels:['Submitted','Won','Lost'], values:[st.submitted, st.won, st.lost] }
      ], { x:1.5, y:1.1, w:7, h:4, barDir:'col', chartColors:[ACCENT], showValue:true });
    }
    if(se.risks){
      slide = pptx.addSlide();
      slide.addText('Top Risks & Alerts', { x:0.5, y:0.3, w:9, h:0.6, fontSize:24, bold:true, color:HEAD });
      slide.addText(d.risks.map(r=>({ text:r, options:{ bullet:true, breakLine:true, fontSize:14, color:'333333' } })), { x:0.5, y:1.1, w:9, h:4 });
    }
    try{
      await bdosWritePptx(pptx, `${report.title.replace(/[^a-z0-9]+/gi,'_')}.pptx`);
      logActivity('update', `<b>${esc(report.title)}</b> exported to PowerPoint`);
    }catch(e){
      showToast("Couldn't generate the PowerPoint file");
    }
    return;
  }

  if(se.overview){
    slide = pptx.addSlide();
    slide.addText('Financial Overview', { x:0.5, y:0.3, w:9, h:0.6, fontSize:24, bold:true, color:HEAD });
    slide.addChart(pptx.ChartType.bar, [
      { name:'EGP', labels:['Target','Actual','Secured'], values:[d.overview.target, d.overview.actual, d.overview.secured] }
    ], { x:1, y:1.1, w:8, h:4, barDir:'col', chartColors:[ACCENT], showValue:true, dataLabelFormatCode:'#,##0' });
  }
  if(se.yoy){
    slide = pptx.addSlide();
    slide.addText('Year-over-Year Comparison', { x:0.5, y:0.3, w:9, h:0.6, fontSize:24, bold:true, color:HEAD });
    slide.addChart(pptx.ChartType.bar, [
      { name:'EGP', labels:[d.yoy.lastLabel, d.yoy.thisLabel], values:[d.yoy.lastYear, d.yoy.thisYear] }
    ], { x:1.5, y:1.1, w:7, h:4, barDir:'col', chartColors:[ACCENT], showValue:true, dataLabelFormatCode:'#,##0' });
  }
  if(se.deptSplit){
    slide = pptx.addSlide();
    slide.addText('Consulting vs. Pulse — Target vs. Actual', { x:0.5, y:0.3, w:9, h:0.6, fontSize:22, bold:true, color:HEAD });
    slide.addChart(pptx.ChartType.bar, [
      { name:'Target', labels:['Total','Consulting','Pulse'], values:[d.deptSplit.totalTarget, d.deptSplit.consultingTarget, d.deptSplit.pulseTarget] },
      { name:'Actual', labels:['Total','Consulting','Pulse'], values:[d.deptSplit.totalActual, d.deptSplit.consultingActual, d.deptSplit.pulseActual] },
    ], { x:1, y:1.1, w:8, h:4, barDir:'col', barGrouping:'clustered', chartColors:[ACCENT_LIGHT, ACCENT], showValue:true, showLegend:true, legendPos:'b', dataLabelFormatCode:'#,##0' });
  }
  if(se.keyClients){
    slide = pptx.addSlide();
    slide.addText('Key Clients', { x:0.5, y:0.3, w:9, h:0.6, fontSize:24, bold:true, color:HEAD });
    slide.addText('Ranked highest to lowest by value — drop each client\'s logo into its box below', { x:0.5, y:0.82, w:9, h:0.3, fontSize:11, italic:true, color:'888888' });
    if(d.keyClients.length){
      const cols = 4;
      const cellW = 2.15, cellH = 1.3, gapX = 0.15, gapY = 0.18;
      const startX = 0.5, startY = 1.3;
      d.keyClients.slice(0,12).forEach((c,i)=>{
        const col = i % cols;
        const row = Math.floor(i/cols);
        const x = startX + col*(cellW+gapX);
        const y = startY + row*(cellH+gapY);
        slide.addShape(pptx.ShapeType.roundRect, { x, y, w:cellW, h:cellH, rectRadius:0.06, fill:{color:'F5F4FB'}, line:{color:'D8D5F0', width:1} });
        slide.addText([
          { text: c.name, options:{ fontSize:13, bold:true, color:'2B2D6E', breakLine:true } },
          { text: fmtMoney(c.value), options:{ fontSize:11, color:'6C68D6' } }
        ], { x:x+0.1, y:y+0.1, w:cellW-0.2, h:cellH-0.2, align:'center', valign:'middle' });
      });
    } else {
      slide.addText('No clients recorded for this period.', { x:0.5, y:1.3, w:9, h:0.5, fontSize:13, italic:true, color:'888888' });
    }
  }

  try{
    await bdosWritePptx(pptx, `${report.title.replace(/[^a-z0-9]+/gi,'_')}.pptx`);
    logActivity('update', `<b>${esc(report.title)}</b> exported to PowerPoint`);
  }catch(e){
    showToast("Couldn't generate the PowerPoint file");
  }
}
function buildAOPHTML(report){
  const d = report.data;
  const se = report.sectionsEnabled;
  const maxT = Math.max(d.targets.total, d.targets.consulting, d.targets.pulse, 1);
  const barPct = (v,max)=> max>0 ? Math.max(2, Math.round((Math.abs(v)/max)*100)) : 2;

  const targetsSection = se.targets ? `
    <div class="section">
      <h2>Annual Target</h2>
      <div class="chart-row">
        <div class="bar-col"><div class="bar-value">${fmtMoney(d.targets.total)}</div><div class="bar" style="height:${barPct(d.targets.total,maxT)}%;background:#6C68D6;"></div><div class="bar-label">Total</div></div>
        <div class="bar-col"><div class="bar-value">${fmtMoney(d.targets.consulting)}</div><div class="bar" style="height:${barPct(d.targets.consulting,maxT)}%;background:#9a97c9;"></div><div class="bar-label">Consulting</div></div>
        <div class="bar-col"><div class="bar-value">${fmtMoney(d.targets.pulse)}</div><div class="bar" style="height:${barPct(d.targets.pulse,maxT)}%;background:#c9c5f0;"></div><div class="bar-label">Pulse</div></div>
      </div>
    </div>` : '';

  const maxQ = Math.max(...d.quarterlyPlan.map(q=>q.target), 1);
  const planSection = se.quarterlyPlan ? `
    <div class="section">
      <h2>Quarterly Pacing Plan</h2>
      <div class="chart-row">
        ${d.quarterlyPlan.map(q=>`<div class="bar-col"><div class="bar-value">${fmtMoney(q.target)}</div><div class="bar" style="height:${barPct(q.target,maxQ)}%;background:#6C68D6;"></div><div class="bar-label">Q${q.quarter}</div></div>`).join('')}
      </div>
    </div>` : '';

  const initSection = se.initiatives ? `
    <div class="section">
      <h2>Key BD Initiatives</h2>
      ${d.initiatives.length ? `<table class="client-table">
        <thead><tr><th>Initiative</th><th>Owner</th><th>Status</th></tr></thead>
        <tbody>${d.initiatives.map(i=>`<tr><td>${esc(i.name)}</td><td>${esc(i.owner||'Unassigned')}</td><td>${esc(i.status)}</td></tr>`).join('')}</tbody>
      </table>` : `<div class="note">No initiatives recorded.</div>`}
    </div>` : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(report.title)}</title>
  <style>
    *{box-sizing:border-box; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; color-adjust:exact !important;}
    body{font-family:'Segoe UI',Arial,sans-serif;color:#1a1a2e;margin:0;padding:40px 50px;}
    h1{font-size:26px;margin:0 0 4px 0;}
    .sub{color:#666;font-size:13px;margin-bottom:10px;}
    h2{font-size:16px;color:#2b2d6e;border-bottom:2px solid #6C68D6;padding-bottom:6px;margin:34px 0 18px 0;}
    .section{page-break-inside:avoid;}
    .chart-row{display:flex;gap:30px;align-items:flex-end;height:220px;margin-bottom:8px;}
    .bar-col{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;flex:1;height:100%;}
    .bar{width:60px;min-height:3px;border-radius:4px 4px 0 0;border:1px solid rgba(0,0,0,0.15);}
    .bar-value{font-weight:700;font-size:13px;margin-bottom:6px;}
    .bar-label{font-size:12px;color:#555;margin-top:8px;}
    .note{font-size:11.5px;color:#888;margin-bottom:10px;font-style:italic;}
    table.client-table{width:100%;border-collapse:collapse;font-size:13px;}
    table.client-table th{text-align:left;color:#888;font-weight:600;font-size:11px;text-transform:uppercase;border-bottom:1px solid #ddd;padding:6px 8px;}
    table.client-table td{padding:7px 8px;border-bottom:1px solid #eee;}
    @media print{ body{padding:20px 30px;} }
  </style>
  </head><body>
    <h1>${esc(report.title)}</h1>
    <div class="sub">The Board Consulting — Generated ${fmtDate(new Date().toISOString().slice(0,10))}</div>
    ${targetsSection}${planSection}${initSection}
  </body></html>`;
}
function buildSnapshotHTML(report){
  const d = report.data;
  const se = report.sectionsEnabled;

  const kpiSection = se.kpis ? `
    <div class="section">
      <h2>Snapshot KPIs</h2>
      <div class="kpi-strip">
        <div class="kpi-box"><div class="kpi-num">${fmtMoney(d.kpis.openPipeline)}</div><div class="kpi-lbl">Open Pipeline</div></div>
        <div class="kpi-box"><div class="kpi-num">${d.kpis.winRate}%</div><div class="kpi-lbl">Hit Rate · Volume</div></div>
        ${d.kpis.valueHitRate!==undefined?`<div class="kpi-box"><div class="kpi-num">${d.kpis.valueHitRate}%</div><div class="kpi-lbl">Hit Rate · Value</div></div>`:''}
        <div class="kpi-box"><div class="kpi-num">${d.kpis.activeProposals}</div><div class="kpi-lbl">Active Proposals</div></div>
        <div class="kpi-box"><div class="kpi-num">${fmtMoney(d.kpis.totalWon)}</div><div class="kpi-lbl">Total Won</div></div>
        <div class="kpi-box"><div class="kpi-num">${d.kpis.highPotential}</div><div class="kpi-lbl">High-Potential Pending</div></div>
      </div>
    </div>` : '';

  const target = d.target || {target:0, achieved:0};
  const tPct = target.target ? Math.min(100, Math.round((target.achieved/target.target)*100)) : 0;
  const targetSection = se.target ? `
    <div class="section">
      <h2>Target vs. Achieved — ${report.year}</h2>
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
        <div><span style="font-size:20px;font-weight:700;color:#2b2d6e;">${fmtMoney(target.achieved)}</span><span style="font-size:12px;color:#888;"> achieved of ${fmtMoney(target.target)}</span></div>
        <div style="font-size:16px;font-weight:700;color:#6C68D6;">${tPct}%</div>
      </div>
      <div style="height:12px;border-radius:7px;background:#EFEDF9;overflow:hidden;">
        <div style="width:${tPct}%;height:100%;background:linear-gradient(90deg,#8B87E0,#6C68D6);"></div>
      </div>
    </div>` : '';

  const maxTrend = Math.max(...d.trend.values, 1);
  const trendSection = se.trend ? `
    <div class="section">
      <h2>Monthly Won Value — ${report.year}</h2>
      <div class="chart-row" style="height:160px;gap:8px;">
        ${d.trend.months.map((m,i)=>`<div class="bar-col"><div class="bar-value" style="font-size:10px;">${d.trend.values[i]?fmtMoney(d.trend.values[i]):''}</div><div class="bar" style="width:26px;height:${Math.max(2,Math.round((d.trend.values[i]/maxTrend)*100))}%;background:#6C68D6;"></div><div class="bar-label" style="font-size:10px;">${m}</div></div>`).join('')}
      </div>
    </div>` : '';

  const splitTotal = (d.split.consulting||0)+(d.split.pulse||0);
  const consultingPct = splitTotal ? Math.round((d.split.consulting/splitTotal)*100) : 50;
  const pulsePct = 100-consultingPct;
  const splitSection = se.split ? `
    <div class="section">
      <h2>Split by Department — Won Revenue</h2>
      <div style="display:flex;align-items:center;gap:30px;">
        <div style="width:130px;height:130px;border-radius:50%;background:conic-gradient(#6C68D6 0% ${consultingPct}%, #C9C5F0 ${consultingPct}% 100%);box-shadow:0 0 0 1px #eee inset;flex-shrink:0;"></div>
        <div style="font-size:13px;color:#333;">
          <div style="margin-bottom:8px;"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#6C68D6;margin-right:6px;"></span>Consulting — ${fmtMoney(d.split.consulting)} (${consultingPct}%)</div>
          <div><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#C9C5F0;margin-right:6px;"></span>Pulse — ${fmtMoney(d.split.pulse)} (${pulsePct}%)</div>
        </div>
      </div>
    </div>` : '';

  const stages = d.stages || {submitted:0,won:0,lost:0};
  const maxStage = Math.max(stages.submitted, stages.won, stages.lost, 1);
  const stagesSection = se.stages ? `
    <div class="section">
      <h2>Pipeline by Stage — Current Status</h2>
      <div style="display:flex;align-items:flex-end;gap:24px;height:100px;">
        ${[['Submitted',stages.submitted,'#9a97c9'],['Won',stages.won,'#6C68D6'],['Lost',stages.lost,'#e7a3a8']].map(([lbl,val,color])=>`
        <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;">
          <div style="font-size:12px;font-weight:700;color:#2b2d6e;margin-bottom:5px;">${val}</div>
          <div style="width:50%;max-width:50px;min-height:2px;height:${Math.max(4,Math.round((val/maxStage)*100))}%;background:${color};border-radius:3px 3px 0 0;"></div>
          <div style="font-size:11px;color:#888;margin-top:6px;">${lbl}</div>
        </div>`).join('')}
      </div>
    </div>` : '';

  const risksSection = se.risks ? `
    <div class="section">
      <h2>Top Risks &amp; Alerts</h2>
      <ul class="risk-list">
        ${d.risks.map(r=>`<li>${esc(r)}</li>`).join('')}
      </ul>
    </div>` : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(report.title)}</title>
  <style>
    *{box-sizing:border-box; -webkit-print-color-adjust:exact !important; print-color-adjust:exact !important; color-adjust:exact !important;}
    body{font-family:'Segoe UI',Arial,sans-serif;color:#1a1a2e;margin:0;padding:40px 50px;}
    h1{font-size:26px;margin:0 0 4px 0;}
    .sub{color:#666;font-size:13px;margin-bottom:10px;}
    h2{font-size:16px;color:#2b2d6e;border-bottom:2px solid #6C68D6;padding-bottom:6px;margin:34px 0 18px 0;}
    .section{page-break-inside:avoid;}
    .kpi-strip{display:flex;gap:14px;flex-wrap:wrap;}
    .kpi-box{flex:1;min-width:140px;border:1px solid #eee;border-radius:8px;padding:14px;}
    .kpi-num{font-size:20px;font-weight:700;color:#2b2d6e;}
    .kpi-lbl{font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.04em;margin-top:4px;}
    .chart-row{display:flex;gap:14px;align-items:flex-end;margin-bottom:8px;}
    .bar-col{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;flex:1;height:100%;}
    .bar{min-height:2px;border-radius:3px 3px 0 0;border:1px solid rgba(0,0,0,0.15);}
    .bar-value{font-weight:700;margin-bottom:4px;}
    .bar-label{color:#555;margin-top:6px;}
    .risk-list{margin:0;padding-left:18px;font-size:13px;line-height:1.9;color:#333;}
    @media print{ body{padding:20px 30px;} }
  </style>
  </head><body>
    <h1>${esc(report.title)}</h1>
    <div class="sub">The Board Consulting — Generated ${fmtDate(new Date().toISOString().slice(0,10))}</div>
    ${kpiSection}${targetSection}${trendSection}${splitSection}${stagesSection}${risksSection}
  </body></html>`;
}
function exportReportPDF(id){
  const report = state.reports.find(r=>r.id===id);
  if(!report) return;
  const html = buildReportHTML(report);
  let win = null; try{ win = window.open('', '_blank'); }catch(e){ win = null; }
  if(!win){   // pop-ups are blocked (or not allowed inside a hosted page): give a print-ready file instead
    bdosSaveFile(`${report.title.replace(/[^a-z0-9]+/gi,'_')}.html`, html).then(ok=>{ if(ok) showToast('Saved a print-ready file — open it and choose Print → Save as PDF'); });
    logActivity('update', `<b>${esc(report.title)}</b> exported as a print-ready file`);
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(()=>{ win.print(); }, 350);
  logActivity('update', `<b>${esc(report.title)}</b> exported to PDF`);
}
