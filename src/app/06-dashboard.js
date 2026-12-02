/* ===================== DASHBOARD ===================== */
function renderDashboard(){
  const hs = hitStats(currentYearOpps());
  const wr = hs.vol;
  const allProps = currentYearProps();
  const wonProps = allProps.filter(p=>p.outcome==='Won').length;
  const lostProps = allProps.filter(p=>p.outcome==='Lost').length;
  const heroOfficial = officialActuals(CURRENT_YEAR());
  const heroWonVal = heroOfficial ? heroOfficial.total : wonRevenueOpps(CURRENT_YEAR()).reduce((s,x)=>s+x.value,0) + manualInputsTotal();
  const heroTarget = currentYearTargets().total;
  const pendingProps = pendingProposalsList();
  const highPotential = highPotentialPending();
  const activeProposals = pendingProps.length;

  const collapsed = uiPref('heroCollapsed');
  const hero = `
  <div class="hero-banner ${collapsed?'collapsed':''}">
    <button class="hero-toggle" onclick="toggleHero()" aria-expanded="${!collapsed}" title="${collapsed?'Show':'Hide'} the summary">${collapsed?'Show summary ▾':'Hide summary ▴'}</button>
    <div class="hero-inner">
      <img class="hero-logo" src="${BDOS_ASSETS.heroLogo}" alt="The Board Consulting">
      <div class="hero-copy">
        <div class="hero-eyebrow">Business Development Intelligence</div>
        <div class="hero-title">Business Development Executive Center</div>
        <div class="hero-tagline">Insights . Strategy . Impact</div>
      </div>
      <div class="hero-stats">
        ${showCompanyTarget() ? `<div class="hero-stat" ${drillClick({title:'Won in '+CURRENT_YEAR(), year:CURRENT_YEAR(), stage:'Won'})} ${tipAttr(CURRENT_YEAR()+' target progress', [['Won so far', fmtMoney(heroWonVal)],['Target', heroTarget?fmtMoney(heroTarget):'not set'],['Reached', heroTarget?Math.round(heroWonVal/heroTarget*100)+'%':'—'],['Still to win', heroTarget?fmtMoney(Math.max(0,heroTarget-heroWonVal)):'—']], 'Won revenue (commissioned proposals plus manual inputs, or the official year-end total for a closed year) against the company target.')}><div class="hero-stat-value">${fmtMoney(heroWonVal)}<span style="font-size:14px;color:var(--text-3);"> / ${heroTarget?fmtMoney(heroTarget):'—'}</span></div><div class="hero-stat-label">${CURRENT_YEAR()} Target Progress</div></div>` : `<div class="hero-stat" ${drillClick({title:'Won in '+CURRENT_YEAR(), year:CURRENT_YEAR(), stage:'Won'})} ${tipAttr('Won in '+CURRENT_YEAR(), [['Won so far', fmtMoney(heroWonVal)]], 'Won revenue: commissioned proposals plus manual inputs, or the official year-end total for a closed year.')}><div class="hero-stat-value">${fmtMoney(heroWonVal)}</div><div class="hero-stat-label">Won in ${CURRENT_YEAR()}</div></div>`}
        <div class="hero-stat" ${drillClick({title:'Proposals sent in '+CURRENT_YEAR(), year:CURRENT_YEAR()})} ${tipAttr('Hit rate — '+CURRENT_YEAR(), [['Proposals sent', hs.sent],['Commissioned (won)', hs.won],['Lost', hs.lost],['Still pending', hs.pending],['Volume hit rate', hs.vol==null?'—':hs.vol+'%  ('+hs.won+' of '+hs.sent+')'],['Value hit rate', hs.val==null?'—':hs.val+'%  ('+fmtMoney(hs.wonVal)+' of '+fmtMoney(hs.sentVal)+')']], 'Hit rate = commissioned proposals ÷ all proposals sent. Volume counts proposals; value uses their £ fee. Pending proposals count as not won yet.')}><div class="hero-stat-value">${hs.vol===null?'—':hs.vol+'%'}<span style="font-size:14px;color:var(--text-3);"> / ${hs.val===null?'—':hs.val+'%'}</span></div><div class="hero-stat-label">Hit Rate · Volume / Value</div></div>
        <div class="hero-stat" ${drillClick({title:'Proposals in '+CURRENT_YEAR(), year:CURRENT_YEAR()})} ${tipAttr('Proposals this year', [['Total logged', allProps.length],['Won', wonProps],['Lost', lostProps],['Pending', pendingProps.length]], 'Every proposal logged from January to date, whatever its outcome.')}><div class="hero-stat-value">${allProps.length}</div><div class="hero-stat-label">Proposals — Jan to Date</div></div>
      </div>
    </div>
  </div>`;

  const wonPropsList = allProps.filter(p=>p.outcome==='Won');
  const lostPropsList = allProps.filter(p=>p.outcome==='Lost');
  const oppValueOf = p=>{ const o = state.opportunities.find(x=>x.id===p.opportunityId); return o ? (Number(o.value)||0) : 0; };
  const wonPropsValue = wonPropsList.reduce((s,p)=>s+oppValueOf(p),0);
  const lostPropsValue = lostPropsList.reduce((s,p)=>s+oppValueOf(p),0);
  const kpis = `
  <div class="kpi-row" style="grid-template-columns:repeat(3,1fr);">
    <div class="kpi-card" ${drillClick({title:'Won in '+CURRENT_YEAR(), year:CURRENT_YEAR(), stage:'Won'})} ${tipAttr('Total won', [['Proposals won', wonProps],['Their value', fmtMoney(wonPropsValue)]], 'Proposals this year that were commissioned, and the £ value of those deals.')}>
      <div class="kpi-label">Total Won</div>
      <div class="kpi-value">${wonProps}</div>
      <div class="kpi-delta up">${fmtMoney(wonPropsValue)}</div>
    </div>
    <div class="kpi-card" ${drillClick({title:'Pending in '+CURRENT_YEAR(), year:CURRENT_YEAR(), stage:'Submitted'})} ${tipAttr('Pending proposals', [['Waiting for a decision', pendingProps.length]], 'Submitted proposals with no answer yet. They are not counted as won or lost.')}>
      <div class="kpi-label">Pending</div>
      <div class="kpi-value">${pendingProps.length}</div>
      <div class="kpi-delta">Awaiting decision</div>
    </div>
    <div class="kpi-card" ${drillClick({title:'Lost in '+CURRENT_YEAR(), year:CURRENT_YEAR(), stage:'Lost'})} ${tipAttr('Total lost', [['Proposals lost', lostProps],['Their value', fmtMoney(lostPropsValue)]], 'Proposals this year the client declined, and the £ value of those deals.')}>
      <div class="kpi-label">Total Lost</div>
      <div class="kpi-value">${lostProps}</div>
      <div class="kpi-delta down">${fmtMoney(lostPropsValue)}</div>
    </div>
  </div>`;

  const wonCount = wonOpps().length;
  const lostCount = lostOpps().length;
  const wonValTotal = hs.wonVal, lostValTotal = hs.lostVal;
  const sentTot = Math.max(hs.sent,1);
  const gauge = `
  <div class="panel" style="grid-row:span 2;">
    <div class="panel-head"><div><div class="panel-title">Hit Rate</div><div class="panel-title-sm">${CURRENT_YEAR()}, commissioned ÷ all sent</div></div></div>
    <div style="display:flex;justify-content:space-between;margin-bottom:10px;">
      <div ${drillClick({title:'Won in '+CURRENT_YEAR(), year:CURRENT_YEAR(), stage:'Won'})} ${tipAttr('Won', [['Proposals', hs.won],['Value', fmtMoney(hs.wonVal)]], 'Commissioned proposals.')}><div style="font-family:var(--font-display);font-size:22px;color:var(--teal);">${hs.won}</div><div style="font-size:11px;color:var(--text-3);">Won · ${fmtMoney(wonValTotal)}</div></div>
      <div style="text-align:right;" ${drillClick({title:'Lost in '+CURRENT_YEAR(), year:CURRENT_YEAR(), stage:'Lost'})} ${tipAttr('Lost', [['Proposals', hs.lost],['Value', fmtMoney(hs.lostVal)]], 'Proposals the client declined.')}><div style="font-family:var(--font-display);font-size:22px;color:var(--brick);">${hs.lost}</div><div style="font-size:11px;color:var(--text-3);">Lost · ${fmtMoney(lostValTotal)}</div></div>
    </div>
    <div style="height:10px;border-radius:6px;overflow:hidden;display:flex;background:var(--panel-3);">
      <div style="width:${hs.won/sentTot*100}%;background:var(--teal);"></div>
      <div style="width:${hs.lost/sentTot*100}%;background:var(--brick);"></div>
      <div style="width:${hs.pending/sentTot*100}%;background:var(--text-3);opacity:0.55;"></div>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:10.5px;color:var(--text-3);">
      <span>${hs.won} won</span><span>${hs.lost} lost</span><span>${hs.pending} pending</span>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:12px;font-size:12px;color:var(--text-2);">
      <span>Volume hit rate</span><b style="color:var(--text-1)">${hs.vol==null?'—':hs.vol+'%'}</b>
    </div>
    <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:12px;color:var(--text-2);">
      <span>Value hit rate</span><b style="color:var(--text-1)">${hs.val==null?'—':hs.val+'%'}</b>
    </div>
    <div class="hairline"></div>
    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-2);" ${drillClick({title:'Open pipeline, '+CURRENT_YEAR(), year:CURRENT_YEAR(), stage:'Submitted'})}>
      <span>Open pipeline</span><b style="color:var(--text-1)">${openOpps().length}</b>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-2);margin-top:6px;">
      <span>Proposal library</span><b style="color:var(--text-1)">${currentYearProps().length}</b>
    </div>
  </div>`;

  const prepItems = prepQueue().slice(0,6);
  const alertsPanel = `
  <div class="panel">
    <div class="panel-head">
      <div><div class="panel-title">Proposals to Prepare &amp; Submit</div><div class="panel-title-sm">What needs an owner or final prep this week</div></div>
      <button class="btn btn-ghost btn-sm" onclick="setView('prep')">Open queue →</button>
    </div>
    ${prepItems.length? prepItems.map(o=>{
      const hasOwner = o.owner && state.team.some(t=>t.name===o.owner);
      return `<div class="activity-item" style="cursor:pointer;align-items:center;" onclick="openOppDrawer('${o.id}')">
        <span class="activity-dot" style="background:${hasOwner?'var(--amber)':'var(--brick)'}"></span>
        <div style="flex:1;">
          <div class="activity-text"><b>${esc(o.name)}</b> — ${esc(o.client||'')}</div>
          <div class="activity-time">${esc(o.sector||'—')} · ${fmtOppValue(o)} · Submitted ${fmtDate(o.createdDate)}</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;margin-left:10px;">
          ${o.owner ? `<span class="avatar" style="width:22px;height:22px;font-size:9.5px;" title="${esc(o.owner)}">${initials(o.owner)}</span><span style="font-size:11.5px;color:${hasOwner?'var(--text-2)':'var(--brick)'};white-space:nowrap;">${esc(o.owner)}</span>` : `<span style="font-size:11.5px;color:var(--brick);white-space:nowrap;">Unassigned</span>`}
        </div>
      </div>`;
    }).join('') : `<div class="empty" style="padding:24px 10px;"><div class="empty-sub">Nothing waiting — everything open is submitted and owned.</div></div>`}
  </div>`;

  const recentActivity = `
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Recent Activity</div><div class="panel-title-sm">Latest changes across the team</div></div></div>
    ${state.activity.length ? state.activity.slice(0,8).map(a=>`
      <div class="activity-item">
        <span class="activity-dot" style="background:${activityColor(a.type)}"></span>
        <div>
          <div class="activity-text">${a.text}</div>
          <div class="activity-time">${new Date(a.ts).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}${a.user?` · by ${esc(a.user)}`:''}</div>
        </div>
      </div>`).join('') : `<div class="empty" style="padding:24px 10px;"><div class="empty-sub">Activity will appear here as opportunities and proposals are logged.</div></div>`}
  </div>`;

  const topOpps = openOpps().sort((a,b)=>(b.value||0)-(a.value||0)).slice(0,5);
  const highPotentialValue = highPotential.reduce((s,p)=>{ const o = state.opportunities.find(x=>x.id===p.opportunityId); return s + (o?Number(o.value)||0:0); },0);
  const pipelineSnapshot = `
  <div class="panel">
    <div class="panel-head">
      <div>
        <div style="font-size:11.5px;color:var(--amber);font-weight:600;margin-bottom:4px;"><span ${drillClick({title:'High-potential pending, '+CURRENT_YEAR(), year:CURRENT_YEAR(), stage:'Submitted', minValue:state.highPotentialThreshold||1000000})}>${highPotential.length} high-potential proposal${highPotential.length===1?'':'s'} pending · ${fmtMoney(highPotentialValue)} combined</span></div>
        <div class="panel-title">Largest Open Opportunities</div>
        <div class="panel-title-sm">By deal value</div>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="setView('pipeline')">View pipeline →</button>
    </div>
    ${topOpps.length ? `<table><thead><tr><th>Opportunity</th><th>Sector</th><th>Stage</th><th>Value</th><th>Owner</th></tr></thead><tbody>
      ${topOpps.map(o=>`<tr class="row" onclick="openOppDrawer('${o.id}')">
        <td><b>${esc(o.name)}</b><div style="color:var(--text-3);font-size:11px;">${esc(o.client||'')}</div></td>
        <td>${o.sector?drillLink(o.sector, {title:o.sector+' proposals in '+CURRENT_YEAR(), sector:o.sector, year:CURRENT_YEAR()}):'—'}</td>
        <td>${stagePill(o.stage)}</td>
        <td style="font-family:var(--font-mono)">${fmtOppValue(o)}</td>
        <td>${o.owner?`<span class="avatar" style="width:22px;height:22px;font-size:9.5px;" ${drillClick({title:'Proposals owned by '+o.owner, owner:o.owner})} title="${esc(o.owner)}">${initials(o.owner)}</span>`:'—'}</td>
      </tr>`).join('')}
    </tbody></table>` : emptyState('pipeline','No opportunities yet','Add your first proposal to start tracking pipeline.', "openOppModal()", 'Add Proposal')}
  </div>`;

  const CONSULTING_TARGET = currentYearTargets().consulting || 1;
  const PULSE_TARGET = currentYearTargets().pulse || 1;
  const consultingManual = manualInputsTotal('Consulting');
  const pulseManual = manualInputsTotal('Pulse');
  const wonRev = wonRevenueOpps(CURRENT_YEAR());
  const official = officialActuals(CURRENT_YEAR());
  const consultingContribOpps = wonRev.filter(x=>deptContribution(x.o).consulting>0).map(x=>x.o);
  const pulseContribOpps = wonRev.filter(x=>deptContribution(x.o).pulse>0).map(x=>x.o);
  const consultingVal = official ? official.consulting : wonRev.reduce((s,x)=>s+deptContribution(x.o).consulting*x.frac,0) + consultingManual;
  const pulseVal = official ? official.pulse : wonRev.reduce((s,x)=>s+deptContribution(x.o).pulse*x.frac,0) + pulseManual;
  const consultingPct = Math.min(100, Math.round((consultingVal/CONSULTING_TARGET)*100));
  const pulsePct = Math.min(100, Math.round((pulseVal/PULSE_TARGET)*100));
  const CONSULTING_COLOR = '#8B87E0';
  const PULSE_COLOR = '#C9C5F0';
  const deptSplitSub = `
    <div class="hairline" style="margin:6px 0;"></div>
    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
      <div class="panel-title-sm" style="text-transform:none;">Consulting vs. Pulse — won vs. target</div>
      <button class="btn btn-ghost btn-sm" onclick="setView('pipeline')">Full breakdown →</button>
    </div>
    <div style="margin-bottom:10px;cursor:pointer;" onclick="openTargetBreakdownModal('Consulting')" ${tipAttr('Consulting vs. its target', [['Achieved', fmtMoney(consultingVal)],['Target', fmtMoney(CONSULTING_TARGET)],['Reached', consultingPct+'%']], (official?'Official year-end figure.':'Won deals attributed to Consulting, using the Consulting / Pulse split on each deal, plus manual inputs.')+' Click to see the deals behind it.')}>
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">
        <div><span style="font-family:var(--font-display);font-size:16px;color:${CONSULTING_COLOR};">${fmtMoney(consultingVal)}</span><span style="font-size:11px;color:var(--text-3);"> of ${fmtMoney(CONSULTING_TARGET)} · Consulting · ${official ? 'official actual' : consultingContribOpps.length+' won'}${(!official && consultingManual)?` + ${fmtMoney(consultingManual)} manual`:''}</span></div>
        <div style="font-size:12px;color:${CONSULTING_COLOR};">${consultingPct}%</div>
      </div>
      <div style="height:8px;border-radius:6px;background:var(--panel-3);overflow:hidden;">
        <div style="width:${consultingPct}%;height:100%;background:${CONSULTING_COLOR};border-radius:6px;"></div>
      </div>
    </div>
    <div style="cursor:pointer;" onclick="openTargetBreakdownModal('Pulse')" ${tipAttr('Pulse vs. its target', [['Achieved', fmtMoney(pulseVal)],['Target', fmtMoney(PULSE_TARGET)],['Reached', pulsePct+'%']], (official?'Official year-end figure.':'Won deals attributed to Pulse, using the Consulting / Pulse split on each deal, plus manual inputs.')+' Click to see the deals behind it.')}>
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">
        <div><span style="font-family:var(--font-display);font-size:16px;color:${PULSE_COLOR};">${fmtMoney(pulseVal)}</span><span style="font-size:11px;color:var(--text-3);"> of ${fmtMoney(PULSE_TARGET)} · Pulse · ${official ? 'official actual' : pulseContribOpps.length+' won'}${(!official && pulseManual)?` + ${fmtMoney(pulseManual)} manual`:''}</span></div>
        <div style="font-size:12px;color:${PULSE_COLOR};">${pulsePct}%</div>
      </div>
      <div style="height:8px;border-radius:6px;background:var(--panel-3);overflow:hidden;">
        <div style="width:${pulsePct}%;height:100%;background:${PULSE_COLOR};border-radius:6px;"></div>
      </div>
    </div>`;

  const target = currentYearTargets().total;
  const wonVal = official ? official.total : wonRev.reduce((s,x)=>s+x.value,0) + manualInputsTotal();
  const weighted = weightedPipelineValue();
  const projected = wonVal + weighted;
  const achievedPct = target ? Math.min(100, Math.round((wonVal/target)*100)) : 0;
  const projectedPct = target ? Math.min(100, Math.round((projected/target)*100)) : 0;
  const overTarget = target && wonVal >= target;
  const targetPanel = `
  <div class="panel">
    <div class="panel-head">
      <div><div class="panel-title">${CURRENT_YEAR()} Company Target</div><div class="panel-title-sm">${target ? 'Won revenue vs. target, with weighted pipeline as the projected path' : 'Set a target to track progress here'}</div></div>
      <div style="display:flex;gap:8px;align-items:center;">
        ${availableYears().length>1?`<select class="select" style="padding:6px 10px;font-size:12px;" onchange="switchActiveYear(this.value)">
          ${availableYears().map(y=>`<option value="${y}" ${y===CURRENT_YEAR()?'selected':''}>${y}</option>`).join('')}
        </select>`:''}
        <button class="btn btn-ghost btn-sm" onclick="openManualInputModal()">${ICONS.plus} Manual Input</button>
        <button class="btn btn-ghost btn-sm" onclick="openTargetModal()">${target?'Edit Target':'Set Target'}</button>
        <button class="btn btn-ghost btn-sm" onclick="confirmAdvanceYear()" title="Close out ${CURRENT_YEAR()} and start ${CURRENT_YEAR()+1}">${CURRENT_YEAR()+1} →</button>
      </div>
    </div>
    ${target ? `
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;cursor:pointer;" onclick="openTargetBreakdownModal('All')" ${tipAttr('Won vs. company target', [['Won', fmtMoney(wonVal)],['Target', fmtMoney(target)],['Reached', Math.round(wonVal/target*100)+'%'],[overTarget?'Ahead by':'Still to win', fmtMoney(Math.abs(target-wonVal))]], 'Click to see every deal and manual input that makes up this total.')}>
        <div><span style="font-family:var(--font-display);font-size:24px;color:var(--parchment);">${fmtMoney(wonVal)}</span><span style="font-size:12px;color:var(--text-3);"> won of ${fmtMoney(target)}</span></div>
        <div style="font-family:var(--font-display);font-size:20px;color:${overTarget?'var(--teal)':'var(--brass)'};">${target?Math.round((wonVal/target)*100):0}%</div>
      </div>
      <div ${tipAttr('Progress to target', [['Won', fmtMoney(wonVal)+' ('+achievedPct+'%)'],['Won + weighted pipeline', fmtMoney(projected)+' ('+projectedPct+'%)'],['Weighted pipeline', fmtMoney(weighted)]], 'The solid bar is revenue already won. The pale extension adds the weighted pipeline (each open proposal × its win chance) to show where you would land.')} style="height:14px;border-radius:8px;background:var(--panel-3);position:relative;overflow:hidden;">
        <div style="position:absolute;top:0;left:0;bottom:0;width:${projectedPct}%;background:rgba(108,104,214,0.22);border-radius:8px;"></div>
        <div style="position:absolute;top:0;left:0;bottom:0;width:${achievedPct}%;background:var(--brass);border-radius:8px;"></div>
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:11px;color:var(--text-3);">
        <span><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--brass);margin-right:4px;"></span>Won — ${fmtMoney(wonVal)}</span>
        <span><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:rgba(108,104,214,0.45);margin-right:4px;"></span>+ Weighted pipeline — projects to ${projectedPct}%</span>
      </div>
      <div class="hairline"></div>
      <div style="font-size:12px;color:var(--text-2);">${overTarget ? `Target reached — ${fmtMoney(wonVal-target)} ahead.` : `${fmtMoney(target-wonVal)} left to reach target${weighted>=(target-wonVal)?', fully covered by current weighted pipeline.':'.'}`}</div>
      ${deptSplitSub}
    ` : official ? `
      <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px;">
        <div><span style="font-family:var(--font-display);font-size:24px;color:var(--parchment);">${fmtMoney(official.total)}</span><span style="font-size:12px;color:var(--text-3);"> achieved in ${CURRENT_YEAR()} (official total)</span></div>
      </div>
      ${[['Consulting',official.consulting,CONSULTING_COLOR],['Pulse',official.pulse,PULSE_COLOR]].map(([lbl,val,color])=>{
        const pct = official.total ? Math.round((val/official.total)*100) : 0;
        return `<div style="margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:4px;">
            <div><span style="font-family:var(--font-display);font-size:16px;color:${color};">${fmtMoney(val)}</span><span style="font-size:11px;color:var(--text-3);"> · ${lbl}</span></div>
            <div style="font-size:12px;color:${color};">${pct}% of total</div>
          </div>
          <div style="height:8px;border-radius:6px;background:var(--panel-3);overflow:hidden;"><div style="width:${pct}%;height:100%;background:${color};border-radius:6px;"></div></div>
        </div>`;
      }).join('')}
      <div class="hairline"></div>
      <div style="font-size:12px;color:var(--text-2);">No ${CURRENT_YEAR()} target is on record. <a style="color:var(--brass-bright);cursor:pointer;" onclick="openTargetModal()">Set one</a> to track attainment. Deal-level detail for ${CURRENT_YEAR()} is in the Opportunity Pipeline.</div>
    ` : `<div class="empty" style="padding:20px 10px;"><div class="empty-sub">No company target set for ${CURRENT_YEAR()} yet. Set one to see won revenue and weighted pipeline tracked against it.</div><button class="btn btn-primary btn-sm" onclick="openTargetModal()">${ICONS.plus} Set Target</button></div>`}
  </div>`;

  return `
    ${hero}
    ${showCompanyTarget() ? targetPanel : ''}
    <div class="grid-2">
      <div>
        ${kpis}
        ${pipelineSnapshot}
        ${alertsPanel}
      </div>
      <div>
        ${gauge}
        ${kindSplitPanelHTML(CURRENT_YEAR())}
        ${recentActivity}
      </div>
    </div>
  `;
}

