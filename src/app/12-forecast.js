/* ===================== FORECAST ===================== */
function quarterOf(dateStr){
  if(!dateStr) return null;
  const d = new Date(dateStr+'T00:00:00');
  if(isNaN(d)) return null;
  const q = Math.floor(d.getMonth()/3)+1;
  return `${d.getFullYear()} Q${q}`;
}
function buildForecast(){
  const list = openOpps().filter(o=>o.expectedCloseDate);
  const map = {};
  list.forEach(o=>{
    const q = quarterOf(o.expectedCloseDate);
    if(!q) return;
    if(!map[q]) map[q] = {value:0, weighted:0, count:0, ids:[]};
    map[q].ids.push(o.id);
    map[q].value += Number(o.value)||0;
    map[q].weighted += (Number(o.value)||0) * ((Number(o.probability)||STAGE_PROB[o.stage]||0)/100);
    map[q].count += 1;
  });
  const quarters = Object.keys(map).sort();
  return {map, quarters};
}
/* ===================== NEXT-YEAR TARGET PLANNER ===================== */
function setPlanBasis(v){ state.planBasis = v; state.planConsultingShare = null; render(); }
function setPlanGrowth(v){ state.planGrowth = v===''?null:Number(v); render(); }
function setPlanConsultingShare(v){ state.planConsultingShare = v===''?null:Number(v); render(); }
function closedYears(){ return [...new Set(state.opportunities.map(oppYear).filter(Boolean))].filter(y=>y<CURRENT_YEAR()).sort((a,b)=>a-b); }
function planBases(){
  const cur = CURRENT_YEAR(), yt = (state.yearTargets && state.yearTargets[cur]) || {}, cy = closedYears(), out = {};
  const ach = y => { const d = deptWonByYear(y); return {c:d.consulting||0, p:d.pulse||0, t:(d.consulting||0)+(d.pulse||0)}; };
  if(yt.total){ const c=yt.consulting||0, p=yt.pulse||0; out.target = {label:`${cur} target`, total:yt.total, share:(c+p)?c/(c+p):0.64}; }
  if(cy.length){ const y=cy[cy.length-1], a=ach(y); out.last = {label:`${y} achieved (last closed year)`, total:a.t, share:a.t?a.c/a.t:0.5}; }
  if(cy.length>1){ const all=cy.map(ach), sumT=all.reduce((s,a)=>s+a.t,0), sumC=all.reduce((s,a)=>s+a.c,0);
    out.avg = {label:`Average of ${cy[0]}–${cy[cy.length-1]}`, total:sumT/all.length, share:sumT?sumC/sumT:0.5}; }
  const dv = deptWonByYear(cur), won = (dv.consulting||0)+(dv.pulse||0);
  out.projected = {label:`${cur} projected finish`, total:won+weightedPipelineValue(), share:won?dv.consulting/won:0.5};
  return out;
}
function planTargets(){
  const bases = planBases();
  const key = bases[state.planBasis] ? state.planBasis : (bases.target ? 'target' : bases.last ? 'last' : 'projected');
  const base = bases[key];
  const growthPct = state.planGrowth==null ? 10 : state.planGrowth;
  const total = Math.round(base.total*(1+growthPct/100));
  const shareAuto = Math.round(base.share*100);
  const cPct = state.planConsultingShare==null ? shareAuto : Math.max(0, Math.min(100, state.planConsultingShare));
  const cT = Math.round(total*cPct/100), pT = total-cT;
  const dq = deptSeasonData('quarter');
  const shares = d => { const v=[0,1,2,3].map(i=>dq&&dq.years[i]?dq.D[d][i].value/dq.years[i]:0), s=v.reduce((a,b)=>a+b,0); return s ? v.map(x=>x/s) : [0.25,0.25,0.25,0.25]; };
  const phase = (target, sh) => { const arr = sh.map(s=>Math.round(target*s)); arr[3] += target-arr.reduce((a,b)=>a+b,0); return arr; };
  const cSh = shares('Consulting'), pSh = shares('Pulse');
  const cq = phase(cT,cSh), pq = phase(pT,pSh);
  return {planYear:CURRENT_YEAR()+1, key, bases, base, growthPct, total, shareAuto, cPct, cT, pT, cq, pq, tq:cq.map((v,i)=>v+pq[i]), cSh, pSh, yearsOfHistory: dq?Math.max(...dq.years):0};
}
function applyPlannedTarget(){
  const p = planTargets();
  state.yearTargets = state.yearTargets || {};
  state.yearTargets[p.planYear] = {total:p.total, consulting:p.cT, pulse:p.pT, quarters:{total:p.tq, consulting:p.cq, pulse:p.pq}, plannedFrom:{basis:p.key, growth:p.growthPct}};
  saveKey('bdos:yearTargets', state.yearTargets);
  logActivity('update', `${p.planYear} target planned at <b>${fmtMoney(p.total)}</b> — Consulting ${fmtMoney(p.cT)}, Pulse ${fmtMoney(p.pT)} (${p.growthPct>=0?'+':''}${p.growthPct}% on ${esc(p.base.label)})`);
  render();
  showToast(`${p.planYear} target saved`);
}
function planTargetPanelHTML(){
  const p = planTargets(), cur = CURRENT_YEAR(), py = p.planYear;
  const existing = state.yearTargets && state.yearTargets[py] && state.yearTargets[py].total;
  const curT = (state.yearTargets && state.yearTargets[cur] && state.yearTargets[cur].total) || 0;
  const pct = (a,b) => b ? `${a>=b?'+':''}${Math.round((a/b-1)*100)}%` : '—';
  const sub = t => `<div style="font-size:11px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:10px;">${t}</div>`;
  const order = ['target','last','avg','projected'];
  const basisOpts = order.filter(k=>p.bases[k]).map(k=>`<option value="${k}" ${p.key===k?'selected':''}>${esc(p.bases[k].label)} — ${fmtMoney(p.bases[k].total)}</option>`).join('');
  const Q = ['Q1','Q2','Q3','Q4'];
  const qTip = (d, i, v, target, sh) => tipHTML(`${d} ${Q[i]} ${py} — ${fmtMoney(v)}`, [[`Share of ${d}'s year`, Math.round(sh[i]*100)+'%'],[`${d} ${py} target`, fmtMoney(target)]], `Phased by when ${d} has historically won business: its average £ won per quarter across every year on record.`);
  const bars = svgBarChart({labels:Q, series:[{name:'Consulting',color:'#6C68D6',values:p.cq},{name:'Pulse',color:'#B1A7DA',values:p.pq}], yFmt:fmtMoney, valFmt:fmtMoney, w:540, h:250, mL:60,
    tipFn:(si,i)=> si===0 ? qTip('Consulting',i,p.cq[i],p.cT,p.cSh) : qTip('Pulse',i,p.pq[i],p.pT,p.pSh)});
  const rows = Q.map((q,i)=>`<tr ${tipAttr(`${q} ${py} target — ${fmtMoney(p.tq[i])}`, [['Consulting', fmtMoney(p.cq[i])+' ('+Math.round(p.cSh[i]*100)+'%)'],['Pulse', fmtMoney(p.pq[i])+' ('+Math.round(p.pSh[i]*100)+'%)'],['Share of the year', (p.total?Math.round(p.tq[i]/p.total*100):0)+'%']], 'Consulting and Pulse are phased separately, each by its own history.')}><td><b>${q}</b></td><td style="font-family:var(--font-mono)">${fmtMoney(p.cq[i])}</td><td style="font-family:var(--font-mono)">${fmtMoney(p.pq[i])}</td><td style="font-family:var(--font-mono)">${fmtMoney(p.tq[i])}</td><td style="font-family:var(--font-mono);color:var(--text-3)">${p.total?Math.round(p.tq[i]/p.total*100):0}%</td></tr>`).join('');
  const kpi = (label, val, note, tip) => `<div class="kpi-card" ${tip}><div class="kpi-label">${label}</div><div class="kpi-value" style="font-size:24px;">${val}</div><div class="kpi-delta">${note}</div></div>`;
  return `
  <div class="panel">
    <div class="panel-head">
      <div><div class="panel-title">Plan ${py} Target</div><div class="panel-title-sm">Suggested from your history — department split and quarterly seasonality included</div></div>
      <button class="btn btn-primary btn-sm" onclick="applyPlannedTarget()">${existing?`Replace ${py} target`:`Set as ${py} target`}</button>
    </div>
    <div style="display:grid;grid-template-columns:2fr 1fr 1fr;gap:16px;margin-bottom:6px;">
      <div class="field"><label>Start from</label><select class="input" onchange="setPlanBasis(this.value)">${basisOpts}</select></div>
      <div class="field"><label>Growth on top (%)</label><input type="number" class="input" value="${p.growthPct}" step="1" onchange="setPlanGrowth(this.value)"></div>
      <div class="field"><label>Consulting share (%) <span style="color:var(--text-3);font-weight:400;">· auto ${p.shareAuto}%</span></label><input type="number" class="input" value="${p.cPct}" min="0" max="100" step="1" onchange="setPlanConsultingShare(this.value)"></div>
    </div>
    <div class="kpi-row" style="grid-template-columns:repeat(3,1fr);margin:6px 0 20px 0;">
      ${kpi(`${py} target`, fmtMoney(p.total), `${pct(p.total,p.base.total)} on ${esc(p.base.label)}${curT?` · ${pct(p.total,curT)} on ${cur} target`:''}`, tipAttr(`${py} target — ${fmtMoney(p.total)}`, [['Starting point', fmtMoney(p.base.total)+' ('+p.base.label+')'],['Growth added', (p.growthPct>=0?'+':'')+p.growthPct+'%'],['Result', fmtMoney(p.total)]], 'Starting point × (1 + growth).'))}
      ${kpi('Consulting', fmtMoney(p.cT), `${p.cPct}% of the target`, tipAttr(`Consulting ${py} target — ${fmtMoney(p.cT)}`, [['Share', p.cPct+'%'],['Auto share from the starting point', p.shareAuto+'%']], 'The split starts from the starting point’s own Consulting / Pulse mix. Edit the share above to shift it.'))}
      ${kpi('Pulse', fmtMoney(p.pT), `${100-p.cPct}% of the target`, tipAttr(`Pulse ${py} target — ${fmtMoney(p.pT)}`, [['Share', (100-p.cPct)+'%'],['Auto share from the starting point', (100-p.shareAuto)+'%']], 'The remainder after Consulting.'))}
    </div>
    <div style="display:grid;grid-template-columns:1.3fr 1fr;gap:28px;align-items:start;">
      <div>${sub(`${py} target by quarter — Consulting vs. Pulse`)}${bars}</div>
      <div>${sub('Quarterly phasing')}
        <table style="font-size:12px;"><thead><tr><th>Quarter</th><th>Consulting</th><th>Pulse</th><th>Total</th><th>Of year</th></tr></thead><tbody>${rows}
        <tr><td><b>${py}</b></td><td style="font-family:var(--font-mono);font-weight:700;">${fmtMoney(p.cT)}</td><td style="font-family:var(--font-mono);font-weight:700;">${fmtMoney(p.pT)}</td><td style="font-family:var(--font-mono);font-weight:700;">${fmtMoney(p.total)}</td><td></td></tr></tbody></table>
      </div>
    </div>
    <div class="section-note" style="margin:14px 0 0 0;">Total = starting point × (1 + growth). The split starts from that starting point's own Consulting / Pulse mix — change the share to shift it. Each department is then phased by quarter using when it has historically won business (average £ won per quarter across all years on record): Consulting ${p.cSh.map((s,i)=>`Q${i+1} ${Math.round(s*100)}%`).join(' · ')}; Pulse ${p.pSh.map((s,i)=>`Q${i+1} ${Math.round(s*100)}%`).join(' · ')}.${existing?` A ${py} target of ${fmtMoney(existing)} is already saved — setting this replaces it.`:''} Once saved, the Annual Operating Plan and the quarterly reports use this phasing instead of an even split.</div>
  </div>`;
}

