/* ===================== PIPELINE ===================== */
function filteredOpps(){
  let list = currentYearOpps();
  const f = state.pipelineFilters;
  if(f.stage!=='All') list = list.filter(o=>o.stage===f.stage);
  if(f.sector!=='All') list = list.filter(o=>o.sector===f.sector);
  if(f.owner!=='All') list = list.filter(o=>o.owner===f.owner);
  if(f.serviceLine!=='All') list = list.filter(o=>o.serviceLine===f.serviceLine);
  if(f.potential!=='All') list = list.filter(o=>nearestProbLevel(o.probability||STAGE_PROB[o.stage]||0)===f.potential);
  if(f.kind && f.kind!=='All') list = list.filter(o=>oppKind(o)===f.kind);
  if(hasSearch()) list = list.filter(o=>searchMatches(oppHay(o)));
  return list;
}

function olderPendingBanner(){
  const cur = CURRENT_YEAR(), prev = cur-1;
  const n = state.opportunities.filter(o=>oppYear(o)===prev && OPEN_STAGES.includes(o.stage)).length;
  if(!n) return '';
  return `<div class="panel" style="padding:12px 18px;margin-bottom:14px;display:flex;align-items:center;gap:16px;"><div style="flex:1;font-size:12.5px;color:var(--text-2);line-height:1.5;"><b style="color:var(--text-1);">${n} proposal${n===1?'':'s'} sent in ${prev} ${n===1?'is':'are'} still pending.</b> They stay in ${prev}; update them there. If you win one in ${cur}, set its expected close date to ${cur} so the revenue counts toward ${cur}.</div><button class="btn btn-ghost btn-sm" onclick="selectYear(${prev})">View ${prev}</button></div>`;
}
function renderPipeline(){ return olderPendingBanner() + renderPipelineBody(); }
function renderPipelineBody(){
  const list = filteredOpps();
  const f = state.pipelineFilters;

  const allOpps = currentYearOpps();
  const deptPanel = `
  <div class="panel-head" style="margin-bottom:10px;">
    <div><div class="panel-title">By Department</div><div class="panel-title-sm">${CURRENT_YEAR()} · Consulting + Pulse + Cross-Practice = Total · click a card to filter, or + to add</div></div>
  </div>
  ${deptSplitHTML(allOpps, f.serviceLine, 'setPipelineDept', {addFor:true})}
  ${statusChipsHTML(f.serviceLine==='All' ? allOpps : allOpps.filter(o=>o.serviceLine===f.serviceLine), f.stage, 'setPipelineStatus', f.serviceLine)}`;

  const filterBar = `
  <div class="filter-bar">
    <select class="select" onchange="setPipelineFilter('sector',this.value)">
      <option value="All">All Sectors</option>
      ${SECTORS.map(s=>`<option ${f.sector===s?'selected':''}>${s}</option>`).join('')}
    </select>
    <select class="select" onchange="setPipelineFilter('serviceLine',this.value)">
      <option value="All" ${f.serviceLine==='All'?'selected':''}>All Departments</option>
      ${SERVICE_LINES.map(s=>`<option ${f.serviceLine===s?'selected':''}>${s}</option>`).join('')}
    </select>
    <select class="select" onchange="setPipelineFilter('owner',this.value)">
      <option value="All">All Owners</option>
      ${owners().map(o=>`<option value="${esc(o)}" ${f.owner===o?'selected':''}>${esc(o)}</option>`).join('')}
    </select>
    <select class="select" onchange="setPipelineFilter('kind',this.value)" aria-label="Proposals or retainers">
      <option value="All" ${(f.kind||'All')==='All'?'selected':''}>Proposals &amp; Retainers</option>
      <option value="proposal" ${f.kind==='proposal'?'selected':''}>Proposals only</option>
      <option value="retainer" ${f.kind==='retainer'?'selected':''}>Retainers only</option>
    </select>
    <select class="select" onchange="setPipelineFilter('potential',this.value)">
      <option value="All" ${f.potential==='All'?'selected':''}>All Potential</option>
      ${Object.keys(PROB_LEVELS).map(lvl=>`<option value="${lvl}" ${f.potential===lvl?'selected':''}>${lvl} Potential</option>`).join('')}
    </select>
    <div style="margin-left:auto;font-size:12px;color:var(--text-3);">${list.length} of ${currentYearOpps().length} (${CURRENT_YEAR()}) · ${fmtMoney(list.reduce((s,o)=>s+(Number(o.value)||0),0))} total · ${fmtMoney(list.filter(o=>o.stage==='Won').reduce((s,o)=>s+(Number(o.value)||0),0))} commissioned</div>
  </div>`;

  if(!currentYearOpps().length){
    return emptyState('pipeline',`No ${CURRENT_YEAR()} opportunities tracked yet`,`Every pursuit starts here — from first contact to close. Add a proposal to begin building this year's pipeline. Past years live under Historical Business.`, 'openOppModal()', 'Add Proposal');
  }

  const body = `<div class="panel" style="padding:0;">
    <table>
      <thead><tr>
        <th>Opportunity</th><th>Sector</th><th>Service Line</th><th>Stage</th><th>Value</th><th>Prob.</th><th>Submitted</th><th>Owner</th>
      </tr></thead>
      <tbody>
        ${list.length ? list.sort((a,b)=>(b.createdDate||'').localeCompare(a.createdDate||'')).map(o=>`
        <tr class="row" onclick="openOppDrawer('${o.id}')">
          <td><b>${esc(o.name)}</b><div style="color:var(--text-3);font-size:11px;">${esc(o.client||'')}</div></td>
          <td>${esc(o.sector||'—')}</td>
          <td>${esc(o.serviceLine||'—')}</td>
          <td onclick="event.stopPropagation();">
            <select class="input" style="padding:4px 10px;font-size:11px;font-weight:700;border-radius:20px;width:auto;border-color:${stageColor(o.stage)};color:${stageColor(o.stage)};background:transparent;" onchange="changeOppStage('${o.id}', this.value)">
              ${STAGES.map(s=>`<option value="${s}" ${o.stage===s?'selected':''}>${stageLabel(s)}</option>`).join('')}
            </select>
          </td>
          <td style="font-family:var(--font-mono)">${fmtOppValue(o)}${phaseBadge(o)}</td>
          <td style="font-family:var(--font-mono)">${nearestProbLevel(o.probability||STAGE_PROB[o.stage]||0)}</td>
          <td>${fmtDate(o.createdDate)}</td>
          <td>${o.owner?`<span class="avatar">${initials(o.owner)}</span>`:'—'}</td>
        </tr>`).join('') : `<tr><td colspan="8" style="padding:0;border:none;">${emptyState('pipeline','No matches','Try adjusting filters or search.', null, null)}</td></tr>`}
      </tbody>
    </table>
  </div>`;

  return deptPanel + filterBar + body;
}
function filterBarShell(){ return ''; }
function riskDate(d,stage){
  if(!d) return '—';
  const days = daysUntil(d);
  let color = 'var(--text-2)';
  if(OPEN_STAGES.includes(stage) && days!==null){ if(days<0) color='var(--brick)'; else if(days<=7) color='var(--amber)'; }
  return `<span style="color:${color}">${fmtDate(d)}</span>`;
}
function stageColor(stage){
  const map={'Submitted':'var(--blue)','Won':'var(--teal)','Lost':'var(--brick)'};
  return map[stage]||'var(--text-2)';
}
function setPipelineMode(m){ state.pipelineMode=m; render(); }
function setPipelineFilter(k,v){ state.pipelineFilters[k]=v; render(); }