function openTargetModal(){
  const yt = currentYearTargets();
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:440px;">
      <div class="modal-head"><div class="modal-title">${CURRENT_YEAR()} Company Target</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="field"><label>Total Target Revenue (EGP)</label><input type="number" id="tg-target" value="${yt.total||''}" placeholder="e.g. 125000000"></div>
        <div class="field-row">
          <div class="field"><label>Consulting Sub-Target (EGP)</label><input type="number" id="tg-consulting" value="${yt.consulting||''}" placeholder="e.g. 80000000"></div>
          <div class="field"><label>Pulse Sub-Target (EGP)</label><input type="number" id="tg-pulse" value="${yt.pulse||''}" placeholder="e.g. 45000000"></div>
        </div>
        <div class="section-note" style="margin-bottom:0;">Tracked against won opportunities this year, with weighted open pipeline shown as the projected path to reaching it. Sub-targets drive the Consulting vs. Pulse breakdown below the main bar.</div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveTarget()">Save Target</button>
      </div>
    </div>
  </div>`;
}
function currentYearTargets(){
  const y = CURRENT_YEAR();
  return (state.yearTargets && state.yearTargets[y]) || {total:null, consulting:0, pulse:0};
}
function saveTarget(){
  const y = CURRENT_YEAR();
  const val = Number(document.getElementById('tg-target').value)||0;
  const consulting = Number(document.getElementById('tg-consulting').value)||0;
  const pulse = Number(document.getElementById('tg-pulse').value)||0;
  state.yearTargets = state.yearTargets || {};
  const prevT = state.yearTargets[y] || {};
  const sameT = prevT.total===(val>0?val:null) && prevT.consulting===consulting && prevT.pulse===pulse;
  state.yearTargets[y] = Object.assign({total: val>0?val:null, consulting, pulse}, sameT && prevT.quarters ? {quarters:prevT.quarters} : {});
  saveKey('bdos:yearTargets', state.yearTargets);
  logActivity('update', `${y} company target set to <b>${fmtMoney(val)}</b>`);
  closeModal();
  render();
  showToast('Target saved');
}
function availableYears(){
  const set = new Set();
  state.opportunities.forEach(o=>{ const y=oppYear(o); if(y) set.add(y); });
  state.proposals.forEach(p=>{ const y=propYear(p); if(y) set.add(y); });
  if(state.yearTargets) Object.keys(state.yearTargets).forEach(y=>set.add(Number(y)));
  set.add(state.activeYear);
  return Array.from(set).sort((a,b)=>a-b);
}
function switchActiveYear(y){
  state.activeYear = Number(y);
  saveKey('bdos:activeYear', state.activeYear);
  render();
  showToast(`Now viewing ${y}`);
}
function confirmAdvanceYear(){ openStartYearModal(); }
function phasingYearOptions(o, sel){ const y0 = oppYear(o)||CURRENT_YEAR(); return [y0-1,y0,y0+1,y0+2,y0+3].map(y=>`<option value="${y}" ${y===Number(sel)?'selected':''}>${y}</option>`).join(''); }
function phasingRowHTML(o, p){
  return `<div class="phase-row" style="display:grid;grid-template-columns:92px 84px 1fr 1.2fr 28px;gap:10px;align-items:center;margin-bottom:8px;">
    <select class="input phase-year" onchange="updatePhasingTotals()">${phasingYearOptions(o,p.year)}</select>
    <select class="input phase-q" onchange="updatePhasingTotals()">${[1,2,3,4].map(q=>`<option value="${q}" ${q===Number(p.q)?'selected':''}>Q${q}</option>`).join('')}</select>
    <input type="number" class="input phase-pct" value="${p.pct}" min="0" max="100" step="1" oninput="updatePhasingTotals()">
    <div class="phase-amt" style="font-family:var(--font-mono);font-size:12.5px;color:var(--text-2);"></div>
    <div class="close-x" onclick="this.closest('.phase-row').remove();updatePhasingTotals()" title="Remove">${ICONS.x}</div>
  </div>`;
}
function readPhasingRows(){
  return Array.from(document.querySelectorAll('.phase-row')).map(r=>({year:Number(r.querySelector('.phase-year').value), q:Number(r.querySelector('.phase-q').value), pct:Number(r.querySelector('.phase-pct').value)||0}));
}
function updatePhasingTotals(){
  const box = document.getElementById('phase-rows'); if(!box) return;
  const fee = Number(box.dataset.fee)||0, rows = readPhasingRows();
  document.querySelectorAll('.phase-row').forEach((el,i)=>{ el.querySelector('.phase-amt').textContent = fmtMoney(fee*rows[i].pct/100); });
  const total = rows.reduce((s,r)=>s+r.pct,0), byYear = {};
  rows.forEach(r=>{ byYear[r.year] = (byYear[r.year]||0) + fee*r.pct/100; });
  const left = Math.round((100-total)*100)/100;
  const el = document.getElementById('phase-summary');
  el.innerHTML = `<b style="color:${Math.abs(left)<0.01?'var(--teal)':'var(--amber)'};">${Math.round(total*100)/100}% placed${Math.abs(left)<0.01?' ✓':` — ${left>0?left+'% still to place':Math.abs(left)+'% too much'}`}</b> · counts toward the target as: ${Object.keys(byYear).sort().map(y=>`${y}: ${fmtMoney(byYear[y])}`).join(' · ')}`;
}
function setPhasingPreset(a, b){
  const box = document.getElementById('phase-rows'), o = state.opportunities.find(x=>x.id===box.dataset.opp); if(!o) return;
  const y = oppYear(o)||CURRENT_YEAR();
  const parts = b==null ? [{year:y,q:4,pct:a}] : [{year:y,q:4,pct:a},{year:y+1,q:1,pct:b}];
  box.innerHTML = parts.map(p=>phasingRowHTML(o,p)).join('');
  updatePhasingTotals();
}
function addPhasingRow(){
  const box = document.getElementById('phase-rows'), o = state.opportunities.find(x=>x.id===box.dataset.opp); if(!o) return;
  const last = readPhasingRows().slice(-1)[0] || {year:oppYear(o)||CURRENT_YEAR(), q:4};
  const next = last.q===4 ? {year:last.year+1, q:1} : {year:last.year, q:last.q+1};
  const tmp = document.createElement('div'); tmp.innerHTML = phasingRowHTML(o, {year:next.year, q:next.q, pct:0});
  box.appendChild(tmp.firstElementChild); updatePhasingTotals();
}
function openPhasingModal(id, back){
  const o = state.opportunities.find(x=>x.id===id); if(!o) return;
  const fee = Number(o.value)||0;
  if(fee<=0){ showToast('This proposal has no £ fee on record — add the fee first (dollar-only fees can\'t be split yet).'); return; }
  state.phasingBack = !!back;
  const y = oppYear(o)||CURRENT_YEAR();
  const parts = isPhased(o) ? o.phasing : [{year:y,q:4,pct:60},{year:y+1,q:1,pct:40}];
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:620px;">
      <div class="modal-head"><div class="modal-title">Split fee across periods</div><div class="close-x" onclick="closePhasingModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div style="font-size:13px;color:var(--text-1);font-weight:600;">${esc(o.name)}</div>
        <div style="font-size:12px;color:var(--text-3);margin-bottom:12px;">${esc(o.client||'—')} · fee <b style="color:var(--text-1);">${fmtMoney(fee)}</b> · commissioned/dated in ${y}</div>
        <div class="section-note">For a project that carries on past the year end: say how much of the fee counts in each quarter. Each part counts toward the target of the period it falls in — for example 60% in Q4 ${y} and 40% in Q1 ${y+1} puts that 40% in the ${y+1} target. The proposal itself stays in ${y} for hit-rate and pipeline purposes.</div>
        <div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
          <div class="chip" onclick="setPhasingPreset(60,40)">60 / 40 — Q4 ${y} → Q1 ${y+1}</div>
          <div class="chip" onclick="setPhasingPreset(50,50)">50 / 50</div>
          <div class="chip" onclick="setPhasingPreset(70,30)">70 / 30</div>
          <div class="chip" onclick="setPhasingPreset(100,null)">All in Q4 ${y}</div>
        </div>
        <div style="display:grid;grid-template-columns:92px 84px 1fr 1.2fr 28px;gap:10px;font-size:10.5px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:6px;"><div>Year</div><div>Quarter</div><div>Share of fee (%)</div><div>Amount</div><div></div></div>
        <div id="phase-rows" data-opp="${o.id}" data-fee="${fee}">${parts.map(p=>phasingRowHTML(o,p)).join('')}</div>
        <button class="btn btn-ghost btn-sm" onclick="addPhasingRow()">${ICONS.plus} Add a period</button>
        <div id="phase-summary" class="section-note" style="margin:14px 0 0 0;"></div>
      </div>
      <div class="modal-foot">
        ${isPhased(o)?`<button class="btn btn-danger" onclick="clearPhasing('${o.id}')">Remove split</button>`:''}
        <button class="btn btn-ghost" onclick="closePhasingModal()">Cancel</button>
        <button class="btn btn-primary" onclick="savePhasing('${o.id}')">Save split</button>
      </div>
    </div>
  </div>`;
  updatePhasingTotals();
}
function closePhasingModal(){ const back = state.phasingBack; closeModal(); if(back) openStartYearModal(); }
function finishPhasing(id){ const back = state.phasingBack; closeModal(); render(); if(back) openStartYearModal(); else openOppDrawer(id); }
function savePhasing(id){
  const o = state.opportunities.find(x=>x.id===id); if(!o) return;
  const rows = readPhasingRows();
  if(!rows.length){ showToast('Add at least one period'); return; }
  if(rows.length>8){ showToast('At most 8 periods'); return; }
  if(rows.some(r=>r.pct<=0)){ showToast('Every period needs a share above 0%'); return; }
  const keys = rows.map(r=>r.year+'-'+r.q); if(new Set(keys).size!==keys.length){ showToast('Each quarter can only appear once'); return; }
  const total = rows.reduce((s,r)=>s+r.pct,0);
  if(Math.abs(total-100)>0.01){ showToast(`The shares add up to ${Math.round(total*100)/100}% — they must make 100%`); return; }
  o.phasing = rows.sort((a,b)=>a.year-b.year||a.q-b.q).map(r=>({year:r.year, q:r.q, pct:Math.round(r.pct*100)/100}));
  saveKey('bdos:opportunities', state.opportunities);
  logActivity('update', `Fee phased for <b>${esc(o.name)}</b> (${fmtMoney(o.value)}) — ${esc(phasingLabel(o))}`);
  showToast('Fee split saved');
  finishPhasing(id);
}
function clearPhasing(id){
  const o = state.opportunities.find(x=>x.id===id); if(!o) return;
  delete o.phasing;
  saveKey('bdos:opportunities', state.opportunities);
  logActivity('update', `Fee split removed for <b>${esc(o.name)}</b> — counted in full again`);
  showToast('Split removed');
  finishPhasing(id);
}
function openStartYearModal(){
  const latest = Math.max(...availableYears()), next = latest+1;
  if(CURRENT_YEAR()!==latest){ state.activeYear = latest; saveKey('bdos:activeYear', latest); }
  state.yearMenuOpen = false;
  const exist = state.yearTargets && state.yearTargets[next] && state.yearTargets[next].total ? state.yearTargets[next] : null;
  const p = planTargets();
  const pendingPrev = state.opportunities.filter(o=>oppYear(o)===latest && OPEN_STAGES.includes(o.stage)).length;
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:560px;">
      <div class="modal-head"><div class="modal-title">Start ${next}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div style="font-size:13px;color:var(--text-2);line-height:1.65;margin-bottom:16px;">This opens <b style="color:var(--text-1);">${next}</b> as a fresh set of sheets — the Executive Center, Opportunity Pipeline, Proposals to Prepare, Proposal Library, Pipeline Forecast and Performance &amp; Analytics all switch to ${next} and start empty. <b style="color:var(--text-1);">${latest}</b> stays exactly as it is: pick it from the year menu at the top any time.${pendingPrev?` ${pendingPrev} ${latest} proposal${pendingPrev===1?' is':'s are'} still pending; they stay in ${latest} — update them there, and set a ${next} expected close date on any you win in ${next} so the revenue counts toward ${next}.`:''}</div>
        ${ongoingProjectsHTML(latest, next)}
        ${exist ? `<div class="section-note" style="margin-bottom:0;">A ${next} target of <b>${fmtMoney(exist.total)}</b> is already saved (from the Pipeline Forecast planner) — it will be used.</div>` : `
        <div class="field-row">
          <div class="field"><label>${next} Target (EGP)</label><input type="number" id="sy-total" value="${p.total}"></div>
          <div class="field"><label>Consulting</label><input type="number" id="sy-consulting" value="${p.cT}"></div>
          <div class="field"><label>Pulse</label><input type="number" id="sy-pulse" value="${p.pT}"></div>
        </div>
        <div class="section-note" style="margin-bottom:0;">Suggested from ${esc(p.base.label)} ${p.growthPct>=0?'+':''}${p.growthPct}%, with the department split and quarterly phasing from the Pipeline Forecast planner. Edit it here, or change it later in that planner.</div>`}
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="startNewYear()">Start ${next}</button>
      </div>
    </div>
  </div>`;
}
function ongoingProjectsHTML(latest, next){
  const won = state.opportunities.filter(o=>oppYear(o)===latest && o.stage==='Won' && (Number(o.value)||0)>0).sort((a,b)=>(b.value||0)-(a.value||0));
  const shown = won.slice(0,15);
  return `<div style="margin-bottom:16px;">
    <div class="panel-title-sm" style="text-transform:none;margin-bottom:6px;">Ongoing projects — split the fee between ${latest} and ${next}</div>
    <div style="font-size:12px;color:var(--text-3);line-height:1.55;margin-bottom:8px;">Projects commissioned in ${latest} that finish in ${next}: choose how much of the fee counts in Q4 ${latest} and how much in Q1 ${next} (or any quarters). The ${next} share then counts toward the ${next} target. ${won.length>shown.length?`Showing the ${shown.length} largest of ${won.length} — for any other, open the proposal and use “Split fee”.`:''}</div>
    ${shown.length ? `<div style="max-height:190px;overflow:auto;border:1px solid var(--line);border-radius:10px;">
      ${shown.map(o=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--line);">
        <div style="min-width:0;"><div style="font-size:12.5px;color:var(--text-1);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(o.name)}</div>
          <div style="font-size:11px;color:var(--text-3);">${esc(o.client||'—')} · ${fmtMoney(o.value)}${isPhased(o)?` · <span style="color:var(--brass-bright);">⇄ ${esc(phasingLabel(o))}</span>`:''}</div></div>
        <button class="btn btn-ghost btn-sm" style="flex-shrink:0;" onclick="openPhasingModal('${o.id}', true)">${isPhased(o)?'Edit split':'Split…'}</button>
      </div>`).join('')}
    </div>` : `<div style="font-size:12px;color:var(--text-3);">No commissioned projects with a £ fee in ${latest}.</div>`}
  </div>`;
}
function startNewYear(){
  const latest = Math.max(...availableYears()), next = latest+1;
  state.yearTargets = state.yearTargets || {};
  if(!(state.yearTargets[next] && state.yearTargets[next].total)){
    const v = id => Number((document.getElementById(id)||{}).value)||0;
    const total = v('sy-total'), c = v('sy-consulting'), pu = v('sy-pulse'), p = planTargets();
    const same = total===p.total && c===p.cT && pu===p.pT;
    state.yearTargets[next] = Object.assign({total: total>0?total:null, consulting:c, pulse:pu}, same ? {quarters:{total:p.tq, consulting:p.cq, pulse:p.pq}, plannedFrom:{basis:p.key, growth:p.growthPct}} : {});
    saveKey('bdos:yearTargets', state.yearTargets);
  }
  const t = state.yearTargets[next];
  state.activeYear = next;
  saveKey('bdos:activeYear', next);
  logActivity('update', `${latest} closed out — now tracking <b>${next}</b>${t&&t.total?` with a target of <b>${fmtMoney(t.total)}</b>`:''}`);
  closeModal(); render();
  showToast(`Now tracking ${next}`);
}
function advanceToNextYear(){ startNewYear(); }