function renderForecastBody(){
  const undated = openOpps().filter(o=>!o.expectedCloseDate);
  if(!openOpps().length){
    return emptyState('forecast','No open pipeline to forecast','Once opportunities have expected close dates, they will roll up into a quarterly weighted forecast here.', null, null) + planTargetPanelHTML();
  }
  const {map, quarters} = buildForecast();
  const totalValue = quarters.reduce((s,q)=>s+map[q].value,0);
  const totalWeighted = quarters.reduce((s,q)=>s+map[q].weighted,0);
  return `
  <div class="kpi-row" style="grid-template-columns:repeat(3,1fr);">
    <div class="kpi-card" ${drillClick({title:'Open proposals with a close date', ids:quarters.flatMap(q=>map[q].ids)})} ${tipAttr('Forecasted pipeline', [['Total value', fmtMoney(totalValue)],['Quarters covered', quarters.length]], 'Full value of every open proposal that has an expected close date, before any probability is applied.')}><div class="kpi-label">Forecasted Pipeline</div><div class="kpi-value">${fmtMoney(totalValue)}</div><div class="kpi-delta">Across ${quarters.length} quarter${quarters.length===1?'':'s'}</div></div>
    <div class="kpi-card" ${drillClick({title:'Open proposals with a close date', ids:quarters.flatMap(q=>map[q].ids)})} ${tipAttr('Weighted forecast', [['Weighted value', fmtMoney(totalWeighted)],['Total value', fmtMoney(totalValue)]], 'Each open proposal is multiplied by its win chance (High 80%, Medium 50%, Low 20%) and added up — the revenue you can reasonably expect.')}><div class="kpi-label">Weighted Forecast</div><div class="kpi-value">${fmtMoney(totalWeighted)}</div><div class="kpi-delta">Probability-adjusted revenue outlook</div></div>
    <div class="kpi-card" ${undated.length?drillClick({title:'Open proposals with no close date', ids:undated.map(o=>o.id)}):''}><div class="kpi-label">Undated Opportunities</div><div class="kpi-value" style="${undated.length?'color:var(--amber)':''}">${undated.length}</div><div class="kpi-delta">Missing expected close date</div></div>
  </div>
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Weighted Revenue by Quarter</div><div class="panel-title-sm">Full value vs. probability-weighted</div></div></div>
    ${svgBarChart({labels:quarters, series:[{name:'Total value',color:'rgba(108,104,214,0.45)',values:quarters.map(q=>map[q].value)},{name:'Weighted value',color:'#6C68D6',values:quarters.map(q=>map[q].weighted)}], yFmt:fmtMoney, valFmt:fmtMoney, w:900, h:300, drillFn:(si,i)=>({title:'Expected to close in '+quarters[i], ids:map[quarters[i]].ids}), mL:62,
      tipFn:(si,i)=>{ const q=quarters[i], m=map[q]; return tipHTML(`${q} — ${si===0?'total value':'weighted value'} ${fmtMoney(si===0?m.value:m.weighted)}`, [['Open proposals expected to close', m.count],['Total value', fmtMoney(m.value)],['Weighted value', fmtMoney(m.weighted)]], 'Total value adds up every open proposal expected to close that quarter. Weighted value multiplies each one by its win chance (High 80%, Medium 50%, Low 20%), so it is the more realistic number.'); }})}
  </div>
  ${planTargetPanelHTML()}
  <div class="panel" style="padding:0;">
    <table>
      <thead><tr><th>Quarter</th><th># Opportunities</th><th>Total Value</th><th>Weighted Value</th></tr></thead>
      <tbody>
      ${quarters.map(q=>`<tr><td><b>${q}</b></td><td style="font-family:var(--font-mono)">${map[q].count}</td><td style="font-family:var(--font-mono)">${fmtMoney(map[q].value)}</td><td style="font-family:var(--font-mono);color:var(--brass-bright)">${fmtMoney(map[q].weighted)}</td></tr>`).join('')}
      </tbody>
    </table>
  </div>
  ${undated.length ? `<div class="panel">
    <div class="panel-head"><div><div class="panel-title">Missing Close Dates</div><div class="panel-title-sm">These opportunities are excluded from the forecast above</div></div></div>
    ${undated.map(o=>`<div class="activity-item" style="cursor:pointer" onclick="openOppDrawer('${o.id}')">
      <span class="activity-dot" style="background:var(--amber)"></span>
      <div class="activity-text"><b>${esc(o.name)}</b> — ${fmtOppValue(o)}</div>
    </div>`).join('')}
  </div>` : ''}
  `;
}
function renderForecast(){ return renderForecastBody(); }
function mountForecastChart(){
  if(!window.Chart) return;
  const el = document.getElementById('chartForecast');
  if(!el) return;
  const {map, quarters} = buildForecast();
  destroyChart('forecast');
  state.charts.forecast = new Chart(el, {
    type:'bar',
    data:{ labels:quarters, datasets:[
      {label:'Total Value', data:quarters.map(q=>map[q].value), backgroundColor:'rgba(108,104,214,0.22)', borderRadius:4},
      {label:'Weighted Value', data:quarters.map(q=>map[q].weighted), backgroundColor:'#6C68D6', borderRadius:4},
    ]},
    options: baseChartOptions({ scales:{x:{grid:{display:false},ticks:{color:chartText()}},y:{grid:{color:chartGrid()},ticks:{color:chartText(),callback:v=>fmtMoney(v)}}} })
  });
}
