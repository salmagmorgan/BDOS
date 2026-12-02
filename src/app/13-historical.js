/* ===================== HISTORICAL BUSINESS ===================== */
function setHistoricalYear(y){ state.historicalYear = y; state.histView = Object.assign(histView(), {month:'All', sector:'All'}); render(); }

function renderHistorical(){
  if(state.historicalCompare) return renderHistoricalCompare();
  // Prior years, plus the current year to date so it can be broken down the same way.
  const years = [...new Set(yearsAvailable().concat(state.opportunities.some(o=>oppYear(o)===CURRENT_YEAR()) ? [CURRENT_YEAR()] : []))].sort((a,b)=>b-a);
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
    ${years.map(yr=>`<div class="chip ${yr===y?'active':''}" onclick="setHistoricalYear(${yr})">${yr}${yr===CURRENT_YEAR()?' (to date)':''}</div>`).join('')}
    <div style="margin-left:auto;font-size:12px;color:var(--text-3);">${yearOpps.length} opportunities on record for ${y}</div>
    <button class="btn btn-primary btn-sm" onclick="openHistoricalCompare()" title="Year-over-year comparison by sector and by client">⇄ Compare years</button>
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
    <div class="kpi-card" ${drillClick({title:'Proposals in '+y, year:y})}><div class="kpi-label">Total Value Tracked</div><div class="kpi-value">${fmtMoney(totalValue)}</div><div class="kpi-delta">${yearOpps.length} opportunities</div></div>
    <div class="kpi-card" ${drillClick({title:'Won in '+y, year:y, stage:'Won'})}><div class="kpi-label">Won Value</div><div class="kpi-value">${fmtMoney(wonValue)}</div><div class="kpi-delta">${won.length} commissioned</div></div>
    <div class="kpi-card" ${drillClick({title:'Proposals sent in '+y, year:y})} ${tipAttr('Hit rate — '+y, [['Proposals sent', hsY.sent],['Won', hsY.won],['Volume hit rate', hsY.vol==null?'—':hsY.vol+'%'],['Value hit rate', hsY.val==null?'—':hsY.val+'%']], 'Commissioned proposals ÷ all proposals sent, by number and by £ value.')}><div class="kpi-label">Hit Rate</div><div class="kpi-value">${hsY.vol===null?'—':hsY.vol+'<span class="unit">%</span>'}</div><div class="kpi-delta">${hsY.won} of ${hsY.sent} sent · ${hsY.val===null?'—':hsY.val+'%'} by value</div></div>
    <div class="kpi-card" ${drillClick({title:'Proposals in '+y, year:y})}><div class="kpi-label">Proposals Logged</div><div class="kpi-value">${yearProps.length}</div><div class="kpi-delta">In the library for ${y}</div></div>
  </div>`;

  const sectorStats = {};
  yearOpps.forEach(o=>{ const k=o.sector||'Other'; (sectorStats[k]=sectorStats[k]||[]).push(o); });
  const sectorRows = Object.keys(sectorStats).sort((a,b)=>sectorStats[b].length-sectorStats[a].length);
  const sectorPanel = sectorRows.length ? `
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">${y} Hit Rate by Sector</div><div class="panel-title-sm">Commissioned ÷ all proposals sent</div></div></div>
    <table><thead><tr><th>Sector</th><th>Sent</th><th>Won</th><th>Volume hit rate</th><th>Value hit rate</th></tr></thead><tbody>
      ${sectorRows.map(s=>{ const d=hitStats(sectorStats[s]);
        return `<tr class="row" ${drillClick({title:s+' proposals in '+y, sector:s, year:y})} ${tipAttr(s+' — '+y, [['Proposals sent', d.sent],['Won', d.won],['Lost', d.lost],['Pending', d.pending],['Value won', fmtMoney(d.wonVal)+' of '+fmtMoney(d.sentVal)+' sent']], 'Volume hit rate = won ÷ sent by number. Value hit rate = £ won ÷ £ sent.')}><td>${esc(s)}</td><td style="font-family:var(--font-mono)">${d.sent}</td><td style="font-family:var(--font-mono);color:var(--teal)">${d.won}</td><td style="font-family:var(--font-mono)">${d.vol}%</td><td style="font-family:var(--font-mono)">${d.val==null?'—':d.val+'%'}</td></tr>`;
      }).join('')}
    </tbody></table>
  </div>` : '';

  const table = historicalProposalsHTML(y, yearOpps);
  const matrix = monthSectorHTML(y, yearOpps);

  return `${yearChips}${officialPanel}${kpis}${kindSplitPanelHTML(y)}${matrix}${sectorPanel}${table}`;
}

/* ---------- Compare years (by sector and by client) ---------- */
function compareYears(){ return [...new Set(state.opportunities.map(oppYear).filter(Boolean))].sort((a,b)=>b-a); }
function openHistoricalCompare(){
  const ys = compareYears();
  const b = state.historicalYear && ys.includes(state.historicalYear) ? state.historicalYear : ys[0];
  const a = ys.find(y=>y<b) || ys[ys.length-1];
  state.cmp = Object.assign({by:'sector', sort:'growth', samePeriod:false}, state.cmp||{}, {a, b});
  state.historicalCompare = true;
  render();
}
function closeHistoricalCompare(){ state.historicalCompare = false; render(); }
function setCmp(k, v){
  if(k==='a' || k==='b') v = Number(v);
  if(k==='samePeriod') v = !!v;
  state.cmp[k] = v;
  render();
}
const normKey = s => String(s||'').trim().replace(/\s+/g,' ').toLowerCase();
const thisYear = () => new Date().getFullYear();
/** Months counted for a year: all of them, or only up to this month when comparing like for like. */
function cmpMonths(){
  const c = state.cmp;
  if(c.samePeriod && (c.a===thisYear() || c.b===thisYear())) return [1, new Date().getMonth()+1];
  return [1, 12];
}
function oppInPeriod(o, y, m0, m1){
  if(oppYear(o)!==y) return false;
  const d = o.expectedCloseDate || o.createdDate || '';
  const m = parseInt(d.slice(5,7), 10);
  return !m || (m>=m0 && m<=m1);
}
/** Per group (sector or client) and year: proposals sent, £ sent, won count, £ won (in-year share of phased fees), hit rates. */
function compareData(){
  const c = state.cmp, [m0, m1] = cmpMonths();
  const groupOf = o => c.by==='client' ? normKey(o.client) || '(no client)' : (o.sector || 'Other');
  const labels = {}, rows = {};
  const row = k => rows[k] = rows[k] || {key:k, a:{sent:0, sentVal:0, won:0, wonVal:0, list:[]}, b:{sent:0, sentVal:0, won:0, wonVal:0, list:[]}};
  for(const [side, y] of [['a', c.a], ['b', c.b]]){
    state.opportunities.forEach(o=>{
      const k = groupOf(o);
      if(c.by==='client' && !labels[k] && o.client) labels[k] = o.client.trim();
      if(oppInPeriod(o, y, m0, m1)){ const r = row(k)[side]; r.sent++; r.sentVal += Number(o.value)||0; r.list.push(o); }
      if(o.stage==='Won'){
        const v = oppValueInMonths(o, y, m0, m1);
        if(v>0){ const r = row(k)[side]; r.won++; r.wonVal += v; }
      }
    });
  }
  const out = Object.values(rows).map(r=>{
    const ha = hitStats(r.a.list), hb = hitStats(r.b.list);
    return Object.assign(r, {
      label: c.by==='client' ? (labels[r.key] || r.key) : r.key,
      hitA: ha.vol, hitB: hb.vol,
      dWon: r.b.wonVal - r.a.wonVal,
      dWonPct: r.a.wonVal ? Math.round((r.b.wonVal - r.a.wonVal) / r.a.wonVal * 100) : null,
      dSent: r.b.sent - r.a.sent,
      tag: (r.a.sent||r.a.won) && !(r.b.sent||r.b.won) ? 'gone' : !(r.a.sent||r.a.won) && (r.b.sent||r.b.won) ? 'new' : '',
    });
  });
  const sorters = {
    growth: (x,y)=>y.dWon-x.dWon || y.dSent-x.dSent,
    decline: (x,y)=>x.dWon-y.dWon || x.dSent-y.dSent,
    largest: (x,y)=>Math.max(y.b.wonVal,y.b.sentVal)-Math.max(x.b.wonVal,x.b.sentVal),
    name: (x,y)=>x.label.localeCompare(y.label),
  };
  return out.sort(sorters[c.sort] || sorters.growth);
}
function deltaCell(d, pct, money){
  if(!d) return `<td style="color:var(--text-3);">—</td>`;
  const up = d>0, col = up ? 'var(--teal)' : 'var(--brick)';
  return `<td style="color:${col};font-family:var(--font-mono);white-space:nowrap;">${up?'▲':'▼'} ${money?fmtMoney(Math.abs(d)):Math.abs(d)}${pct!=null?` <span style="font-size:11px;">(${up?'+':'−'}${Math.abs(pct)}%)</span>`:''}</td>`;
}
function renderHistoricalCompare(){
  const ys = compareYears();
  if(ys.length<2){
    return `<div class="filter-bar"><button class="btn btn-ghost btn-sm" onclick="closeHistoricalCompare()">← Back</button></div>` + emptyState('historical','Need two years to compare','Comparisons appear once there is business on record for at least two years.', null, null);
  }
  const c = state.cmp, [m0, m1] = cmpMonths();
  const partial = m1<12, cy = thisYear();
  const yLabel = y => `${y}${partial ? ` Jan–${MONTH_LABELS[m1-1]}` : (y===cy ? ' (to date)' : '')}`;
  let rows = compareData();
  if(hasSearch()) rows = rows.filter(r=>searchMatches(r.label.toLowerCase()));
  const shown = c.by==='client' ? rows.filter(r=>r.a.sent||r.b.sent||r.a.won||r.b.won).slice(0, state.cmpShowAll ? 10000 : 60) : rows;
  const tot = rows.reduce((t,r)=>{ ['a','b'].forEach(s=>{ t[s].sent+=r[s].sent; t[s].sentVal+=r[s].sentVal; t[s].won+=r[s].won; t[s].wonVal+=r[s].wonVal; t[s].list.push(...r[s].list); }); return t; }, {a:{sent:0,sentVal:0,won:0,wonVal:0,list:[]}, b:{sent:0,sentVal:0,won:0,wonVal:0,list:[]}});
  const tHa = hitStats(tot.a.list).vol, tHb = hitStats(tot.b.list).vol;
  const yearOpts = sel => ys.map(y=>`<option value="${y}" ${y===sel?'selected':''}>${y}</option>`).join('');
  const chip = (k, v, label) => `<div class="chip ${c[k]===v?'active':''}" onclick="setCmp('${k}','${v}')">${label}</div>`;
  const hit = v => v==null ? '—' : v+'%';
  const totDelta = tot.b.wonVal - tot.a.wonVal;

  const head = `
  <div class="filter-bar" style="flex-wrap:wrap;gap:10px;">
    <button class="btn btn-ghost btn-sm" onclick="closeHistoricalCompare()">← Back to ${state.historicalYear||'years'}</button>
    <select class="select" onchange="setCmp('a',this.value)" aria-label="First year">${yearOpts(c.a)}</select>
    <span style="color:var(--text-3);">vs</span>
    <select class="select" onchange="setCmp('b',this.value)" aria-label="Second year">${yearOpts(c.b)}</select>
    ${chip('by','sector','By sector')}${chip('by','client','By client')}
    <select class="select" onchange="setCmp('sort',this.value)" aria-label="Sort">
      ${[['growth','Biggest growth first'],['decline','Biggest decline first'],['largest',`Largest in ${c.b} first`],['name','A–Z']].map(([v,l])=>`<option value="${v}" ${c.sort===v?'selected':''}>${l}</option>`).join('')}
    </select>
    ${(c.a===cy||c.b===cy)?`<label style="font-size:12px;color:var(--text-2);display:flex;gap:6px;align-items:center;"><input type="checkbox" ${c.samePeriod?'checked':''} onchange="setCmp('samePeriod',this.checked)"> Same months only (Jan–${MONTH_LABELS[new Date().getMonth()]})</label>`:''}
    <button class="btn btn-ghost btn-sm" style="margin-left:auto;" onclick="exportCompareExcel()">Excel</button>
  </div>`;

  const kpis = `
  <div class="kpi-row" style="grid-template-columns:repeat(4,1fr);">
    <div class="kpi-card" ${drillClick({title:'Won in '+c.b, year:c.b, stage:'Won'})}><div class="kpi-label">Won value</div><div class="kpi-value">${fmtMoney(tot.b.wonVal)}</div><div class="kpi-delta" style="color:${totDelta>=0?'var(--teal)':'var(--brick)'};">${totDelta>=0?'▲':'▼'} ${fmtMoney(Math.abs(totDelta))} vs ${fmtMoney(tot.a.wonVal)} in ${c.a}</div></div>
    <div class="kpi-card" ${drillClick({title:'Proposals sent in '+c.b, year:c.b})}><div class="kpi-label">Proposals sent</div><div class="kpi-value">${tot.b.sent}</div><div class="kpi-delta">${tot.b.sent-tot.a.sent>=0?'+':''}${tot.b.sent-tot.a.sent} vs ${tot.a.sent} in ${c.a}</div></div>
    <div class="kpi-card"><div class="kpi-label">Hit rate</div><div class="kpi-value">${hit(tHb)}</div><div class="kpi-delta">${hit(tHa)} in ${c.a}</div></div>
    <div class="kpi-card"><div class="kpi-label">${c.by==='client'?'Clients':'Sectors'} active</div><div class="kpi-value">${rows.filter(r=>r.b.sent||r.b.won).length}</div><div class="kpi-delta">${rows.filter(r=>r.a.sent||r.a.won).length} in ${c.a}${c.by==='client'?` · ${rows.filter(r=>r.tag==='new').length} new, ${rows.filter(r=>r.tag==='gone').length} not repeated`:''}</div></div>
  </div>`;

  const tag = r => r.tag==='new' ? ` <span class="pill" style="font-size:9.5px;color:var(--teal);border:1px solid var(--teal);background:transparent;">New in ${c.b}</span>` : r.tag==='gone' ? ` <span class="pill" style="font-size:9.5px;color:var(--amber);border:1px solid var(--amber);background:transparent;">None in ${c.b}</span>` : '';
  const table = `
  <div class="panel" style="padding:0;">
    <div class="panel-head" style="padding:20px 20px 0 20px;"><div><div class="panel-title">${c.by==='client'?'Clients':'Sectors'}: ${yLabel(c.a)} vs ${yLabel(c.b)}</div><div class="panel-title-sm">Won value counts each year's share of phased fees. Hit rate = won ÷ proposals sent.${c.by==='client'&&!state.cmpShowAll&&rows.length>60?` Showing 60 of ${rows.length}.`:''}</div></div></div>
    <div style="overflow-x:auto;"><table>
      <thead><tr><th>${c.by==='client'?'Client':'Sector'}</th><th>Sent ${c.a}</th><th>Sent ${c.b}</th><th>Won ${c.a}</th><th>Won ${c.b}</th><th>Change in won value</th><th>Hit rate ${c.a}</th><th>Hit rate ${c.b}</th></tr></thead>
      <tbody>
        ${shown.map(r=>`<tr class="row" ${drillClick({title:`${r.label}, ${c.a} and ${c.b}`, ids:r.a.list.concat(r.b.list).map(o=>o.id)})} ${tipAttr(r.label, [[`Proposals ${c.a}`, `${r.a.sent} (${fmtMoney(r.a.sentVal)})`],[`Proposals ${c.b}`, `${r.b.sent} (${fmtMoney(r.b.sentVal)})`],[`Won ${c.a}`, `${r.a.won} · ${fmtMoney(r.a.wonVal)}`],[`Won ${c.b}`, `${r.b.won} · ${fmtMoney(r.b.wonVal)}`]], null)}>
          <td><b>${esc(r.label)}</b>${tag(r)}</td>
          <td style="font-family:var(--font-mono);" ${r.a.sent?drillClick({title:`${r.label}, ${c.a}`, ids:r.a.list.map(o=>o.id)}):''}>${r.a.sent}</td><td style="font-family:var(--font-mono);" ${r.b.sent?drillClick({title:`${r.label}, ${c.b}`, ids:r.b.list.map(o=>o.id)}):''}>${r.b.sent}</td>
          <td style="font-family:var(--font-mono);">${fmtMoney(r.a.wonVal)}</td><td style="font-family:var(--font-mono);">${fmtMoney(r.b.wonVal)}</td>
          ${deltaCell(r.dWon, r.dWonPct, true)}
          <td>${hit(r.hitA)}</td><td>${hit(r.hitB)}</td>
        </tr>`).join('') || `<tr><td colspan="8" style="color:var(--text-3);">No matches.</td></tr>`}
        <tr style="border-top:2px solid var(--line);font-weight:700;">
          <td>Total</td><td>${tot.a.sent}</td><td>${tot.b.sent}</td><td>${fmtMoney(tot.a.wonVal)}</td><td>${fmtMoney(tot.b.wonVal)}</td>
          ${deltaCell(totDelta, tot.a.wonVal ? Math.round(totDelta/tot.a.wonVal*100) : null, true)}
          <td>${hit(tHa)}</td><td>${hit(tHb)}</td>
        </tr>
      </tbody>
    </table></div>
    ${c.by==='client'&&rows.length>60?`<div style="padding:12px 20px;"><button class="btn btn-ghost btn-sm" onclick="state.cmpShowAll=!state.cmpShowAll; render();">${state.cmpShowAll?'Show top 60':'Show all '+rows.length}</button></div>`:''}
  </div>`;
  return head + kpis + table;
}
function exportCompareExcel(){
  const c = state.cmp, rows = compareData();
  const data = rows.map(r=>({
    [c.by==='client'?'Client':'Sector']: r.label,
    [`Proposals ${c.a}`]: r.a.sent, [`Proposals ${c.b}`]: r.b.sent,
    [`Sent value ${c.a}`]: Math.round(r.a.sentVal), [`Sent value ${c.b}`]: Math.round(r.b.sentVal),
    [`Won ${c.a}`]: r.a.won, [`Won ${c.b}`]: r.b.won,
    [`Won value ${c.a}`]: Math.round(r.a.wonVal), [`Won value ${c.b}`]: Math.round(r.b.wonVal),
    'Change in won value': Math.round(r.dWon), 'Change %': r.dWonPct==null ? '' : r.dWonPct,
    [`Hit rate ${c.a} %`]: r.hitA==null ? '' : r.hitA, [`Hit rate ${c.b} %`]: r.hitB==null ? '' : r.hitB,
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), c.by==='client'?'By client':'By sector');
  const out = XLSX.write(wb, {bookType:'xlsx', type:'array'});
  bdosSaveFile(`BDOS_${c.a}_vs_${c.b}_by_${c.by}.xlsx`, new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
}

/* ---------- proposals by month and sector ---------- */
function histView(){ return Object.assign({metric:'count', month:'All', sector:'All', stage:'All', group:'none'}, state.histView||{}); }
function setHistView(k, v){ state.histView = Object.assign(histView(), {[k]: v}); render(); }
function setHistCell(month, sector){
  const f = histView();
  const same = String(f.month)===String(month) && f.sector===sector;
  state.histView = Object.assign(f, same ? {month:'All', sector:'All'} : {month:String(month), sector});
  render();
  if(!same){ const t = document.getElementById('hist-proposals'); if(t) t.scrollIntoView({behavior:'smooth', block:'start'}); }
}
const histStats = list => {
  const s = {n:list.length, won:0, lost:0, pending:0, sentVal:0, wonVal:0};
  list.forEach(o=>{ const v = Number(o.value)||0; s.sentVal += v; if(o.stage==='Won'){ s.won++; s.wonVal += v; } else if(o.stage==='Lost') s.lost++; else s.pending++; });
  return s;
};
function monthSectorHTML(y, yearOpps){
  if(!yearOpps.length) return '';
  const f = histView();
  const sectors = [...new Set(yearOpps.map(o=>o.sector||'Other'))].sort((a,b)=>yearOpps.filter(o=>(o.sector||'Other')===b).length - yearOpps.filter(o=>(o.sector||'Other')===a).length);
  const cell = (list) => histStats(list);
  const metricVal = s => f.metric==='sent' ? s.sentVal : f.metric==='won' ? s.wonVal : s.n;
  const show = s => f.metric==='count' ? (s.n ? `${s.n}${s.won?`<span style="font-size:10px;color:var(--teal);display:block;">${s.won} won</span>`:''}` : '') : (metricVal(s) ? fmtMoney(metricVal(s)) : '');
  const grid = sectors.map(sec=>({sec, months: MONTH_LABELS.map((_,i)=>cell(yearOpps.filter(o=>(o.sector||'Other')===sec && oppMonth(o)===i+1)))}));
  const max = Math.max(1, ...grid.flatMap(r=>r.months.map(metricVal)));
  const shade = v => v ? `background:rgba(108,104,214,${(0.12 + 0.6*v/max).toFixed(2)});` : '';
  const tip = (title, s) => tipAttr(title, [['Proposals sent', s.n],['Won', `${s.won} · ${fmtMoney(s.wonVal)}`],['Lost', s.lost],['Pending', s.pending],['Value sent', fmtMoney(s.sentVal)]], 'Click to list these proposals below.');
  const monthTotals = MONTH_LABELS.map((_,i)=>cell(yearOpps.filter(o=>oppMonth(o)===i+1)));
  const active = (m, sec) => String(f.month)===String(m) && f.sector===sec ? 'outline:2px solid var(--brass-bright);outline-offset:-2px;' : '';
  const chip = (v, label) => `<div class="chip ${f.metric===v?'active':''}" onclick="setHistView('metric','${v}')">${label}</div>`;
  return `<div class="panel">
    <div class="panel-head"><div><div class="panel-title">${y} Proposals by Month and Sector</div><div class="panel-title-sm">Each cell is a sector in a month. Click a cell, a month or a sector to list those proposals.</div></div>
      <div style="display:flex;gap:6px;">${chip('count','Number')}${chip('sent','Value sent')}${chip('won','Value won')}</div></div>
    <div style="overflow-x:auto;"><table class="ms-grid" style="min-width:900px;">
      <thead><tr><th>Sector</th>${MONTH_LABELS.map((m,i)=>`<th style="text-align:center;cursor:pointer;${active(i+1,'All')}" onclick="setHistCell(${i+1}, 'All')" title="All ${m} proposals">${m}</th>`).join('')}<th style="text-align:center;">Total</th></tr></thead>
      <tbody>
        ${grid.map(r=>{ const tot = cell(yearOpps.filter(o=>(o.sector||'Other')===r.sec));
          return `<tr><td style="cursor:pointer;white-space:nowrap;${active('All',r.sec)}" onclick="setHistCell('All', ${esc(JSON.stringify(r.sec))})"><b>${esc(r.sec)}</b></td>
          ${r.months.map((s,i)=>`<td style="text-align:center;cursor:${s.n?'pointer':'default'};font-family:var(--font-mono);font-size:12px;${shade(metricVal(s))}${active(i+1,r.sec)}" ${s.n?`onclick="setHistCell(${i+1}, ${esc(JSON.stringify(r.sec))})" ${tip(`${r.sec} · ${MONTH_LABELS[i]} ${y}`, s)}`:''}>${show(s)}</td>`).join('')}
          <td style="text-align:center;font-family:var(--font-mono);font-size:12px;font-weight:700;" ${tip(`${r.sec} · ${y}`, tot)}>${show(tot)}</td></tr>`; }).join('')}
        <tr style="border-top:2px solid var(--line);font-weight:700;"><td>Total</td>${monthTotals.map((s,i)=>`<td style="text-align:center;font-family:var(--font-mono);font-size:12px;" ${s.n?tip(`${MONTH_LABELS[i]} ${y}`, s):''}>${show(s)}</td>`).join('')}
          <td style="text-align:center;font-family:var(--font-mono);font-size:12px;">${show(cell(yearOpps))}</td></tr>
      </tbody>
    </table></div>
  </div>`;
}
function historicalProposalsHTML(y, yearOpps){
  const f = histView();
  const sectors = [...new Set(yearOpps.map(o=>o.sector||'Other'))].sort();
  let list = yearOpps.filter(o=>searchMatches(oppHay(o))
    && (f.month==='All' || oppMonth(o)===Number(f.month))
    && (f.sector==='All' || (o.sector||'Other')===f.sector)
    && (f.stage==='All' || o.stage===f.stage));
  list.sort((a,b)=>(b.value||0)-(a.value||0));
  const opt = (k, v, label) => `<option value="${esc(v)}" ${String(f[k])===String(v)?'selected':''}>${esc(label)}</option>`;
  const row = o => `<tr class="row" onclick="openOppDrawer('${o.id}')">
      <td><b>${esc(o.name)}</b><div style="color:var(--text-3);font-size:11px;">${esc(o.client||'')}</div></td>
      <td>${esc(o.sector||'—')}</td>
      <td>${stagePill(o.stage)}</td>
      <td style="font-family:var(--font-mono)">${fmtOppValue(o)}</td>
      <td>${o.owner?`<span class="avatar" style="width:22px;height:22px;font-size:9.5px;margin-right:6px;">${initials(o.owner)}</span>${esc(o.owner)}`:'—'}</td>
      <td style="color:var(--text-3);font-size:12px;">${esc(monthLabel(o.expectedCloseDate||o.createdDate))}</td>
    </tr>`;
  const groupRow = (label, items) => { const s = histStats(items);
    return `<tr style="background:var(--panel-2);"><td colspan="6" style="font-size:12.5px;"><b>${esc(label)}</b> <span style="color:var(--text-3);">· ${s.n} proposal${s.n===1?'':'s'} · ${fmtMoney(s.sentVal)} sent · ${s.won} won (${fmtMoney(s.wonVal)}) · ${s.lost} lost · ${s.pending} pending</span></td></tr>`; };
  let body;
  if(f.group==='month'){
    body = MONTH_LABELS.map((m,i)=>{ const items = list.filter(o=>oppMonth(o)===i+1); return items.length ? groupRow(`${m} ${y}`, items) + items.map(row).join('') : ''; }).join('')
      + (list.some(o=>!oppMonth(o)) ? groupRow('No month', list.filter(o=>!oppMonth(o))) + list.filter(o=>!oppMonth(o)).map(row).join('') : '');
  } else if(f.group==='sector'){
    const secs = [...new Set(list.map(o=>o.sector||'Other'))].sort((a,b)=>list.filter(o=>(o.sector||'Other')===b).length - list.filter(o=>(o.sector||'Other')===a).length);
    body = secs.map(sec=>{ const items = list.filter(o=>(o.sector||'Other')===sec); return groupRow(sec, items) + items.map(row).join(''); }).join('');
  } else body = list.map(row).join('');
  const s = histStats(list);
  const filtered = f.month!=='All' || f.sector!=='All' || f.stage!=='All';
  return `<div class="panel" style="padding:0;" id="hist-proposals">
    <div class="panel-head" style="padding:20px 20px 0 20px;"><div><div class="panel-title">${y} Proposals</div><div class="panel-title-sm">${s.n} shown · ${fmtMoney(s.sentVal)} sent · ${s.won} won (${fmtMoney(s.wonVal)}) · open one to see or edit it</div></div>
      <button class="btn btn-ghost btn-sm" onclick="exportHistoricalExcel(${y})">Excel</button></div>
    <div class="filter-bar" style="padding:12px 20px 0 20px;">
      <select class="select" onchange="setHistView('month', this.value)" aria-label="Month">${opt('month','All','All months')}${MONTH_LABELS.map((m,i)=>opt('month', String(i+1), m)).join('')}</select>
      <select class="select" onchange="setHistView('sector', this.value)" aria-label="Sector">${opt('sector','All','All sectors')}${sectors.map(x=>opt('sector', x, x)).join('')}</select>
      <select class="select" onchange="setHistView('stage', this.value)" aria-label="Status">${opt('stage','All','All statuses')}${opt('stage','Won','Won')}${opt('stage','Lost','Lost')}${opt('stage','Submitted','Pending')}</select>
      <select class="select" onchange="setHistView('group', this.value)" aria-label="Group by">${opt('group','none','No grouping')}${opt('group','month','Group by month')}${opt('group','sector','Group by sector')}</select>
      ${filtered?`<button class="btn btn-ghost btn-sm" onclick="state.histView = Object.assign(histView(), {month:'All', sector:'All', stage:'All'}); render();">Clear filters</button>`:''}
    </div>
    <div style="overflow-x:auto;"><table>
      <thead><tr><th>Proposal</th><th>Sector</th><th>Status</th><th>Value</th><th>Owner</th><th>Month</th></tr></thead>
      <tbody>${body || `<tr><td colspan="6" style="color:var(--text-3);">No proposals match.</td></tr>`}</tbody>
    </table></div>
  </div>`;
}
function exportHistoricalExcel(y){
  const yearOpps = state.opportunities.filter(o=>oppYear(o)===y);
  const wb = XLSX.utils.book_new();
  const sectors = [...new Set(yearOpps.map(o=>o.sector||'Other'))].sort();
  const sheetFor = (pick) => sectors.map(sec=>Object.assign({Sector:sec}, Object.fromEntries(MONTH_LABELS.map((m,i)=>[m, pick(histStats(yearOpps.filter(o=>(o.sector||'Other')===sec && oppMonth(o)===i+1)))])), {Total: pick(histStats(yearOpps.filter(o=>(o.sector||'Other')===sec)))}));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetFor(s=>s.n)), 'Number by month');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetFor(s=>Math.round(s.sentVal))), 'Value sent by month');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetFor(s=>Math.round(s.wonVal))), 'Value won by month');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(yearOpps.slice().sort((a,b)=>(oppMonth(a)||0)-(oppMonth(b)||0)).map(o=>({Month: MONTH_LABELS[(oppMonth(o)||1)-1], Proposal:o.name, Client:o.client||'', Sector:o.sector||'Other', Department:o.serviceLine||'', Status:stageLabel(o.stage), 'Value EGP':Number(o.value)||0, 'Value $':Number(o.valueUSD)||0, Owner:o.owner||''}))), 'Proposals');
  const out = XLSX.write(wb, {bookType:'xlsx', type:'array'});
  bdosSaveFile(`BDOS_${y}_by_month_and_sector.xlsx`, new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
}