function monthName(ym){ const [y,m] = ym.split('-').map(Number); return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m-1]+' '+y; }
function setMiKind(k){
  document.getElementById('mi-kind').value = k;
  document.getElementById('mi-k-one').classList.toggle('active', k==='one');
  document.getElementById('mi-k-ret').classList.toggle('active', k==='retainer');
  document.getElementById('mi-one').style.display = k==='one' ? 'block' : 'none';
  document.getElementById('mi-ret').style.display = k==='retainer' ? 'block' : 'none';
  if(k==='retainer') updateRetainerSummary();
}
function readRetainerForm(){
  const monthly = Number(document.getElementById('mi-monthly').value)||0;
  const start = document.getElementById('mi-start').value, end = document.getElementById('mi-end').value;
  const earnedOnly = document.getElementById('mi-earned').checked;
  return {monthly, start, end, earnedOnly, months: (start && end) ? retainerMonths({start,end}) : []};
}
function updateRetainerSummary(){
  const el = document.getElementById('mi-summary'); if(!el) return;
  const r = readRetainerForm();
  if(!r.start || !r.end){ el.textContent = 'Pick a start and an end month.'; return; }
  if(r.end < r.start){ el.textContent = 'The end month is before the start month.'; return; }
  const nowYM = new Date().toISOString().slice(0,7), byYear = {};
  r.months.forEach(ym=>{ const y = yearOf(ym); byYear[y] = byYear[y] || {n:0, counted:0}; byYear[y].n++; if(!r.earnedOnly || ym<=nowYM) byYear[y].counted++; });
  const parts = Object.keys(byYear).map(y=>`${y}: ${byYear[y].counted} month${byYear[y].counted===1?'':'s'} = ${fmtMoney(byYear[y].counted*r.monthly)}`);
  el.innerHTML = `<b style="color:var(--text-1);">${r.months.length} month${r.months.length===1?'':'s'} × ${fmtMoney(r.monthly)} = ${fmtMoney(r.months.length*r.monthly)}</b> over the whole period · counts toward the target as — ${parts.join(' · ')}${r.earnedOnly?' (months already earned only)':''}`;
}
function openManualInputModal(){
  const y = CURRENT_YEAR();
  const list = currentYearManualInputs().slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''));
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:580px;">
      <div class="modal-head"><div class="modal-title">Manual Inputs — ${y} Target</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="section-note">Use this for revenue that counts toward the target but isn't tracked as a proposal or opportunity — a one-off amount (adjustments, off-book wins) or a <b>monthly retainer</b> that runs for a period. These add directly to the won total and to the relevant department.</div>
        <input type="hidden" id="mi-kind" value="one">
        <div class="field"><label>Type</label>
          <div class="role-row">
            <div class="role-opt active" id="mi-k-one" onclick="setMiKind('one')">One-off amount</div>
            <div class="role-opt" id="mi-k-ret" onclick="setMiKind('retainer')">🔁 Monthly retainer</div>
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>Description</label><input type="text" id="mi-desc" placeholder="e.g. Retainer — Client X"></div>
          <div class="field"><label>Department</label><select class="input" id="mi-dept">
            <option value="Consulting">Consulting</option>
            <option value="Pulse">Pulse</option>
          </select></div>
        </div>
        <div id="mi-one">
          <div class="field-row">
            <div class="field"><label>Value (EGP)</label><input type="number" id="mi-value" placeholder="e.g. 250000"></div>
            <div class="field"><label>Date</label><input type="date" id="mi-date" value="${yearDefaultDate()}"></div>
          </div>
        </div>
        <div id="mi-ret" style="display:none;">
          <div class="field-row">
            <div class="field"><label>Monthly fee (EGP)</label><input type="number" id="mi-monthly" placeholder="e.g. 100000" oninput="updateRetainerSummary()"></div>
            <div class="field"><label>First month</label><input type="month" id="mi-start" value="${y}-01" onchange="updateRetainerSummary()"></div>
            <div class="field"><label>Last month</label><input type="month" id="mi-end" value="${y}-12" onchange="updateRetainerSummary()"></div>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-2);cursor:pointer;margin-bottom:10px;"><input type="checkbox" id="mi-earned" style="width:15px;height:15px;accent-color:var(--brass);" onchange="updateRetainerSummary()"> Count only the months already earned (otherwise the whole period counts now, like a commissioned proposal)</label>
          <div id="mi-summary" class="section-note" style="margin-bottom:12px;">Enter a monthly fee to see what it adds up to.</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="saveManualInput()">${ICONS.plus} Add</button>
        <div class="hairline"></div>
        <div class="panel-title-sm" style="text-transform:none;margin-bottom:8px;">On record for ${y} (${list.length})</div>
        ${list.length ? list.map(m=>{
          const amt = manualAmount(m, y);
          const detail = m.kind==='retainer'
            ? `${esc(m.serviceLine)} · 🔁 ${fmtMoney(m.monthly)}/month · ${monthName(m.start)} – ${monthName(m.end)} · counts <b style="color:var(--text-2);">${fmtMoney(amt)}</b> in ${y} (${fmtMoney(m.value)} in total)${m.earnedOnly?' · earned months only':''}`
            : `${esc(m.serviceLine)} · ${m.date||''} · ${fmtMoney(m.value)}`;
          return `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);gap:10px;">
            <div style="min-width:0;">
              <div style="font-size:12.5px;color:var(--text-1);font-weight:600;">${esc(m.desc||(m.kind==='retainer'?'Monthly retainer':'Manual entry'))}</div>
              <div style="font-size:11px;color:var(--text-3);line-height:1.5;">${detail}</div>
            </div>
            <div class="close-x" onclick="deleteManualInput('${m.id}')" title="Remove">${ICONS.x}</div>
          </div>`; }).join('') : `<div class="empty-sub" style="text-align:left;">No manual inputs recorded for ${y} yet.</div>`}
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Close</button>
      </div>
    </div>
  </div>`;
}
function saveManualInput(){
  const kind = document.getElementById('mi-kind').value;
  const desc = document.getElementById('mi-desc').value.trim();
  const serviceLine = document.getElementById('mi-dept').value;
  state.manualInputs = state.manualInputs || [];
  if(kind==='retainer'){
    const r = readRetainerForm();
    if(r.monthly<=0){ showToast('Enter a monthly fee greater than 0'); return; }
    if(!r.start || !r.end){ showToast('Pick the first and last month'); return; }
    if(r.end < r.start){ showToast('The last month must not be before the first'); return; }
    if(r.months.length>120){ showToast('A retainer can run for at most 120 months'); return; }
    state.manualInputs.push({id:uid('mi'), kind:'retainer', desc, serviceLine, monthly:r.monthly, start:r.start, end:r.end, earnedOnly:r.earnedOnly, date:r.start+'-01', value:r.monthly*r.months.length});
    saveKey('bdos:manualInputs', state.manualInputs);
    logActivity('update', `Monthly retainer added — <b>${fmtMoney(r.monthly)}</b>/month × ${r.months.length} (${monthName(r.start)} – ${monthName(r.end)}) to ${serviceLine}${desc?` (${esc(desc)})`:''}`);
    showToast('Retainer added');
    openManualInputModal(); render();
    return;
  }
  const value = Number(document.getElementById('mi-value').value)||0;
  const date = document.getElementById('mi-date').value || `${CURRENT_YEAR()}-01-01`;
  if(value<=0){ showToast('Enter a value greater than 0'); return; }
  state.manualInputs.push({id:uid('mi'), desc, serviceLine, value, date});
  saveKey('bdos:manualInputs', state.manualInputs);
  logActivity('update', `Manual input added — <b>${fmtMoney(value)}</b> to ${serviceLine}${desc?` (${esc(desc)})`:''}`);
  showToast('Manual input added');
  openManualInputModal();
  render();
}
function deleteManualInput(id){
  const mi = (state.manualInputs||[]).find(m=>m.id===id);
  state.manualInputs = (state.manualInputs||[]).filter(m=>m.id!==id);
  saveKey('bdos:manualInputs', state.manualInputs);
  logActivity('update', `Manual revenue input removed${mi?` — <b>${esc(mi.desc||mi.label||mi.serviceLine||'entry')}</b> (${fmtMoney(mi.value)}${mi.kind==='retainer'?' retainer':''})`:''}`);
  openManualInputModal();
  render();
}

function monthLabel(dateStr){
  if(!dateStr) return '—';
  const d = new Date(dateStr+'T00:00:00');
  if(isNaN(d)) return dateStr;
  return d.toLocaleDateString('en-US',{month:'short',year:'numeric'});
}
function openTargetBreakdownModal(scope){
  const rows = [];
  wonRevenueOpps(CURRENT_YEAR()).forEach(({o, frac})=>{
    const yr = CURRENT_YEAR(), tag = isPhased(o) ? ` — ${Math.round(frac*100)}% counted in ${yr}` : '';
    const dateOf = isPhased(o) ? ((oppMonthParts(o).find(p=>yearOf(p.ym)===yr)||{}).ym||'')+'-01' : (o.expectedCloseDate||o.createdDate);
    const full = deptContribution(o), v = (Number(o.value)||0)*frac;
    if(hasDeptSplit(o)){
      if(full.consulting*frac>0 && (scope==='All' || scope==='Consulting')) rows.push({name:o.name+tag, client:o.client, type:'Consulting', value:full.consulting*frac, date:dateOf, oppId:o.id});
      if(full.pulse*frac>0 && (scope==='All' || scope==='Pulse')) rows.push({name:o.name+tag, client:o.client, type:'Pulse', value:full.pulse*frac, date:dateOf, oppId:o.id});
    } else if(o.serviceLine==='Cross-Practice'){
      if(scope==='All') rows.push({name:o.name+tag, client:o.client, type:'Cross-Practice (not split yet)', value:v, date:dateOf, oppId:o.id});
    } else if(scope==='All'){
      rows.push({name:o.name+tag, client:o.client, type:o.serviceLine, value:v, date:dateOf, oppId:o.id});
    } else if(o.serviceLine===scope){
      rows.push({name:o.name+tag, client:o.client, type:scope, value:v, date:dateOf, oppId:o.id});
    }
  });
  currentYearManualInputs().forEach(m=>{
    if(scope==='All' || m.serviceLine===scope){
      const amt = manualAmount(m, CURRENT_YEAR());
      if(m.kind==='retainer'){
        const n = retainerMonths(m).filter(ym=>yearOf(ym)===CURRENT_YEAR()).length;
        if(amt>0) rows.push({name:`${m.desc||'Monthly retainer'} — retainer ${fmtMoney(m.monthly)}/mo`, client:`${monthName(m.start)} – ${monthName(m.end)}`, type:m.serviceLine||'—', value:amt, date:(retainerMonths(m).find(ym=>yearOf(ym)===CURRENT_YEAR())||m.start)+'-01', manualId:m.id});
      } else {
        rows.push({name:m.desc||'Manual entry', client:'', type:m.serviceLine||'—', value:Number(m.value)||0, date:m.date, manualId:m.id});
      }
    }
  });
  rows.sort((a,b)=>(a.date||'').localeCompare(b.date||''));
  const total = rows.reduce((s,r)=>s+r.value,0);
  const scopeLabel = scope==='All' ? 'Total Company' : scope;
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:640px;">
      <div class="modal-head"><div class="modal-title">${esc(scopeLabel)} — What Contributed</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="section-note">${rows.length} item${rows.length===1?'':'s'} · ${fmtMoney(total)} total toward the ${CURRENT_YEAR()} target</div>
        ${rows.length ? `<table><thead><tr><th>Item</th><th>Type</th><th>Value</th><th>Month</th></tr></thead><tbody>
          ${rows.map(r=>`<tr class="row" ${r.oppId?`onclick="closeModal();openOppDrawer('${r.oppId}')"`:''} style="${r.oppId?'cursor:pointer;':''}">
            <td><b>${esc(r.name)}</b>${r.client?`<div style="color:var(--text-3);font-size:11px;">${esc(r.client)}</div>`:''}</td>
            <td>${esc(r.type)}</td>
            <td style="font-family:var(--font-mono)">${fmtMoney(r.value)}</td>
            <td>${monthLabel(r.date)}</td>
          </tr>`).join('')}
        </tbody></table>` : `<div class="empty" style="padding:20px 10px;"><div class="empty-sub">Nothing has contributed to ${esc(scopeLabel)} yet.</div></div>`}
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Close</button>
      </div>
    </div>
  </div>`;
}