/* ---- Opportunity Modal (Add/Edit) ---- */
function openOppModal(id, presetServiceLine, forceStage, presetKind){
  const editing = id ? state.opportunities.find(o=>o.id===id) : null;
  const o = editing || {id:uid('opp'),name:'',client:'',sector:SECTORS[0],serviceLine:presetServiceLine||SERVICE_LINES[0],stage:'Submitted',value:'',valueUSD:'',executionFees:'',country:'EGY',contractStatus:'',probability:STAGE_PROB['Submitted'],owner:'',createdDate:yearDefaultDate(),expectedCloseDate:'',notes:''};
  const displayStage = forceStage || o.stage;
  const showShare = (o.serviceLine==='Cross-Practice');
  const ret = editing ? isRetainer(o) : presetKind==='retainer';
  const thisMonth = new Date().toISOString().slice(0,7);
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal">
      <div class="modal-head"><div class="modal-title" id="opp-modal-title">${editing?(forceStage?'Complete &amp; Submit':(ret?'Edit Retainer':'Edit Proposal')):(ret?'New Retainer Client':'New Proposal')}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        ${forceStage?`<div class="section-note" style="margin-bottom:14px;">Fill in the remaining details to submit this proposal — it will be logged straight into the Proposal Library.</div>`:''}        <div class="field"><label>Type</label>
          <div class="kind-toggle" role="radiogroup" aria-label="Type">
            <label class="kind-opt"><input type="radio" name="f-kind" value="proposal" ${ret?'':'checked'} onchange="oppKindChanged(${editing?'true':'false'})"><span>Proposal</span></label>
            <label class="kind-opt"><input type="radio" name="f-kind" value="retainer" ${ret?'checked':''} onchange="oppKindChanged(${editing?'true':'false'})"><span>Retainer client</span></label>
          </div>
        </div>
        <div id="retainer-fields" style="display:${ret?'block':'none'}">
          <div class="field-row">
            <div class="field"><label for="f-ret-start">Start month</label><input type="month" id="f-ret-start" value="${esc((o.retainerStart||thisMonth).slice(0,7))}" oninput="updateRetainerPreview()"></div>
            <div class="field"><label for="f-ret-end">End month</label><input type="month" id="f-ret-end" value="${esc((o.retainerEnd||'').slice(0,7))}" oninput="updateRetainerPreview()"></div>
          </div>
          <div id="value-row-ret"></div>
          <div class="ret-schedule-head">
            <label class="ret-manual"><input type="checkbox" id="f-ret-manual" ${isRetainerManual(o)?'checked':''} onchange="retManualChanged()"> Adjust the amount month by month</label>
            <button type="button" class="btn btn-ghost btn-sm" id="ret-equal-btn" onclick="retSplitEqually()" style="display:${isRetainerManual(o)?'inline-flex':'none'}">Split equally again</button>
          </div>
          <div class="ret-schedule" id="ret-schedule" aria-label="Amount per month"></div>
          <div class="section-note" id="ret-preview" style="margin:8px 0 14px;"></div>
        </div>
        <div class="field"><label id="f-name-label">${ret?'Retainer name':'Proposal Name'}</label><input type="text" id="f-name" value="${esc(o.name)}" placeholder="e.g. Retail Growth Strategy — Client X"></div>
        <div class="field-row">
          <div class="field"><label>Client</label><input type="text" id="f-client" value="${esc(o.client)}" placeholder="Client name"></div>
          <div class="field"><label>Category / Industry</label><select class="input" id="f-sector">${SECTORS.map(s=>`<option ${o.sector===s?'selected':''}>${s}</option>`).join('')}</select></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Department</label><select class="input" id="f-service" onchange="document.getElementById('share-fields').style.display=(this.value==='Cross-Practice')?'grid':'none'">${SERVICE_LINES.map(s=>`<option ${o.serviceLine===s?'selected':''}>${s}</option>`).join('')}</select></div>
          <div class="field"><label>Status</label><select class="input" id="f-stage" onchange="document.getElementById('prob-field-wrap').style.display=(this.value==='Won'||this.value==='Lost')?'none':'block';">${STAGES.map(s=>`<option value="${s}" ${displayStage===s?'selected':''}>${stageLabel(s)}</option>`).join('')}</select></div>
        </div>
        <div class="field-row" id="share-fields" style="display:${showShare?'grid':'none'}">
          <div class="field"><label>Consulting Share (%)</label><input type="number" id="f-consulting-share" min="0" max="100" value="${o.consultingShare||''}" placeholder="0"></div>
          <div class="field"><label>Pulse Share (%)</label><input type="number" id="f-pulse-share" min="0" max="100" value="${o.pulseShare||''}" placeholder="0"></div>
        </div>
        <div id="value-row-home"></div>
        <div class="field-row" id="value-row">
          <div class="field"><label id="f-value-label">${ret?'Total contract value (EGP)':'Value (EGP)'}</label><input type="number" id="f-value" value="${o.value}" placeholder="0" oninput="updateRetainerPreview()"></div>
          <div class="field"><label>Value ($)</label><input type="number" id="f-value-usd" value="${o.valueUSD||''}" placeholder="Optional"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Execution Fees</label><input type="number" id="f-exec-fees" value="${o.executionFees||''}" placeholder="Optional"></div>
          <div class="field"><label>Country</label><input type="text" id="f-country" value="${esc(o.country||'EGY')}" placeholder="EGY"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Responsible Person</label><input type="text" id="f-owner" value="${esc(o.owner)}" placeholder="BD lead / caliber" list="owner-list">
            <datalist id="owner-list">${owners().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
          </div>
          <div class="field" id="close-field" style="display:${ret?'none':'block'}"><label>Month / Expected Close</label><input type="date" id="f-close" value="${o.expectedCloseDate||''}"></div>
        </div>
        <div class="field" id="prob-field-wrap" style="display:${(displayStage==='Won'||displayStage==='Lost')?'none':'block'}">
          <label>Win Probability</label>
          <select class="input" id="f-prob">
            ${Object.entries(PROB_LEVELS).map(([label,val])=>`<option value="${val}" ${nearestProbLevel(forceStage?STAGE_PROB[displayStage]:(o.probability||STAGE_PROB[o.stage]||0))===label?'selected':''}>${label}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>Contract Status &amp; Formulation</label><textarea id="f-contract-status" placeholder="e.g. Awaiting signature, MSA in legal review...">${esc(o.contractStatus||'')}</textarea></div>
        <div class="field"><label>Notes</label><textarea id="f-notes" placeholder="Context, key contacts, competitive situation...">${esc(o.notes||'')}</textarea></div>
      </div>
      <div class="modal-foot">
        ${editing?`<button class="btn btn-danger" onclick="deleteOpp('${o.id}')">Delete</button>`:''}
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" id="opp-save-btn" onclick="saveOpp('${o.id}', ${editing?'true':'false'})">${editing?'Save Changes':(ret?'Add Retainer':'Add Proposal')}</button>
      </div>
    </div>
  </div>`;
  if(ret && !editing){ const st = document.getElementById('f-stage'); if(st && !forceStage){ st.value = 'Won'; st.onchange(); } }
  state.retAmounts = isRetainerManual(o) ? Object.assign({}, o.retainerAmounts) : null;
  updateRetainerPreview();
}
function selectedOppKind(){ const r = document.querySelector('input[name="f-kind"]:checked'); return r ? r.value : 'proposal'; }
function oppKindChanged(editing){
  const ret = selectedOppKind()==='retainer';
  const show = (id, on, how) => { const el = document.getElementById(id); if(el) el.style.display = on ? (how||'block') : 'none'; };
  show('retainer-fields', ret); show('close-field', !ret);
  const set = (id, txt) => { const el = document.getElementById(id); if(el) el.textContent = txt; };
  set('f-name-label', ret ? 'Retainer name' : 'Proposal Name');
  set('f-value-label', ret ? 'Total contract value (EGP)' : 'Value (EGP)');
  if(!editing){
    set('opp-modal-title', ret ? 'New Retainer Client' : 'New Proposal');
    set('opp-save-btn', ret ? 'Add Retainer' : 'Add Proposal');
    // A retainer being added is usually signed already; a new proposal starts as submitted.
    const st = document.getElementById('f-stage');
    if(st){ st.value = ret ? 'Won' : 'Submitted'; st.onchange(); }
  }
  updateRetainerPreview();
}
/* ---- Retainer schedule in the form ---- */
// state.retAmounts holds the hand-set amounts while the form is open (null = equal split).
function retFormMonths(){
  const start = (document.getElementById('f-ret-start')||{}).value, end = (document.getElementById('f-ret-end')||{}).value;
  if(!start || !end || end < start) return [];
  return retainerMonthList({kind:'retainer', retainerStart:start, retainerEnd:end});
}
function retManualOn(){ const c = document.getElementById('f-ret-manual'); return !!(c && c.checked); }
function retFormTotal(){ return Number((document.getElementById('f-value')||{}).value)||0; }
function retEqualAmounts(months, total){
  // Whole pounds, with any remainder on the last month, so the months always add up to the total.
  const base = Math.floor(total / months.length), out = {};
  months.forEach((ym,i)=>{ out[ym] = i===months.length-1 ? total - base*(months.length-1) : base; });
  return out;
}
function retManualChanged(){
  const months = retFormMonths();
  state.retAmounts = retManualOn() ? retEqualAmounts(months, retFormTotal()) : null;
  updateRetainerPreview();
}
function retSplitEqually(){
  const months = retFormMonths();
  const total = months.reduce((s,ym)=>s+(Number((state.retAmounts||{})[ym])||0),0);
  state.retAmounts = retEqualAmounts(months, total);
  updateRetainerPreview();
}
function retMonthInput(ym, v){
  if(!state.retAmounts) state.retAmounts = {};
  state.retAmounts[ym] = Number(v)||0;
  const total = retFormMonths().reduce((s,m)=>s+(Number(state.retAmounts[m])||0),0);
  const val = document.getElementById('f-value'); if(val) val.value = Math.round(total*100)/100;
  retPreviewText();
}
// For a retainer, the value sits right under the start and end months; for a proposal, in its usual place.
function placeValueRow(){
  const row = document.getElementById('value-row'), ret = selectedOppKind()==='retainer';
  const anchor = document.getElementById(ret ? 'value-row-ret' : 'value-row-home');
  if(row && anchor && row.previousElementSibling!==anchor) anchor.after(row);
}
function updateRetainerPreview(){
  const box = document.getElementById('ret-preview'); if(!box) return;
  placeValueRow();
  const grid = document.getElementById('ret-schedule'), manual = retManualOn();
  const months = retFormMonths();
  const val = document.getElementById('f-value');
  if(val){ val.readOnly = manual && selectedOppKind()==='retainer'; val.title = val.readOnly ? 'The total is the sum of the months below' : ''; }
  const eq = document.getElementById('ret-equal-btn'); if(eq) eq.style.display = manual ? 'inline-flex' : 'none';
  if(manual && months.length){
    // Months added by changing the dates start at the average of the months already set.
    const known = months.filter(ym=>state.retAmounts && state.retAmounts[ym]!=null);
    const avg = known.length ? known.reduce((s,ym)=>s+Number(state.retAmounts[ym]),0)/known.length : retFormTotal()/months.length;
    state.retAmounts = Object.fromEntries(months.map(ym=>[ym, state.retAmounts && state.retAmounts[ym]!=null ? Number(state.retAmounts[ym]) : Math.round(avg)]));
    if(val) val.value = Math.round(months.reduce((s,ym)=>s+state.retAmounts[ym],0)*100)/100;
  }
  const amounts = manual ? state.retAmounts : (months.length ? retEqualAmounts(months, retFormTotal()) : {});
  if(grid) grid.innerHTML = months.map(ym=>`<label class="ret-month"><span>${fmtMonthYear(ym)}</span>
    <input type="number" min="0" step="1" value="${Math.round((Number(amounts[ym])||0)*100)/100}" ${manual?'':'disabled'} data-ym="${ym}" aria-label="Amount for ${fmtMonthYear(ym)}" oninput="retMonthInput('${ym}', this.value)"></label>`).join('');
  retPreviewText();
}
function retPreviewText(){
  const box = document.getElementById('ret-preview'); if(!box) return;
  const start = (document.getElementById('f-ret-start')||{}).value, end = (document.getElementById('f-ret-end')||{}).value;
  if(!start || !end){ box.textContent = 'Pick the start and end month. The total contract value is split equally across the months.'; return; }
  if(end < start){ box.innerHTML = '<span style="color:var(--brick)">The end month is before the start month.</span>'; return; }
  const months = retFormMonths(), manual = retManualOn(), total = retFormTotal(), n = months.length;
  const amounts = manual ? (state.retAmounts||{}) : retEqualAmounts(months, total);
  const byYear = {};
  months.forEach(ym=>{ const y = yearOf(ym); byYear[y] = (byYear[y]||0) + (Number(amounts[ym])||0); });
  box.innerHTML = `${n} month${n===1?'':'s'} · ${manual?'total '+fmtMoney(total)+', about ':''}<b>${fmtMoney(total/n)}</b> a month${manual?' on average':''}` + ' · ' + Object.entries(byYear).map(([y,v])=>`${y}: ${fmtMoney(v)}`).join(' · ');
}
function closeModal(){ document.getElementById('modal-root').innerHTML=''; }

function saveOpp(id, editing){
  const name = document.getElementById('f-name').value.trim();
  const kind = selectedOppKind();
  if(!name){ showToast(kind==='retainer' ? 'Retainer name is required' : 'Proposal name is required'); return; }
  const retStart = (document.getElementById('f-ret-start')||{}).value || '', retEnd = (document.getElementById('f-ret-end')||{}).value || '';
  if(kind==='retainer'){
    if(!retStart || !retEnd){ showToast('Pick the retainer start and end month'); return; }
    if(retEnd < retStart){ showToast('The end month is before the start month'); return; }
  }
  const rec = {
    id, name,
    client: document.getElementById('f-client').value.trim(),
    owner: document.getElementById('f-owner').value.trim(),
    sector: document.getElementById('f-sector').value,
    serviceLine: document.getElementById('f-service').value,
    stage: document.getElementById('f-stage').value,
    probability: (function(){
      const stage = document.getElementById('f-stage').value;
      if(stage==='Won') return 100;
      if(stage==='Lost') return 0;
      return Number(document.getElementById('f-prob').value) || PROB_LEVELS.Medium;
    })(),
    value: Number(document.getElementById('f-value').value)||0,
    valueUSD: Number(document.getElementById('f-value-usd').value)||0,
    executionFees: Number(document.getElementById('f-exec-fees').value)||0,
    country: document.getElementById('f-country').value.trim() || 'EGY',
    contractStatus: document.getElementById('f-contract-status').value.trim(),
    consultingShare: Number(document.getElementById('f-consulting-share').value)||0,
    pulseShare: Number(document.getElementById('f-pulse-share').value)||0,
    expectedCloseDate: kind==='retainer' ? retStart+'-01' : document.getElementById('f-close').value,
    notes: document.getElementById('f-notes').value.trim(),
    createdDate: editing ? (state.opportunities.find(o=>o.id===id)||{}).createdDate : (kind==='retainer' ? retStart+'-01' : yearDefaultDate()),
    kind,
    retainerStart: kind==='retainer' ? retStart : '',
    retainerEnd: kind==='retainer' ? retEnd : ''
  };
  if(kind==='retainer') rec.phasing = null;   // a retainer's own months replace any fee split
  const manualMonths = kind==='retainer' && retManualOn() ? retFormMonths() : [];
  rec.retainerManual = manualMonths.length>0;
  rec.retainerAmounts = rec.retainerManual ? Object.fromEntries(manualMonths.map(ym=>[ym, Number((state.retAmounts||{})[ym])||0])) : null;
  if(rec.retainerManual) rec.value = manualMonths.reduce((s,ym)=>s+rec.retainerAmounts[ym],0);
  state.retAmounts = null;
  if(editing){
    const idx = state.opportunities.findIndex(o=>o.id===id);
    const prevStage = state.opportunities[idx].stage;
    // Keep what the form doesn't show (fee split, department amounts, when it was added, links).
    state.opportunities[idx] = Object.assign({}, state.opportunities[idx], rec);
    if(prevStage!==rec.stage){
      logActivity(rec.stage==='Won'?'win':rec.stage==='Lost'?'loss':'update', `<b>${esc(rec.name)}</b> moved to <b>${esc(stageLabel(rec.stage))}</b>`);
    } else {
      logActivity('update', `<b>${esc(rec.name)}</b> was updated`);
    }
  } else {
    rec.addedAt = Date.now();
    state.opportunities.unshift(rec);
    logActivity('create', kind==='retainer'
      ? `Retainer client <b>${esc(rec.name)}</b> added (${esc(retainerLabel(rec))})`
      : `<b>${esc(rec.name)}</b> added to pipeline (${esc(rec.stage)})`);
  }
  saveKey('bdos:opportunities', state.opportunities);

  let jumpToProposal = null;
  {
    const {proposal, created} = ensureProposalForOpp(rec);
    if(created){
      logActivity('proposal', `<b>${esc(rec.name)}</b> was logged to the Proposal Library`);
      if(kind!=='retainer') jumpToProposal = proposal.id;
    }
  }

  closeModal();
  if(jumpToProposal){
    showToast('Submitted — now in the Proposal Library');
    setView('library');
    requestAnimationFrame(()=> openProposalDrawer(jumpToProposal));
  } else {
    render();
    showToast(kind==='retainer' ? (editing?'Retainer updated':'Retainer client added') : (editing?'Proposal updated':'Proposal added'));
  }
}
function deleteOpp(id){
  const o = state.opportunities.find(x=>x.id===id);
  state.opportunities = state.opportunities.filter(x=>x.id!==id);
  saveKey('bdos:opportunities', state.opportunities);
  if(o) logActivity('update', `<b>${esc(o.name)}</b> was removed from pipeline`);
  closeModal(); closeDrawer(); render();
  showToast('Opportunity deleted');
}

/* ---- Inline stage change (pipeline table) ---- */
function changeOppStage(id, newStage){
  const o = state.opportunities.find(x=>x.id===id);
  if(!o || o.stage===newStage) return;
  if(newStage==='Won' && o.serviceLine==='Cross-Practice'){
    openCrossPracticeSplitModal(id);
    return;
  }
  applyStageChange(id, newStage);
}
function applyStageChange(id, newStage, split){
  const idx = state.opportunities.findIndex(o=>o.id===id);
  if(idx<0) return;
  const o = state.opportunities[idx];
  o.stage = newStage;
  o.probability = newStage==='Won' ? 100 : newStage==='Lost' ? 0 : STAGE_PROB['Submitted'];
  if(split){
    o.consultingSplitValue = split.consultingVal;
    o.pulseSplitValue = split.pulseVal;
  }
  saveKey('bdos:opportunities', state.opportunities);
  const proposal = state.proposals.find(p=>p.opportunityId===id);
  if(proposal){
    proposal.outcome = newStage;
    saveKey('bdos:proposals', state.proposals);
  }
  logActivity(newStage==='Won'?'win':newStage==='Lost'?'loss':'update', `<b>${esc(o.name)}</b> moved to <b>${esc(stageLabel(newStage))}</b>`);
  render();
  showToast(`Marked as ${stageLabel(newStage)}`);
}
function openCrossPracticeSplitModal(id, markWonAfter){
  const o = state.opportunities.find(x=>x.id===id);
  if(!o) return;
  markWonAfter = markWonAfter===undefined ? (o.serviceLine==='Cross-Practice' && o.stage!=='Won') : markWonAfter;
  const totalVal = Number(o.value)||0;
  let defaultConsulting, defaultPulse;
  if(hasDeptSplit(o)){
    defaultConsulting = Number(o.consultingSplitValue)||0;
    defaultPulse = Number(o.pulseSplitValue)||0;
  } else if(o.serviceLine==='Consulting'){
    defaultConsulting = totalVal; defaultPulse = 0;
  } else if(o.serviceLine==='Pulse'){
    defaultConsulting = 0; defaultPulse = totalVal;
  } else {
    defaultConsulting = Math.round(totalVal/2); defaultPulse = totalVal - Math.round(totalVal/2);
  }
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this){ closeModal(); render(); }">
    <div class="modal" style="width:440px;">
      <div class="modal-head"><div class="modal-title">Split Value — Consulting vs. Pulse</div><div class="close-x" onclick="closeModal();render();">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="section-note">${esc(o.name)} is worth ${fmtMoney(totalVal)}. Enter how it splits between Consulting and Pulse so it's reflected correctly in the ${CURRENT_YEAR()} Company Target.</div>
        <div class="field-row">
          <div class="field"><label>Consulting Value (EGP)</label><input type="number" id="split-consulting" value="${defaultConsulting}"></div>
          <div class="field"><label>Pulse Value (EGP)</label><input type="number" id="split-pulse" value="${defaultPulse}"></div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal();render();">Cancel</button>
        <button class="btn btn-primary" onclick="confirmCrossPracticeSplit('${id}', ${markWonAfter?'true':'false'})">${markWonAfter?'Mark as Commissioned':'Save Split'}</button>
      </div>
    </div>
  </div>`;
}
function confirmCrossPracticeSplit(id, markWonAfter){
  const consultingVal = Number(document.getElementById('split-consulting').value)||0;
  const pulseVal = Number(document.getElementById('split-pulse').value)||0;
  if(markWonAfter){
    applyStageChange(id, 'Won', {consultingVal, pulseVal});
  } else {
    const o = state.opportunities.find(x=>x.id===id);
    if(o){
      o.consultingSplitValue = consultingVal;
      o.pulseSplitValue = pulseVal;
      saveKey('bdos:opportunities', state.opportunities);
      logActivity('update', `Value split updated for <b>${esc(o.name)}</b>`);
    }
    closeModal();
    render();
    showToast('Split saved');
  }
}

/* ---- Opportunity Drawer (detail view) ---- */
function openOppDrawer(id, fromList){
  const o = state.opportunities.find(x=>x.id===id);
  if(!o) return;
  if(!fromList) state.drillSpec = null;
  const meetings = meetingsMentioning(o);
  const linkedProposals = state.proposals.filter(p=>p.opportunityId===id);
  document.getElementById('modal-root').innerHTML = `
  <div class="drawer-overlay" onclick="closeDrawer()"></div>
  <div class="drawer">
    <div class="modal-head">
      <div>${state.drillSpec?`<button class="drawer-back" onclick="drillBack()">← Back to ${esc(state.drillSpec.title||'the list')}</button>`:''}<div class="modal-title">${esc(o.name)}</div><div style="font-size:12px;color:var(--text-3);margin-top:3px;">${clientLink(o.client)}</div></div>
      <div class="close-x" onclick="closeDrawer()">${ICONS.x}</div>
    </div>
    <div class="modal-body">
      <div style="display:flex;gap:8px;margin-bottom:18px;flex-wrap:wrap;">${stagePill(o.stage)}${isRetainer(o)?`<span class="pill pill-neutral drill retainer-pill" onclick="drill(${esc(JSON.stringify({title:'Retainer clients in '+oppYear(o), kind:'retainer', year:oppYear(o)}))})">↻ Retainer</span>`:''}<span class="pill pill-neutral drill" onclick="drill(${esc(JSON.stringify({title:(o.sector||'Other')+' proposals in '+oppYear(o), sector:o.sector||'Other', year:oppYear(o)}))})">${esc(o.sector||'—')}</span>${o.serviceLine?`<span class="pill pill-neutral drill" onclick="drill(${esc(JSON.stringify({title:o.serviceLine+' proposals in '+oppYear(o), serviceLine:o.serviceLine, year:oppYear(o)}))})">${esc(o.serviceLine)}</span>`:'<span class="pill pill-neutral">—</span>'}</div>
      <div class="grid-3" style="margin-bottom:18px;">
        <div class="kpi-card" style="padding:12px;"><div class="kpi-label" style="margin-bottom:4px;">Value</div><div style="font-family:var(--font-mono);font-size:16px;color:var(--parchment)">${fmtOppValue(o)}</div></div>
        <div class="kpi-card" style="padding:12px;"><div class="kpi-label" style="margin-bottom:4px;">Potential</div><div style="font-family:var(--font-mono);font-size:16px;color:var(--parchment)">${nearestProbLevel(o.probability||0)}</div></div>
        <div class="kpi-card" style="padding:12px;"><div class="kpi-label" style="margin-bottom:4px;">Weighted</div><div style="font-family:var(--font-mono);font-size:16px;color:var(--parchment)">${fmtMoney((o.value||0)*((o.probability||0)/100))}</div></div>
      </div>
      <div class="field"><label>Owner</label><div style="font-size:13px;">${o.owner?`<span class="avatar" style="margin-right:8px;">${initials(o.owner)}</span>${ownerLink(o.owner)}`:'Unassigned'}</div></div>
      <div class="field-row">
        <div class="field"><label>Created</label><div style="font-size:13px;">${fmtDate(o.createdDate)}</div></div>
        <div class="field"><label>Expected Close</label><div style="font-size:13px;">${riskDate(o.expectedCloseDate,o.stage)}</div></div>
      </div>
      ${(o.valueUSD||o.executionFees)?`<div class="field-row">
        ${o.valueUSD?`<div class="field"><label>Value ($)</label><div style="font-size:13px;font-family:var(--font-mono);">$${Number(o.valueUSD).toLocaleString()}</div></div>`:'<div></div>'}
        ${o.executionFees?`<div class="field"><label>Execution Fees</label><div style="font-size:13px;font-family:var(--font-mono);">${fmtMoney(o.executionFees)}</div></div>`:'<div></div>'}
      </div>`:''}
      ${(o.consultingShare||o.pulseShare)?`<div class="field-row">
        <div class="field"><label>Consulting Share</label><div style="font-size:13px;">${o.consultingShare||0}%</div></div>
        <div class="field"><label>Pulse Share</label><div style="font-size:13px;">${o.pulseShare||0}%</div></div>
      </div>`:''}
      <div class="field">
        <label>Value Split (Consulting vs. Pulse)</label>
        <div style="font-size:13px;display:flex;justify-content:space-between;align-items:center;">
          ${hasDeptSplit(o) ? `<span>${fmtMoney(o.consultingSplitValue||0)} Consulting · ${fmtMoney(o.pulseSplitValue||0)} Pulse</span>` : `<span style="color:${o.stage==='Won'?'var(--brick)':'var(--text-3)'};">${o.stage==='Won'?'Not split — using service line default in the target breakdown':'No split set'}</span>`}
          <button class="btn btn-ghost btn-sm" onclick="closeDrawer();openCrossPracticeSplitModal('${o.id}', false)">${hasDeptSplit(o)?'Edit':'Add'} Split</button>
        </div>
      </div>
      ${isRetainer(o) ? `<div class="field"><label>Retainer</label><div style="font-size:13px;">${esc(retainerLabel(o))}</div>
        <div style="font-size:11.5px;color:var(--text-3);margin-top:4px;">${Object.entries(retainerByYear(o)).map(([y,v])=>`Counts ${fmtMoney(v)} in ${y}`).join(' · ')}</div>
        ${isRetainerManual(o)?`<details style="margin-top:6px;font-size:12px;"><summary style="cursor:pointer;color:var(--text-2);">Amount per month</summary><div class="ret-schedule ret-schedule-ro">${retainerSchedule(o).map(p=>`<div class="ret-month"><span>${fmtMonthYear(p.ym)}</span><b>${fmtMoney(p.amount)}</b></div>`).join('')}</div></details>`:''}
        ${canEdit()?`<button class="btn btn-ghost btn-sm" style="margin-top:6px;" onclick="closeDrawer();openOppModal('${o.id}')">Adjust months</button>`:''}</div>` : `<div class="field">
        <label>Fee Phasing (which period each part counts in)</label>
        <div style="font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
          ${isPhased(o) ? `<span>${o.phasing.map(p=>`<b>Q${p.q} ${p.year}</b> ${Math.round(p.pct*10)/10}% (${fmtMoney((Number(o.value)||0)*p.pct/100)})`).join(' · ')}</span>` : `<span style="color:var(--text-3);">Counted in full in ${oppYear(o)||'its year'}.</span>`}
          <button class="btn btn-ghost btn-sm" onclick="closeDrawer();openPhasingModal('${o.id}', false)">${isPhased(o)?'Edit':'Split'} fee</button>
        </div>
      </div>`}
      ${o.country && o.country!=='EGY' ? `<div class="field"><label>Country</label><div style="font-size:13px;">${esc(o.country)}</div></div>` : ''}
      ${o.contractStatus?`<div class="field"><label>Contract Status &amp; Formulation</label><div style="font-size:12.5px;color:var(--text-2);line-height:1.6;white-space:pre-wrap;">${esc(o.contractStatus)}</div></div>`:''}
      ${o.notes?`<div class="field"><label>Notes</label><div style="font-size:12.5px;color:var(--text-2);line-height:1.6;white-space:pre-wrap;">${esc(o.notes)}</div></div>`:''}
      <div class="hairline"></div>
      <div class="field-head" style="margin-bottom:10px;"><label style="margin-bottom:0;">Linked Proposals (${linkedProposals.length})</label></div>
      ${linkedProposals.length ? linkedProposals.map(p=>`
        <div class="activity-item" style="cursor:pointer" onclick="closeDrawer();openProposalDrawer('${p.id}')">
          <span class="activity-dot" style="background:${outcomeColor(p.outcome)}"></span>
          <div><div class="activity-text"><b>${esc(p.title)}</b></div><div class="activity-time">${esc(p.outcome)} · ${fmtDate(p.submittedDate)}</div></div>
        </div>`).join('') : `<div style="font-size:12px;color:var(--text-3);">No proposals logged against this opportunity yet.</div>`}
      <div class="hairline"></div>
      <div class="field-head" style="margin-bottom:10px;"><label style="margin-bottom:0;">Discussed in BD meetings (${meetings.length})</label></div>
      <div class="drawer-meetings">${meetings.length ? meetings.map(m=>`
        <div class="activity-item" onclick="closeDrawer();openMeetingFromDrawer('${m.id}')">
          <span class="activity-dot" style="background:var(--amber)"></span>
          <div><div class="activity-text"><b>${esc(meetingTitle(m))}</b></div><div class="activity-time">${fmtDate(m.date)}</div></div>
        </div>`).join('') : `<div style="font-size:12px;color:var(--text-3);">Not on any BD meeting agenda yet.</div>`}</div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeDrawer();openProposalModal(null,'${o.id}')">Log Proposal</button>
      <button class="btn btn-primary" onclick="closeDrawer();openOppModal('${o.id}')">Edit</button>
    </div>
  </div>`;
}
function closeDrawer(){ state.drillSpec = null; document.getElementById('modal-root').innerHTML=''; }
function outcomeColor(o){ return o==='Won'?'var(--teal)':o==='Lost'?'var(--brick)':'var(--blue)'; }

/* ---- Department split and status chips (Proposal Pipeline and Proposal Library) ---- */
const DEPT_UI_COLORS = {'Consulting':'var(--brass)', 'Pulse':'#9F9AE3', 'Cross-Practice':'#811A1B'};
const DEPT_ORDER = ['Consulting','Pulse','Cross-Practice'];
/**
 * Cards for Total and each department: proposals and their value, commissioned and its value.
 * `recs` are opportunity-shaped ({serviceLine, value, stage, consultingSplitValue, pulseSplitValue}).
 * Under the cards, commissioned value is shared out between Consulting and Pulse, with Cross-Practice
 * deals split by the amounts entered on each deal.
 */
function deptSplitHTML(recs, active, setFn, opts){
  opts = opts || {};
  const v = o => Number(o.value)||0;
  const cards = [{key:'All', label:'Total'}].concat(DEPT_ORDER.map(d=>({key:d, label:d}))).map(d=>{
    const items = d.key==='All' ? recs : recs.filter(o=>o.serviceLine===d.key);
    const won = items.filter(o=>o.stage==='Won');
    const isActive = (active||'All')===d.key;
    const color = d.key==='All' ? 'var(--line-bright)' : DEPT_UI_COLORS[d.key];
    return `<div class="kpi-card dept-card ${isActive?'active':''}" data-dept="${d.key}" style="border-left:4px solid ${color};${isActive?'box-shadow:0 0 0 2px '+(d.key==='All'?'var(--text-1)':color)+' inset;':''}" onclick="${setFn}('${d.key}')" role="button" tabindex="0" aria-pressed="${isActive}">
      ${opts.addFor && d.key!=='All' ? `<button class="btn-icon-add" title="New ${esc(d.label)} proposal" onclick="event.stopPropagation();openOppModal(null,'${d.key}')">+</button>` : ''}
      <div class="kpi-label" style="margin-bottom:6px;">${esc(d.label)}</div>
      <div class="dept-line"><span>Proposals</span><b>${items.length}</b><em>${fmtMoney(items.reduce((s,o)=>s+v(o),0))}</em></div>
      <div class="dept-line won"><span>Commissioned</span><b>${won.length}</b><em>${fmtMoney(won.reduce((s,o)=>s+v(o),0))}</em></div>
      ${(()=>{ const h = hitStats(items);
        return `<div class="dept-line hit" ${tipAttr(d.label+' hit rate', [['By number', h.vol==null?'—':`${h.vol}% (${h.won} of ${h.sent})`],['By value', h.val==null?'—':`${h.val}% (${fmtMoney(h.wonVal)} of ${fmtMoney(h.sentVal)})`],['Still pending', h.pending]], 'Commissioned ÷ all proposals sent. Pending proposals count as not won yet.')}><span>Hit rate</span><b>${h.vol==null?'—':h.vol+'%'}</b><em>${h.val==null?'by value —':'by value '+h.val+'%'}</em></div>`; })()}
    </div>`;
  }).join('');
  // The bar follows the selected card: all departments, or how Cross-Practice work is shared out.
  // A Consulting or Pulse card on its own has nothing to share out, so the bar is left off.
  const scope = active || 'All';
  if(scope==='Consulting' || scope==='Pulse') return `<div class="kpi-row dept-row dept-split">${cards}</div>`;
  const won = recs.filter(o=>o.stage==='Won' && (scope==='All' || o.serviceLine===scope));
  let c = 0, p = 0, unsplit = 0;
  won.forEach(o=>{ const d = deptContribution(o); c += d.consulting; p += d.pulse; if(o.serviceLine==='Cross-Practice' && !hasDeptSplit(o)) unsplit += v(o); });
  const tot = c + p, cPct = tot ? Math.round(c/tot*100) : 0;
  const bar = `<div class="dept-vs" ${tipAttr('Commissioned value by department', [['Consulting', fmtMoney(c)+(tot?' ('+cPct+'%)':'')],['Pulse', fmtMoney(p)+(tot?' ('+(100-cPct)+'%)':'')]].concat(unsplit?[['Cross-Practice not split yet', fmtMoney(unsplit)]]:[]), 'Cross-Practice deals count toward Consulting and Pulse by the amounts entered on each deal.')}>
    <div class="dept-vs-head"><span>${scope==='All' ? `All commissioned work (${fmtMoney(tot+unsplit)}), with Cross-Practice shared out:` : `Commissioned Cross-Practice work (${fmtMoney(tot+unsplit)}), shared out:`} <b style="color:var(--brass)">Consulting ${fmtMoney(c)}</b> vs. <b style="color:#9F9AE3">Pulse ${fmtMoney(p)}</b></span>${unsplit?`<span style="color:var(--text-3);">Cross-Practice not split yet: ${fmtMoney(unsplit)}</span>`:''}</div>
    <div class="dept-vs-bar"><div style="width:${tot?cPct:50}%;background:var(--brass);"></div><div style="width:${tot?100-cPct:50}%;background:#9F9AE3;"></div></div>
  </div>`;
  return `<div class="kpi-row dept-row dept-split">${cards}</div>${bar}`;
}
/** Status chips with counts: All, Pending, Commissioned, Lost. */
function statusChipsHTML(recs, active, setFn, deptLabel){
  const n = st => st==='All' ? recs.length : recs.filter(o=>o.stage===st).length;
  return `<div class="status-chips" role="group" aria-label="Filter by status"><span class="status-scope">Status${deptLabel && deptLabel!=='All' ? ' in '+esc(deptLabel) : ', all departments'}:</span>${['All'].concat(STAGES).map(st=>`<div class="chip ${(active||'All')===st?'active':''}" onclick="${setFn}('${st}')">${st==='All'?'All statuses':esc(stageLabel(st))} <span class="chip-count">${n(st)}</span></div>`).join('')}</div>`;
}
function setPipelineDept(k){ setPipelineFilter('serviceLine', k); }
function setPipelineStatus(k){ setPipelineFilter('stage', k); }
