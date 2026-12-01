/* ===================== PREPARE & SUBMIT QUEUE ===================== */
function renderPrep(){
  const prepItems = (state.prepItems||[]).filter(p=>searchMatches(hayOf(p))).sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
  const needsOwner = prepQueue().filter(o=>searchMatches(oppHay(o)));

  const prepPanel = `
  <div class="panel">
    <div class="panel-head">
      <div><div class="panel-title">In Preparation</div><div class="panel-title-sm">Being worked on — not yet sent to the client. Full details captured now, so submitting is one click.</div></div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-ghost btn-sm" onclick="sharePrepQueue()" title="Email the whole list to the team">✉ Share list via Outlook</button>
        <button class="btn btn-primary btn-sm" onclick="openPrepItemModal()">${ICONS.plus} Add Proposal in Preparation</button>
      </div>
    </div>
    ${prepItems.length ? `<table><thead><tr><th>Proposal Name</th><th>Client</th><th>Value</th><th>Owner</th><th>Due Date</th><th></th></tr></thead><tbody>
      ${prepItems.map(p=>{
        const hasOwner = p.owner && state.team.some(t=>t.name===p.owner);
        const overdue = p.dueDate && p.dueDate < new Date().toISOString().slice(0,10);
        return `<tr class="row" onclick="openPrepItemModal('${p.id}')">
          <td><b>${esc(p.name)}</b><div style="color:var(--text-3);font-size:11px;">${esc(p.sector||'')} · ${esc(p.serviceLine||'')}</div></td>
          <td>${esc(p.client||'—')}</td>
          <td style="font-family:var(--font-mono)">${fmtMoney(p.value)}</td>
          <td>${hasOwner?`<span class="avatar" style="width:22px;height:22px;font-size:9.5px;margin-right:8px;">${initials(p.owner)}</span>${esc(p.owner)}`:'<span style="color:var(--text-3)">Unassigned</span>'}</td>
          <td style="color:${overdue?'var(--brick)':'var(--text-2)'};">${p.dueDate?fmtDate(p.dueDate):'—'}</td>
          <td style="text-align:right;white-space:nowrap;">
            <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();sharePrepItem('${p.id}')" title="Email this to the responsible person and the team">✉ Share</button>
            <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();openSubmitAttachModal('${p.id}')">Submit →</button>
          </td>
        </tr>`;
      }).join('')}
    </tbody></table>` : `<div class="empty" style="padding:20px 10px;"><div class="empty-sub">Nothing in preparation right now.</div></div>`}
  </div>`;

  const ownerPanel = `
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Submitted, Needs an Owner</div><div class="panel-title-sm">Already sent — just missing a valid caliber assigned</div></div></div>
    ${needsOwner.length ? needsOwner.map(o=>{
      const suggestion = bestAvailableOwner();
      return `<div class="activity-item" style="align-items:center;">
        <span class="activity-dot" style="background:var(--amber)"></span>
        <div style="flex:1;cursor:pointer;" onclick="openOppDrawer('${o.id}')">
          <div class="activity-text"><b>${esc(o.name)}</b> — ${esc(o.client||'')} · ${fmtOppValue(o)}</div>
          <div class="activity-time">${stagePill(o.stage)} · Unassigned</div>
        </div>
        ${suggestion ? `<button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();assignOwner('${o.id}','${esc(suggestion.name)}')">Assign to ${esc(suggestion.name)} →</button>` : ''}
      </div>`;
    }).join('') : `<div class="empty" style="padding:20px 10px;"><div class="empty-sub">Everything submitted already has an owner.</div></div>`}
  </div>`;

  if(!prepItems.length && !needsOwner.length){
    return emptyState('prep','Nothing waiting on prep','Everything is either submitted with a valid owner, or being worked on in preparation.', 'openPrepItemModal()', 'Add Proposal in Preparation');
  }
  return prepPanel + ownerPanel;
}

