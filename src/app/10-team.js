/* ===================== BD CALIBERS ===================== */
const PRESUBMIT_STAGES = []; // no pre-submission stages — pipeline reflects sent proposals only (Submitted/Won/Lost)
function prepQueue(){
  return openOpps().filter(o => PRESUBMIT_STAGES.includes(o.stage) || !o.owner || !state.team.some(t=>t.name===o.owner));
}

function renderTeam(){
  if(!state.team.length){
    return emptyState('team','No team members added yet','Add BD leads and partners to track active workload and prevent overload.', 'openTeamModal()', 'Add Team Member');
  }

  const teamShown = state.team.filter(t=>searchMatches(teamHay(t)));
  const coreMembers = teamShown.filter(t=>t.tier==='core');
  const featured = coreMembers.length ? `
  <div class="panel-head" style="margin-bottom:12px;">
    <div><div class="panel-title">Business Development Calibers</div><div class="panel-title-sm">Core team — active work and room this week</div></div>
  </div>
  <div class="grid-3" style="margin-bottom:20px;">
    ${coreMembers.map(t=>{
      const load = teamLoad(t.name);
      const cap = Number(t.capacity)||5;
      const pct = Math.min(100, Math.round((load/cap)*100));
      const barColor = pct>90?'var(--brick)':pct>65?'var(--amber)':'var(--teal)';
      const activeOpps = currentYearOpps().filter(o=>o.owner===t.name && OPEN_STAGES.includes(o.stage)).sort((a,b)=>(b.value||0)-(a.value||0));
      const memberOpps = currentYearOpps().filter(o=>o.owner===t.name);
      const totalWorked = memberOpps.length;
      const sectorsCount = new Set(memberOpps.map(o=>o.sector).filter(Boolean)).size;
      return `<div class="kpi-card" style="padding:18px;cursor:pointer;" onclick="openTeamModal('${t.id}')">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">
          <span class="avatar" style="width:34px;height:34px;font-size:13px;">${initials(t.name)}</span>
          <div>
            <div style="font-family:var(--font-display);font-size:15px;color:var(--parchment);">${esc(t.name)}</div>
            <div style="font-size:11px;color:var(--text-3);">${esc(t.role||'BD Team')}${t.email?` · <a href="mailto:${esc(t.email)}" onclick="event.stopPropagation()" style="color:var(--brass-bright);text-decoration:none;">${esc(t.email)}</a>`:''}</div>
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;margin-bottom:10px;">
          <div ${drillClick({title:t.name+"'s proposals in "+CURRENT_YEAR(), owner:t.name, year:CURRENT_YEAR()})}><div style="font-family:var(--font-display);font-size:17px;color:var(--parchment);">${totalWorked}</div><div style="font-size:9px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-3);margin-top:2px;">Proposals Handled</div></div>
          <div style="text-align:center;" ${drillClick({title:t.name+"'s pending proposals", owner:t.name, year:CURRENT_YEAR(), stage:'Submitted'})}><div style="font-family:var(--font-display);font-size:17px;color:var(--teal);">${load}</div><div style="font-size:9px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-3);margin-top:2px;">Pending Workload</div></div>
          <div style="text-align:right;"><div style="font-family:var(--font-display);font-size:17px;color:var(--brass);">${sectorsCount}</div><div style="font-size:9px;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-3);margin-top:2px;">Sectors</div></div>
        </div>
        <div class="capacity-bar" style="margin-bottom:12px;"><div class="capacity-fill" style="width:${pct}%;background:${barColor}"></div></div>
        <div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:var(--text-3);margin-bottom:6px;">Currently working on</div>
        ${activeOpps.length ? activeOpps.slice(0,4).map(o=>`
          <div style="font-size:12px;color:var(--text-2);padding:5px 0;border-bottom:1px solid rgba(255,255,255,0.05);cursor:pointer;" onclick="event.stopPropagation();openOppDrawer('${o.id}')">
            <span style="color:var(--text-1);">${esc(o.name)}</span> <span style="color:var(--text-3);">· ${esc(o.client||'')}</span>
          </div>`).join('') : `<div style="font-size:12px;color:var(--text-3);">Nothing active on record.</div>`}
        ${activeOpps.length>4?`<div style="font-size:10.5px;color:var(--text-3);margin-top:5px;">+${activeOpps.length-4} more</div>`:''}
      </div>`;
    }).join('')}
  </div>` : '';

  const rows = teamShown.map(t=>{
    const isCore = t.tier==='core';
    const pendingCount = currentYearOpps().filter(o=>o.owner===t.name && o.stage==='Submitted').length;
    const totalCount = currentYearOpps().filter(o=>o.owner===t.name).length;
    return `<tr class="row" onclick="openTeamModal('${t.id}')">
      <td><span class="avatar" style="margin-right:9px;">${initials(t.name)}</span><b>${esc(t.name)}</b></td>
      <td>${isCore?'<span class="pill pill-blue">Core Team</span>':'<span class="pill pill-neutral">Supporting Team</span>'}</td>
      <td style="font-family:var(--font-mono)">${pendingCount}</td>
      <td style="font-family:var(--font-mono)">${totalCount}</td>
    </tr>`;
  }).join('');

  const queueCount = prepQueue().length + (state.prepItems||[]).length;
  const pointerPanel = `
  <div class="panel" style="cursor:pointer;" onclick="setView('prep')">
    <div class="panel-head" style="margin-bottom:0;">
      <div><div class="panel-title">Proposals to Prepare &amp; Submit</div><div class="panel-title-sm">${queueCount ? `${queueCount} waiting on prep or an owner` : 'Nothing waiting — everything open is submitted and owned'}</div></div>
      <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();setView('prep')">Open queue →</button>
    </div>
  </div>`;

  return `
  ${featured}
  <div class="panel" style="padding:0;">
    <div class="panel-head" style="padding:20px 20px 0 20px;"><div><div class="panel-title">Full Roster</div><div class="panel-title-sm">Everyone with proposals on record</div></div></div>
    <table>
      <thead><tr><th>Team Member</th><th>Role</th><th>Pending Workload</th><th>Proposals Handled</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
  ${pointerPanel}
  `;
}

function assignOwner(oppId, ownerName){
  const idx = state.opportunities.findIndex(o=>o.id===oppId);
  if(idx<0) return;
  state.opportunities[idx].owner = ownerName;
  saveKey('bdos:opportunities', state.opportunities);
  logActivity('update', `<b>${esc(ownerName)}</b> was assigned to <b>${esc(state.opportunities[idx].name)}</b>`);
  render();
  showToast(`Assigned to ${ownerName}`);
}
