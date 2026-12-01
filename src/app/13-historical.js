/* ===================== HISTORICAL BUSINESS ===================== */
function setHistoricalYear(y){ state.historicalYear = y; render(); }

function renderHistorical(){
  const years = yearsAvailable();
  if(!years.length){
    return emptyState('historical','No prior-year business on record','Once a year closes out, it will show up here as trajectory — separate from the live pipeline.', null, null);
  }
  if(!state.historicalYear || !years.includes(state.historicalYear)) state.historicalYear = years[0];
  const y = state.historicalYear;

  const yearOpps = state.opportunities.filter(o=>oppYear(o)===y);
  const yearProps = state.proposals.filter(p=>propYear(p)===y);
  const won = yearOpps.filter(o=>o.stage==='Won');
  const lost = yearOpps.filter(o=>o.stage==='Lost');
  const hsY = hitStats(yearOpps);
  const totalValue = yearOpps.reduce((s,o)=>s+(Number(o.value)||0),0);
  const wonValue = wonRevenueOpps(y).reduce((s,x)=>s+x.value,0);

  const yearChips = `<div class="filter-bar">
    ${years.map(yr=>`<div class="chip ${yr===y?'active':''}" onclick="setHistoricalYear(${yr})">${yr}</div>`).join('')}
    <div style="margin-left:auto;font-size:12px;color:var(--text-3);">${yearOpps.length} opportunities on record for ${y}</div>
  </div>`;

  const off = officialActuals(y);
  const officialPanel = off ? `
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">${y} Achieved — Official</div><div class="panel-title-sm">Actual revenue achieved by department, from the year-end totals</div></div></div>
    <div style="display:flex;gap:40px;flex-wrap:wrap;">
      <div><div style="font-family:var(--font-display);font-size:22px;color:var(--parchment);">${fmtMoney(off.total)}</div><div style="font-size:11px;color:var(--text-3);">Total</div></div>
      <div><div style="font-family:var(--font-display);font-size:22px;color:#8B87E0;">${fmtMoney(off.consulting)}</div><div style="font-size:11px;color:var(--text-3);">Consulting</div></div>
      <div><div style="font-family:var(--font-display);font-size:22px;color:#C9C5F0;">${fmtMoney(off.pulse)}</div><div style="font-size:11px;color:var(--text-3);">Pulse</div></div>
    </div>
  </div>` : '';

  const kpis = `
  <div class="kpi-row" style="grid-template-columns:repeat(4,1fr);">
    <div class="kpi-card"><div class="kpi-label">Total Value Tracked</div><div class="kpi-value">${fmtMoney(totalValue)}</div><div class="kpi-delta">${yearOpps.length} opportunities</div></div>
    <div class="kpi-card"><div class="kpi-label">Won Value</div><div class="kpi-value">${fmtMoney(wonValue)}</div><div class="kpi-delta">${won.length} commissioned</div></div>
    <div class="kpi-card" ${tipAttr('Hit rate — '+y, [['Proposals sent', hsY.sent],['Won', hsY.won],['Volume hit rate', hsY.vol==null?'—':hsY.vol+'%'],['Value hit rate', hsY.val==null?'—':hsY.val+'%']], 'Commissioned proposals ÷ all proposals sent, by number and by £ value.')}><div class="kpi-label">Hit Rate</div><div class="kpi-value">${hsY.vol===null?'—':hsY.vol+'<span class="unit">%</span>'}</div><div class="kpi-delta">${hsY.won} of ${hsY.sent} sent · ${hsY.val===null?'—':hsY.val+'%'} by value</div></div>
    <div class="kpi-card"><div class="kpi-label">Proposals Logged</div><div class="kpi-value">${yearProps.length}</div><div class="kpi-delta">In the library for ${y}</div></div>
  </div>`;

  const sectorStats = {};
  yearOpps.forEach(o=>{ const k=o.sector||'Other'; (sectorStats[k]=sectorStats[k]||[]).push(o); });
  const sectorRows = Object.keys(sectorStats).sort((a,b)=>sectorStats[b].length-sectorStats[a].length);
  const sectorPanel = sectorRows.length ? `
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">${y} Hit Rate by Sector</div><div class="panel-title-sm">Commissioned ÷ all proposals sent</div></div></div>
    <table><thead><tr><th>Sector</th><th>Sent</th><th>Won</th><th>Volume hit rate</th><th>Value hit rate</th></tr></thead><tbody>
      ${sectorRows.map(s=>{ const d=hitStats(sectorStats[s]);
        return `<tr ${tipAttr(s+' — '+y, [['Proposals sent', d.sent],['Won', d.won],['Lost', d.lost],['Pending', d.pending],['Value won', fmtMoney(d.wonVal)+' of '+fmtMoney(d.sentVal)+' sent']], 'Volume hit rate = won ÷ sent by number. Value hit rate = £ won ÷ £ sent.')}><td>${esc(s)}</td><td style="font-family:var(--font-mono)">${d.sent}</td><td style="font-family:var(--font-mono);color:var(--teal)">${d.won}</td><td style="font-family:var(--font-mono)">${d.vol}%</td><td style="font-family:var(--font-mono)">${d.val==null?'—':d.val+'%'}</td></tr>`;
      }).join('')}
    </tbody></table>
  </div>` : '';

  const table = `
  <div class="panel" style="padding:0;">
    <div class="panel-head" style="padding:20px 20px 0 20px;"><div><div class="panel-title">${y} Opportunities</div><div class="panel-title-sm">Full trajectory record — read from the archive, edit from the drawer</div></div></div>
    <table>
      <thead><tr><th>Opportunity</th><th>Sector</th><th>Stage</th><th>Value</th><th>Owner</th><th>Date</th></tr></thead>
      <tbody>
        ${yearOpps.filter(o=>searchMatches(oppHay(o))).sort((a,b)=>(b.value||0)-(a.value||0)).map(o=>`
        <tr class="row" onclick="openOppDrawer('${o.id}')">
          <td><b>${esc(o.name)}</b><div style="color:var(--text-3);font-size:11px;">${esc(o.client||'')}</div></td>
          <td>${esc(o.sector||'—')}</td>
          <td>${stagePill(o.stage)}</td>
          <td style="font-family:var(--font-mono)">${fmtOppValue(o)}</td>
          <td>${o.owner?`<span class="avatar" style="width:22px;height:22px;font-size:9.5px;">${initials(o.owner)}</span>`:'—'}</td>
          <td style="color:var(--text-3);font-size:12px;">${fmtDate(o.expectedCloseDate||o.createdDate)}</td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>`;

  return `${yearChips}${officialPanel}${kpis}${sectorPanel}${table}`;
}