function openPrepItemModal(id){
  const editing = id ? (state.prepItems||[]).find(p=>p.id===id) : null;
  const p = editing || {id:uid('prep'),name:'',client:'',sector:SECTORS[0],serviceLine:SERVICE_LINES[0],value:'',owner:'',dueDate:'',notes:''};
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal">
      <div class="modal-head"><div class="modal-title">${editing?'Edit Proposal in Preparation':'Add Proposal in Preparation'}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="section-note" style="margin-bottom:14px;">Fill in as much as you have now. This stays out of the Opportunity Pipeline until you hit Submit.</div>
        <div class="field"><label>Proposal Name</label><input type="text" id="pi-name" value="${esc(p.name)}" placeholder="e.g. Retail Growth Strategy — Client X"></div>
        <div class="field-row">
          <div class="field"><label>Client</label><input type="text" id="pi-client" value="${esc(p.client)}" placeholder="Client name"></div>
          <div class="field"><label>Category / Industry</label><select class="input" id="pi-sector">${SECTORS.map(s=>`<option ${p.sector===s?'selected':''}>${s}</option>`).join('')}</select></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Department</label><select class="input" id="pi-service">${SERVICE_LINES.map(s=>`<option ${p.serviceLine===s?'selected':''}>${s}</option>`).join('')}</select></div>
          <div class="field"><label>Value (EGP)</label><input type="number" id="pi-value" value="${p.value}" placeholder="0"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Responsible Person</label><input type="text" id="pi-owner" value="${esc(p.owner)}" placeholder="Who's preparing it" list="owner-list-pi">
            <datalist id="owner-list-pi">${owners().map(x=>`<option value="${esc(x)}">`).join('')}</datalist>
          </div>
          <div class="field"><label>Due Date</label><input type="date" id="pi-due" value="${p.dueDate||''}"></div>
        </div>
        <div class="field"><label>Notes</label><textarea id="pi-notes" placeholder="Context, what's left to finish...">${esc(p.notes||'')}</textarea></div>
      </div>
      <div class="modal-foot">
        ${editing?`<button class="btn btn-danger" onclick="deletePrepItem('${p.id}')">Delete</button>`:''}
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        ${editing?`<button class="btn btn-ghost" onclick="sharePrepItem('${p.id}')">✉ Share via Outlook</button>`:''}
        ${editing?`<button class="btn btn-ghost" onclick="openSubmitAttachModal('${p.id}')">Submit to Pipeline →</button>`:''}
        <button class="btn btn-primary" onclick="savePrepItem('${p.id}', ${editing?'true':'false'})">${editing?'Save Changes':'Add to Preparation'}</button>
      </div>
    </div>
  </div>`;
}
function savePrepItem(id, editing){
  const name = document.getElementById('pi-name').value.trim();
  if(!name){ showToast('Proposal name is required'); return; }
  const rec = {
    id, name,
    client: document.getElementById('pi-client').value.trim(),
    sector: document.getElementById('pi-sector').value,
    serviceLine: document.getElementById('pi-service').value,
    value: Number(document.getElementById('pi-value').value)||0,
    owner: document.getElementById('pi-owner').value.trim(),
    dueDate: document.getElementById('pi-due').value,
    notes: document.getElementById('pi-notes').value.trim(),
  };
  state.prepItems = state.prepItems || [];
  if(editing){
    const idx = state.prepItems.findIndex(p=>p.id===id);
    state.prepItems[idx] = rec;
    logActivity('update', `<b>${esc(name)}</b> (in preparation) was updated`);
  } else {
    state.prepItems.unshift(rec);
    logActivity('create', `<b>${esc(name)}</b> added to preparation${rec.owner?` for <b>${esc(rec.owner)}</b>`:''}`);
  }
  saveKey('bdos:prepItems', state.prepItems);
  closeModal(); render();
  showToast(editing?'Preparation item updated':'Added to preparation');
}
function deletePrepItem(id){
  const p = (state.prepItems||[]).find(x=>x.id===id);
  state.prepItems = (state.prepItems||[]).filter(x=>x.id!==id);
  saveKey('bdos:prepItems', state.prepItems);
  if(p) logActivity('update', `<b>${esc(p.name)}</b> was removed from preparation`);
  closeModal(); render();
  showToast('Removed from preparation');
}
function openSubmitAttachModal(id){
  const p = (state.prepItems||[]).find(x=>x.id===id);
  if(!p) return;
  if(!p.name){ showToast('Proposal name is required'); return; }
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:460px;">
      <div class="modal-head"><div class="modal-title">Submit &amp; Attach PDF</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="section-note">Attach the final proposal PDF for <b>${esc(p.name)}</b>. Optional — you can also add it later from the Proposal Library. Max ~3MB.</div>
        <div class="field"><label>Proposal PDF</label><input type="file" id="sub-pdf" accept="application/pdf"></div>
        <div class="field"><label>Potential to Commission</label><select class="input" id="sub-potential">
          ${Object.entries(PROB_LEVELS).map(([label,val])=>`<option value="${val}" ${label==='Medium'?'selected':''}>${label}</option>`).join('')}
        </select></div>
        <div id="sub-progress" style="font-size:12px;color:var(--text-3);display:none;">Saving attachment...</div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-ghost" onclick="confirmSubmitWithAttachments('${p.id}', true)">Skip &amp; Submit</button>
        <button class="btn btn-primary" id="sub-confirm-btn" onclick="confirmSubmitWithAttachments('${p.id}', false)">Submit</button>
      </div>
    </div>
  </div>`;
}
function readFileAsDataURL(file){
  return new Promise((resolve,reject)=>{
    const reader = new FileReader();
    reader.onload = ()=>resolve(reader.result);
    reader.onerror = ()=>reject(reader.error);
    reader.readAsDataURL(file);
  });
}
const MAX_ATTACHMENT_BYTES = 3*1024*1024; // raw file size cap — base64 encoding inflates ~33%, staying under the 5MB per-key storage limit
async function storeAttachment(proposalId, kind, file){
  if(!file) return null;
  if(file.size > MAX_ATTACHMENT_BYTES){
    showToast(`${file.name} is too large to store here (max ~3MB) — link it externally instead`);
    return null;
  }
  try{
    const dataUrl = await readFileAsDataURL(file);
    const ok = await saveKey(`bdos:file:${proposalId}:${kind}`, {name:file.name, type:file.type, size:file.size, dataUrl});
    return ok ? {name:file.name, size:file.size} : null;
  }catch(e){
    showToast(`Couldn't read ${file.name}`);
    return null;
  }
}
async function confirmSubmitWithAttachments(id, skip){
  const p = (state.prepItems||[]).find(x=>x.id===id);
  if(!p) return;
  const pdfFile = !skip ? document.getElementById('sub-pdf').files[0] : null;
  const potentialEl = document.getElementById('sub-potential');
  const potential = potentialEl ? Number(potentialEl.value)||PROB_LEVELS.Medium : PROB_LEVELS.Medium;
  const progressEl = document.getElementById('sub-progress');
  if(pdfFile && progressEl) progressEl.style.display='block';

  const rec = {
    id: uid('opp'), name: p.name, client: p.client||'', sector: p.sector||'Other', serviceLine: p.serviceLine||SERVICE_LINES[0],
    stage:'Submitted', value: Number(p.value)||0, valueUSD:0, executionFees:0, country:'EGY', contractStatus:'',
    probability: potential, owner: p.owner||'', createdDate: yearDefaultDate(),
    expectedCloseDate: p.dueDate||'', notes: p.notes||'', consultingShare:0, pulseShare:0
  };
  rec.addedAt = Date.now();
  state.opportunities.unshift(rec);
  saveKey('bdos:opportunities', state.opportunities);
  state.prepItems = (state.prepItems||[]).filter(x=>x.id!==id);
  saveKey('bdos:prepItems', state.prepItems);
  const {proposal} = ensureProposalForOpp(rec);

  let attachedNote = '';
  if(pdfFile){
    const meta = await storeAttachment(proposal.id, 'pdf', pdfFile);
    if(meta){ proposal.pdfName = meta.name; attachedNote += ' PDF attached.'; }
  }
  if(pdfFile){
    saveKey('bdos:proposals', state.proposals);
  }

  logActivity('proposal', `<b>${esc(rec.name)}</b> was submitted — now in the Opportunity Pipeline.${attachedNote}`);
  closeModal();
  state.view = 'pipeline';
  state.search = '';
  render();
  showToast('Submitted — now in the Opportunity Pipeline');
  openOppDrawer(rec.id);
}
async function openAttachment(proposalId, kind){
  const rec = await loadKey(`bdos:file:${proposalId}:${kind}`, null);
  if(!rec){ showToast('No file on record'); return; }
  const blob = bdosDataUrlToBlob(rec.dataUrl);
  if(blob) await bdosSaveFile(rec.name, blob);
  else showToast('That file couldn’t be opened');
}
async function attachFilesToProposal(proposalId){
  const proposal = state.proposals.find(p=>p.id===proposalId);
  if(!proposal) return;
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:460px;">
      <div class="modal-head"><div class="modal-title">Attach Files</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="section-note">Attach or replace the PDF for <b>${esc(proposal.title)}</b>. Max ~3MB.</div>
        <div class="field"><label>Proposal PDF ${proposal.pdfName?`(current: ${esc(proposal.pdfName)})`:''}</label><input type="file" id="att-pdf" accept="application/pdf"></div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveAttachments('${proposalId}')">Save</button>
      </div>
    </div>
  </div>`;
}
async function saveAttachments(proposalId){
  const proposal = state.proposals.find(p=>p.id===proposalId);
  if(!proposal) return;
  const pdfFile = document.getElementById('att-pdf').files[0];
  let any = false;
  if(pdfFile){ const meta = await storeAttachment(proposalId,'pdf',pdfFile); if(meta){ proposal.pdfName = meta.name; any = true; } }
  if(any){ saveKey('bdos:proposals', state.proposals); logActivity('update', `Attachments updated for <b>${esc(proposal.title)}</b>`); }
  closeModal();
  render();
  showToast(any?'Attachments saved':'No files selected');
}

function ensureProposalForOpp(o){
  let proposal = state.proposals.find(p=>p.opportunityId===o.id);
  if(!proposal){
    proposal = {
      id: uid('prop'),
      opportunityId: o.id,
      title: o.name,
      client: o.client,
      sector: o.sector,
      serviceLine: o.serviceLine,
      outcome: o.stage==='Won'?'Won':o.stage==='Lost'?'Lost':'Submitted',
      submittedDate: o.createdDate || yearDefaultDate(),
      team: o.owner || '',
      tags: [o.serviceLine].filter(Boolean),
      summary: '',
      winLossReason: '',
      link: '',
    };
    state.proposals.unshift(proposal);
    saveKey('bdos:proposals', state.proposals);
    return {proposal, created:true};
  }
  return {proposal, created:false};
}

function markSubmitted(oppId){
  const idx = state.opportunities.findIndex(o=>o.id===oppId);
  if(idx<0) return;
  const o = state.opportunities[idx];
  o.stage = 'Submitted';
  o.probability = STAGE_PROB['Submitted'];
  saveKey('bdos:opportunities', state.opportunities);

  const {proposal} = ensureProposalForOpp(o);
  logActivity('proposal', `<b>${esc(o.name)}</b> was submitted and logged to the Proposal Library`);
  showToast('Submitted — now in the Proposal Library');
  setView('library');
  requestAnimationFrame(()=> openProposalDrawer(proposal.id));
}

function openTeamModal(id){
  const editing = id ? state.team.find(t=>t.id===id) : null;
  const t = editing || {id:uid('team'),name:'',role:'',capacity:5,notes:'',tier:'supporting'};
  const tier = t.tier || (CORE_TEAM.includes(t.name) ? 'core' : 'supporting');
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:480px;">
      <div class="modal-head"><div class="modal-title">${editing?'Edit Team Member':'Add Team Member'}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="field-row">
          <div class="field"><label>Name</label><input type="text" id="t-name" value="${esc(t.name)}" placeholder="Full name"></div>
          <div class="field"><label>Work email</label><input type="email" id="t-email" value="${esc(t.email||'')}" placeholder="name@theboardconsulting.com"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Role</label><input type="text" id="t-role" value="${esc(t.role)}" placeholder="e.g. Partner, BD Manager"></div>
          <div class="field"><label>Capacity (concurrent deals)</label><input type="number" id="t-cap" value="${t.capacity}" min="1"></div>
        </div>
        <div class="field"><label>Team Tier</label><select class="input" id="t-tier">
          <option value="core" ${tier==='core'?'selected':''}>Core Member</option>
          <option value="supporting" ${tier==='supporting'?'selected':''}>Supporting Team</option>
        </select></div>
        <div class="field"><label>Notes</label><textarea id="t-notes" placeholder="Specialties, sectors covered...">${esc(t.notes||'')}</textarea></div>
      </div>
      <div class="modal-foot">
        ${editing?`<button class="btn btn-danger" onclick="deleteTeam('${t.id}')">Remove</button>`:''}
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveTeam('${t.id}', ${editing?'true':'false'})">${editing?'Save Changes':'Add Member'}</button>
      </div>
    </div>
  </div>`;
}
function saveTeam(id, editing){
  const name = document.getElementById('t-name').value.trim();
  if(!name){ showToast('Name is required'); return; }
  const email = document.getElementById('t-email').value.trim().toLowerCase();
  if(email && !/^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(email)){ showToast('That email address doesn\'t look right'); return; }
  const rec = { id, name, email, role:document.getElementById('t-role').value.trim(), capacity:Number(document.getElementById('t-cap').value)||5, tier:document.getElementById('t-tier').value, notes:document.getElementById('t-notes').value.trim() };
  if(editing){ const idx=state.team.findIndex(t=>t.id===id); state.team[idx]=rec; logActivity('team',`<b>${esc(name)}</b>'s profile was updated`); }
  else { state.team.push(rec); logActivity('team',`<b>${esc(name)}</b> joined the BD team roster as ${rec.tier==='core'?'a Core Member':'Supporting Team'}`); }
  saveKey('bdos:team', state.team);
  closeModal(); render();
  showToast(editing?'Team member updated':'Team member added');
}
function deleteTeam(id){
  const t = state.team.find(x=>x.id===id);
  state.team = state.team.filter(x=>x.id!==id);
  saveKey('bdos:team', state.team);
  if(t) logActivity('team', `<b>${esc(t.name)}</b> was removed from the roster`);
  closeModal(); render();
  showToast('Team member removed');
}

