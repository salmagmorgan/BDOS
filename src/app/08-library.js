/* ===================== PROPOSAL LIBRARY ===================== */
// The library opens on the year being viewed; "All years" shows every proposal ever logged.
function libYear(){ const y = state.libraryFilters.year; return y==null ? CURRENT_YEAR() : y; }
function filteredProposals(skip){
  skip = skip || {};
  let list = state.proposals.slice();
  const f = state.libraryFilters;
  const y = libYear();
  if(y!=='All') list = list.filter(p=>propYear(p)===Number(y));
  if(f.sector!=='All') list = list.filter(p=>p.sector===f.sector);
  if(!skip.outcome && f.outcome!=='All') list = list.filter(p=>p.outcome===f.outcome);
  if(!skip.serviceLine && f.serviceLine!=='All') list = list.filter(p=>p.serviceLine===f.serviceLine);
  if(f.tag!=='All') list = list.filter(p=>(p.tags||[]).includes(f.tag));
  if(hasSearch()) list = list.filter(p=>searchMatches(propHay(p)));
  return list.sort((a,b)=> new Date(b.submittedDate||0) - new Date(a.submittedDate||0));
}

function renderLibrary(){
  if(!state.proposals.length){
    return emptyState('library','The knowledge base starts empty','Log every proposal you submit — won or lost — to build a searchable archive that prevents duplicated work and captures what wins.', 'openProposalModal()', 'Log Proposal');
  }
  const list = filteredProposals();
  const f = state.libraryFilters;
  const tags = allTags();

  // Opportunity-shaped records for the department cards (fee and Consulting / Pulse amounts from the linked deal).
  const asRec = p => { const o = state.opportunities.find(x=>x.id===p.opportunityId);
    return Object.assign({}, o||{}, {serviceLine:p.serviceLine||(o&&o.serviceLine)||'', value:proposalFees(p).value, stage:p.outcome}); };
  const forCards = filteredProposals({outcome:true, serviceLine:true}).map(asRec);
  const forChips = filteredProposals({outcome:true}).map(asRec);
  const yearsOn = [...new Set(state.proposals.map(propYear).filter(Boolean))].sort((a,b)=>b-a);
  if(!yearsOn.includes(CURRENT_YEAR())) yearsOn.unshift(CURRENT_YEAR());
  const ySel = libYear();
  const deptBlock = `
  <div class="panel-head" style="margin-bottom:10px;">
    <div><div class="panel-title">By Department</div><div class="panel-title-sm">${ySel==='All'?'All years':ySel} · Consulting + Pulse + Cross-Practice = Total · click a card to filter</div></div>
  </div>
  ${deptSplitHTML(forCards, f.serviceLine, 'setLibDept')}
  ${statusChipsHTML(forChips, f.outcome, 'setLibStatus', f.serviceLine)}`;
  const filterBar = deptBlock + `
  <div class="filter-bar">
    <select class="select" aria-label="Year" onchange="setLibFilter('year', this.value==='All'?'All':Number(this.value))">
      ${yearsOn.map(y=>`<option value="${y}" ${String(ySel)===String(y)?'selected':''}>${y}${y===CURRENT_YEAR()?' (this year)':''}</option>`).join('')}
      <option value="All" ${ySel==='All'?'selected':''}>All years</option>
    </select>
    <select class="select" onchange="setLibFilter('sector',this.value)">
      <option value="All">All Sectors</option>
      ${SECTORS.map(s=>`<option ${f.sector===s?'selected':''}>${s}</option>`).join('')}
    </select>
    <div style="margin-left:auto;font-size:12px;color:var(--text-3);">${list.length} shown · ${fmtMoney(list.reduce((s,p)=>s+proposalFees(p).value,0))} total · ${fmtMoney(list.filter(p=>p.outcome==='Won').reduce((s,p)=>s+proposalFees(p).value,0))} commissioned</div>
  </div>`;

  const byYear = {};
  list.forEach(p=>{
    const y = propYear(p) || 'Undated';
    (byYear[y] = byYear[y] || []).push(p);
  });
  const years = Object.keys(byYear).sort((a,b)=>Number(b)-Number(a));

  const cardsFor = items => `<div class="card-grid">
    ${items.map(p=>`
    <div class="prop-card" onclick="openProposalDrawer('${p.id}')">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
        <div class="prop-card-title">${esc(p.title)}</div>
        <span class="pill ${p.outcome==='Won'?'pill-teal':p.outcome==='Lost'?'pill-brick':'pill-blue'}">${esc(p.outcome)}</span>
      </div>
      <div class="prop-card-client">${esc(p.client||'—')} · ${esc(p.sector||'—')}</div>
      ${(()=>{ const f=proposalFees(p); return `<div ${tipAttr('Proposal fee — '+fmtFee(f), [['Fee (EGP)', f.value?fmtMoney(f.value):'—'],['Fee ($)', f.valueUSD?fmtMoney(f.valueUSD).replace('£','$'):'—'],['Execution fees', f.executionFees?fmtMoney(f.executionFees):'—']], 'Open the proposal and use Edit fees to change it.')} style="display:flex;justify-content:space-between;align-items:center;font-size:12px;"><span style="color:var(--text-3);">Fee</span><b style="font-family:var(--font-mono);color:var(--parchment);">${fmtFee(f)}</b></div>`; })()}
      ${p.summary?`<div style="font-size:12px;color:var(--text-2);line-height:1.5;">${esc(p.summary.slice(0,110))}${p.summary.length>110?'…':''}</div>`:''}
      <div class="tag-row">${(p.tags||[]).slice(0,4).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
        <span style="font-size:10.5px;color:var(--text-3);">${fmtDate(p.submittedDate)}</span>
        <span style="display:flex;align-items:center;gap:6px;">
          ${p.pdfName?`<span style="font-size:10.5px;color:var(--text-3);" title="PDF attached">📎</span>`:''}
          ${p.team?`<span style="font-size:10.5px;color:var(--text-3);">${esc(p.team)}</span>`:''}
        </span>
      </div>
    </div>`).join('')}
  </div>`;

  const sections = years.length ? years.map((y,i)=>`
    ${i>0?`<div class="hairline" style="margin:26px 0;"></div>`:''}
    <div style="display:flex;align-items:baseline;gap:10px;margin:${i>0?'0':'18px'} 0 14px 0;">
      <div style="font-family:var(--font-display);font-size:20px;color:var(--parchment);">${esc(y)}</div>
      <div style="font-size:11px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.06em;">${byYear[y].length} proposal${byYear[y].length===1?'':'s'}${Number(y)===CURRENT_YEAR()?' · current year':''}</div>
    </div>
    ${cardsFor(byYear[y])}
  `).join('') : emptyState('library','No matches','Try adjusting filters or search.', null, null);

  const yNum = ySel==='All' ? null : Number(ySel);
  const view = yNum && state.libView==='matrix' ? 'matrix' : 'cards';
  const viewChips = yNum ? `<div class="filter-bar" style="margin-top:-4px;"><span style="font-size:12px;color:var(--text-3);">View</span>
    <div class="chip ${view==='cards'?'active':''}" onclick="setLibView('cards')">Proposal cards</div>
    <div class="chip ${view==='matrix'?'active':''}" onclick="setLibView('matrix')">By month and sector</div></div>` : '';
  if(view==='matrix'){
    const yearOpps = state.opportunities.filter(o=>oppYear(o)===yNum);
    return filterBar + viewChips + monthSectorHTML(yNum, yearOpps) + historicalProposalsHTML(yNum, yearOpps);
  }
  return filterBar + viewChips + sections;
}
function setLibView(v){ state.libView = v; state.histView = Object.assign(histView(), {month:'All', sector:'All'}); render(); }
function setLibFilter(k,v){ state.libraryFilters[k]=v; render(); }
function setLibDept(k){ setLibFilter('serviceLine', k); }
function setLibStatus(k){ setLibFilter('outcome', k); }

// A proposal's fees live on its linked opportunity (so the pipeline, targets and analytics stay in step);
// proposals with no linked opportunity keep them on the proposal itself.
function proposalFees(p){
  const o = state.opportunities.find(x=>x.id===p.opportunityId);
  return { value:Number(o?o.value:p.fee)||0, valueUSD:Number(o?o.valueUSD:p.feeUSD)||0, executionFees:Number(o?o.executionFees:p.executionFees)||0, linked:!!o };
}
function fmtFee(f){ return f.value ? fmtMoney(f.value) : f.valueUSD ? fmtMoney(f.valueUSD).replace('£','$') : '—'; }
function applyFees(p, f){
  const o = state.opportunities.find(x=>x.id===p.opportunityId);
  if(o){ o.value=f.value; o.valueUSD=f.valueUSD; o.executionFees=f.executionFees; saveKey('bdos:opportunities', state.opportunities); }
  else { p.fee=f.value; p.feeUSD=f.valueUSD; p.executionFees=f.executionFees; }
}
function feeInputsHTML(f, idp){
  return `<div class="field-row">
      <div class="field"><label>Fee (EGP)</label><input type="number" id="${idp}-egp" data-orig="${f.value}" value="${f.value||''}" placeholder="0"></div>
      <div class="field"><label>Fee ($)</label><input type="number" id="${idp}-usd" data-orig="${f.valueUSD}" value="${f.valueUSD||''}" placeholder="Only if quoted in dollars"></div>
      <div class="field"><label>Execution fees (EGP)</label><input type="number" id="${idp}-exec" data-orig="${f.executionFees}" value="${f.executionFees||''}" placeholder="Optional"></div>
    </div>`;
}
function readFeeInputs(idp){
  const g = k => document.getElementById(idp+'-'+k);
  const v = k => Number(g(k).value)||0;
  return { fees:{value:v('egp'), valueUSD:v('usd'), executionFees:v('exec')},
           changed:['egp','usd','exec'].some(k=>String(v(k))!==String(Number(g(k).dataset.orig)||0)) };
}
function openFeesModal(id){
  const p = state.proposals.find(x=>x.id===id); if(!p) return;
  const f = proposalFees(p);
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:520px;">
      <div class="modal-head"><div class="modal-title">Edit Fees</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div style="font-size:13px;color:var(--text-1);font-weight:600;margin-bottom:10px;">${esc(p.title)}</div>
        ${feeInputsHTML(f,'fee')}
        <div class="section-note" style="margin-bottom:0;">${f.linked ? 'This also updates the linked opportunity, so the pipeline, targets and analytics stay in step.' : 'This proposal has no linked opportunity, so the fees are stored on the proposal only.'}</div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveFees('${p.id}')">Save Fees</button>
      </div>
    </div>
  </div>`;
}
function saveFees(id){
  const p = state.proposals.find(x=>x.id===id); if(!p) return;
  const r = readFeeInputs('fee');
  if(r.changed){
    applyFees(p, r.fees);
    saveKey('bdos:proposals', state.proposals);
    logActivity('proposal', `Fees updated for <b>${esc(p.title)}</b> — now ${esc(fmtFee(proposalFees(p)))}`);
  }
  closeModal(); render();
  if(r.changed) openProposalDrawer(id);
  showToast(r.changed ? 'Fees updated' : 'No changes');
}
function openProposalModal(id, oppId){
  const editing = id ? state.proposals.find(p=>p.id===id) : null;
  const p = editing || {id:uid('prop'),opportunityId:oppId||'',title:'',client:'',sector:SECTORS[0],serviceLine:SERVICE_LINES[0],outcome:'Submitted',submittedDate:yearDefaultDate(),team:'',tags:[],summary:'',winLossReason:'',link:''};
  const oppOptions = currentYearOpps().map(o=>`<option value="${o.id}" ${p.opportunityId===o.id?'selected':''}>${esc(o.name)}</option>`).join('');
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal">
      <div class="modal-head"><div class="modal-title">${editing?'Edit Proposal':'Log Proposal'}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="field"><label>Proposal Title</label><input type="text" id="p-title" value="${esc(p.title)}" placeholder="e.g. Digital Transformation Roadmap — Client X"></div>
        <div class="field-row">
          <div class="field"><label>Client</label><input type="text" id="p-client" value="${esc(p.client)}"></div>
          <div class="field"><label>Linked Opportunity (optional)</label><select class="input" id="p-opp"><option value="">None</option>${oppOptions}</select></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Sector</label><select class="input" id="p-sector">${SECTORS.map(s=>`<option ${p.sector===s?'selected':''}>${s}</option>`).join('')}</select></div>
          <div class="field"><label>Service Line</label><select class="input" id="p-service">${SERVICE_LINES.map(s=>`<option ${p.serviceLine===s?'selected':''}>${s}</option>`).join('')}</select></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Outcome</label><select class="input" id="p-outcome"><option ${p.outcome==='Submitted'?'selected':''}>Submitted</option><option ${p.outcome==='Won'?'selected':''}>Won</option><option ${p.outcome==='Lost'?'selected':''}>Lost</option></select></div>
          <div class="field"><label>Submitted Date</label><input type="date" id="p-date" value="${p.submittedDate||''}"></div>
        </div>
        ${feeInputsHTML(proposalFees(p), 'pf')}
        <div class="field"><label>Team Members</label><input type="text" id="p-team" value="${esc(p.team)}" placeholder="Comma-separated names"></div>
        <div class="field"><label>Tags</label><input type="text" id="p-tags" value="${esc((p.tags||[]).join(', '))}" placeholder="e.g. carve-out, pricing-strategy, GCC"></div>
        <div class="field"><label>Executive Summary</label><textarea id="p-summary" placeholder="What was proposed, approach, key differentiators...">${esc(p.summary||'')}</textarea></div>
        <div class="field"><label>Win / Loss Reason</label><textarea id="p-reason" placeholder="Why we won or lost — pricing, relationship, scope, timing...">${esc(p.winLossReason||'')}</textarea></div>
        <div class="field"><label>Document Link</label><input type="url" id="p-link" value="${esc(p.link||'')}" placeholder="Link to full proposal document"></div>
      </div>
      <div class="modal-foot">
        ${editing?`<button class="btn btn-danger" onclick="deleteProposal('${p.id}')">Delete</button>`:''}
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveProposal('${p.id}', ${editing?'true':'false'})">${editing?'Save Changes':'Log Proposal'}</button>
      </div>
    </div>
  </div>`;
}

function saveProposal(id, editing){
  const title = document.getElementById('p-title').value.trim();
  if(!title){ showToast('Proposal title is required'); return; }
  const rec = {
    id, title,
    client: document.getElementById('p-client').value.trim(),
    opportunityId: document.getElementById('p-opp').value,
    sector: document.getElementById('p-sector').value,
    serviceLine: document.getElementById('p-service').value,
    outcome: document.getElementById('p-outcome').value,
    submittedDate: document.getElementById('p-date').value,
    team: document.getElementById('p-team').value.trim(),
    tags: document.getElementById('p-tags').value.split(',').map(t=>t.trim()).filter(Boolean),
    summary: document.getElementById('p-summary').value.trim(),
    winLossReason: document.getElementById('p-reason').value.trim(),
    link: document.getElementById('p-link').value.trim(),
  };
  const feeRead = readFeeInputs('pf');
  if(editing){
    const idx = state.proposals.findIndex(p=>p.id===id);
    const prev = state.proposals[idx];
    ['fee','feeUSD','executionFees','pdfName'].forEach(k=>{ if(prev && prev[k]!==undefined && rec[k]===undefined) rec[k]=prev[k]; });
    state.proposals[idx] = rec;
    if(feeRead.changed) applyFees(rec, feeRead.fees);
    logActivity('proposal', `<b>${esc(rec.title)}</b> was updated`);
  } else {
    state.proposals.unshift(rec);
    if(feeRead.changed) applyFees(rec, feeRead.fees);
    logActivity('proposal', `<b>${esc(rec.title)}</b> logged to proposal library`);
  }
  saveKey('bdos:proposals', state.proposals);
  closeModal(); render();
  showToast(editing?'Proposal updated':'Proposal logged');
}
function deleteProposal(id){
  const p = state.proposals.find(x=>x.id===id);
  state.proposals = state.proposals.filter(x=>x.id!==id);
  saveKey('bdos:proposals', state.proposals);
  if(p) logActivity('proposal', `<b>${esc(p.title)}</b> was removed from the library`);
  closeModal(); closeDrawer(); render();
  showToast('Proposal deleted');
}

function openProposalDrawer(id){
  const p = state.proposals.find(x=>x.id===id);
  if(!p) return;
  const opp = state.opportunities.find(o=>o.id===p.opportunityId);
  document.getElementById('modal-root').innerHTML = `
  <div class="drawer-overlay" onclick="closeDrawer()"></div>
  <div class="drawer">
    <div class="modal-head">
      <div><div class="modal-title">${esc(p.title)}</div><div style="font-size:12px;color:var(--text-3);margin-top:3px;">${esc(p.client||'—')}</div></div>
      <div class="close-x" onclick="closeDrawer()">${ICONS.x}</div>
    </div>
    <div class="modal-body">
      <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;">
        <span class="pill ${p.outcome==='Won'?'pill-teal':p.outcome==='Lost'?'pill-brick':'pill-blue'}">${esc(p.outcome)}</span>
        <span class="pill pill-neutral">${esc(p.sector||'—')}</span>
        <span class="pill pill-neutral">${esc(p.serviceLine||'—')}</span>
      </div>
      ${(()=>{ const f=proposalFees(p); return `<div class="field"><label>Fees</label>
        <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;">
          <div style="display:flex;gap:22px;flex-wrap:wrap;">
            <div><div style="font-family:var(--font-mono);font-size:17px;color:var(--parchment);">${f.value?fmtMoney(f.value):'—'}</div><div style="font-size:10.5px;color:var(--text-3);">Fee (EGP)</div></div>
            ${f.valueUSD?`<div><div style="font-family:var(--font-mono);font-size:17px;color:var(--parchment);">${fmtMoney(f.valueUSD).replace('£','$')}</div><div style="font-size:10.5px;color:var(--text-3);">Fee ($)</div></div>`:''}
            <div><div style="font-family:var(--font-mono);font-size:17px;color:var(--parchment);">${f.executionFees?fmtMoney(f.executionFees):'—'}</div><div style="font-size:10.5px;color:var(--text-3);">Execution fees</div></div>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="openFeesModal('${p.id}')">Edit fees</button>
        </div></div>`; })()}
      <div class="field-row">
        <div class="field"><label>Submitted</label><div style="font-size:13px;">${fmtDate(p.submittedDate)}</div></div>
        <div class="field"><label>Team</label><div style="font-size:13px;">${esc(p.team||'—')}</div></div>
      </div>
      ${opp?`<div class="field"><label>Linked Opportunity</label><div style="font-size:13px;color:var(--brass-bright);cursor:pointer;" onclick="closeDrawer();openOppDrawer('${opp.id}')">${esc(opp.name)} →</div></div>`:''}
      ${p.tags&&p.tags.length?`<div class="field"><label>Tags</label><div class="tag-row">${p.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div></div>`:''}
      ${p.summary?`<div class="field"><label>Executive Summary</label><div style="font-size:12.5px;color:var(--text-2);line-height:1.6;white-space:pre-wrap;">${esc(p.summary)}</div></div>`:''}
      ${p.winLossReason?`<div class="field"><label>Win / Loss Reason</label><div style="font-size:12.5px;color:var(--text-2);line-height:1.6;white-space:pre-wrap;">${esc(p.winLossReason)}</div></div>`:''}
      ${p.link?`<div class="field"><label>Document</label><a href="${esc(p.link)}" target="_blank" style="font-size:12.5px;color:var(--brass-bright);">Open document →</a></div>`:''}
      <div class="field"><label>Attachments</label>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${p.pdfName?`<div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;color:var(--text-2);"><span>📄 ${esc(p.pdfName)}</span><button class="btn btn-ghost btn-sm" onclick="openAttachment('${p.id}','pdf')">Download</button></div>`:''}
          ${!p.pdfName?`<div style="font-size:12.5px;color:var(--text-3);">No file attached yet.</div>`:''}
          <button class="btn btn-ghost btn-sm" style="align-self:flex-start;margin-top:2px;" onclick="attachFilesToProposal('${p.id}')">${ICONS.plus} Attach / Replace PDF</button>
        </div>
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn btn-ghost" onclick="closeDrawer();openProposalModal('${p.id}')">Edit</button>
    </div>
  </div>`;
}