function activityColor(type){
  if(type==='win') return 'var(--teal)';
  if(type==='loss') return 'var(--brick)';
  if(type==='proposal') return 'var(--blue)';
  if(type==='team') return 'var(--brass)';
  if(type==='undo') return 'var(--amber)';
  return 'var(--text-3)';
}

function stageLabel(stage){
  return stage==='Won' ? 'Commissioned' : stage;
}
function stagePill(stage){
  const map = {
    'Won':'pill-teal','Lost':'pill-brick','Submitted':'pill-blue'
  };
  return `<span class="pill ${map[stage]||'pill-neutral'}"><span class="pill-dot" style="background:currentColor"></span>${esc(stageLabel(stage))}</span>`;
}

function emptyState(icon,title,sub,onclick,cta){
  return `<div class="empty">
    <div class="empty-icon">${ICONS[icon]||ICONS.empty}</div>
    <div class="empty-title">${title}</div>
    <div class="empty-sub">${sub}</div>
    ${cta?`<button class="btn btn-primary btn-sm" onclick="${onclick}">${ICONS.plus} ${cta}</button>`:''}
  </div>`;
}

function mountDashboardGauge(){
  const canvas = document.getElementById('gaugeChart');
  if(!canvas || !window.Chart) return;
  const wr = winRate() || 0;
  if(state.charts.gauge) state.charts.gauge.destroy();
  state.charts.gauge = new Chart(canvas, {
    type:'doughnut',
    data:{ datasets:[{ data:[wr, 100-wr], backgroundColor:['#6C68D6','#ECE9F7'], borderWidth:0 }] },
    options:{
      circumference:180, rotation:270, cutout:'75%',
      plugins:{legend:{display:false}, tooltip:{enabled:false}},
      animation:{duration:600}
    }
  });
}

/* ---------- Executive Center options ---------- */
// The Company Target panel (and the target in the summary banner) is hidden for everyone until an
// owner or editor turns it back on in Settings. Stored with the workspace, so it is the same for all.
function showCompanyTarget(){ return !!(state.dashboardPrefs && state.dashboardPrefs.showCompanyTarget); }
function setShowCompanyTarget(on){
  state.dashboardPrefs = Object.assign({}, state.dashboardPrefs, {showCompanyTarget: !!on});
  saveKey('bdos:dashboardPrefs', state.dashboardPrefs);
  logActivity('update', `Company Target on the Executive Center ${on?'shown':'hidden'}`);
  render();
  showToast(on ? 'Company Target is shown on the Executive Center' : 'Company Target is hidden on the Executive Center');
}
// Per-person display choices (collapsed summary, theme), kept in this browser.
function uiPref(k){ try{ return JSON.parse(localStorage.getItem('bdos-ui:'+k)); }catch(e){ return null; } }
function setUiPref(k, v){ try{ localStorage.setItem('bdos-ui:'+k, JSON.stringify(v)); }catch(e){} }
function toggleHero(){ setUiPref('heroCollapsed', !uiPref('heroCollapsed')); render(); }