/* ---------- Share via Outlook ---------- */
function teamEmail(name){ const t = (state.team||[]).find(x=>x.name===name); return t && t.email ? t.email : ''; }
function coreTeamEmails(){ return (state.team||[]).filter(t=>t.tier==='core' && t.email).map(t=>t.email); }
function bdosLink(){ return location.origin + location.pathname; }
function dueText(d){
  if(!d) return 'no due date';
  const n = daysUntil(d);
  return fmtDate(d) + (n==null ? '' : n<0 ? ` (overdue by ${-n} day${n===-1?'':'s'})` : n===0 ? ' (today)' : ` (in ${n} day${n===1?'':'s'})`);
}
function prepItemText(p){
  return [
    `${p.name}`,
    `Client: ${p.client||'not set'}`,
    `Industry: ${p.sector||'—'} · Department: ${p.serviceLine||'—'}`,
    `Value: ${p.value ? fmtMoney(p.value) : 'not set'}`,
    `Responsible: ${p.owner||'unassigned'}`,
    `Due: ${dueText(p.dueDate)}`,
    p.notes ? `Notes: ${p.notes}` : '',
  ].filter(Boolean).join('\n');
}
function sharePrepItem(id){
  const p = (state.prepItems||[]).find(x=>x.id===id);
  if(!p) return;
  const ownerMail = teamEmail(p.owner);
  const to = ownerMail ? [ownerMail] : coreTeamEmails();
  const cc = coreTeamEmails().filter(e=>!to.includes(e));
  const missing = p.owner && !ownerMail ? [p.owner] : [];
  openShareModal({
    to, cc, missing,
    subject: `Proposal to prepare: ${p.name}${p.client?' — '+p.client:''}`,
    body: `Hi ${p.owner ? p.owner.split(' ')[0] : 'team'},\n\nThis proposal is in preparation in BDOS:\n\n${prepItemText(p)}\n\nOpen BDOS: ${bdosLink()}\n\n${state.currentUser||''}`,
  });
}
function sharePrepQueue(){
  const items = (state.prepItems||[]).slice().sort((a,b)=>(a.dueDate||'9999').localeCompare(b.dueDate||'9999'));
  const needsOwner = prepQueue();
  if(!items.length && !needsOwner.length){ showToast('Nothing to share: the list is empty'); return; }
  const everyone = (state.team||[]).filter(t=>t.email).map(t=>t.email);
  const noEmail = (state.team||[]).filter(t=>t.tier==='core' && !t.email).map(t=>t.name);
  const parts = [];
  if(items.length) parts.push(`IN PREPARATION (${items.length})\n\n` + items.map((p,i)=>`${i+1}. ${prepItemText(p).replace(/\n/g,'\n   ')}`).join('\n\n'));
  if(needsOwner.length) parts.push(`SUBMITTED, NEEDS AN OWNER (${needsOwner.length})\n\n` + needsOwner.map((o,i)=>`${i+1}. ${o.name} — ${o.client||'no client'} · ${fmtOppValue(o)}`).join('\n'));
  openShareModal({
    to: everyone, cc: [], missing: noEmail,
    subject: `Proposals to prepare & submit — ${fmtDate(new Date().toISOString().slice(0,10))}`,
    body: `Hi team,\n\nHere is where the proposals queue stands:\n\n${parts.join('\n\n')}\n\nOpen BDOS: ${bdosLink()}\n\n${state.currentUser||''}`,
  });
}
