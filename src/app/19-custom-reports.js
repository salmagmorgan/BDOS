/* ===================== CUSTOM & REFERENCE-BASED REPORTS ===================== */
// One shared engine: a report is an ordered list of COMPONENTS, each of which builds a small declarative "spec"
// (kpis / progress / bars / pie / table / list) from live data. Specs render to the preview, the PDF and PowerPoint.
const CR_COL = {c:'#6C68D6', l:'#B1A7DA', g:'#4FC98A', p:'#F47381', n:'#8189AC'};
function crCtx(year, kind, sub){
  let m0=1, m1=12, label=`FY ${year}`, lastLabel=`FY ${year-1}`;
  if(kind==='quarter'){ m0=(sub-1)*3+1; m1=sub*3; label=`Q${sub} ${year}`; lastLabel=`Q${sub} ${year-1}`; }
  else if(kind==='half'){ m0=sub===1?1:7; m1=sub===1?6:12; label=`H${sub} ${year}`; lastLabel=`H${sub} ${year-1}`; }
  return {year, kind, sub:sub||null, m0, m1, label, lastLabel};
}
function crOpps(ctx){ return state.opportunities.filter(o=>{ if(oppYear(o)!==ctx.year) return false; const m=oppMonth(o); return m && m>=ctx.m0 && m<=ctx.m1; }); }
function crWon(ctx, year){
  const y = year || ctx.year;
  return state.opportunities.filter(o=>o.stage==='Won').map(o=>{ const v=Number(o.value)||0, val=oppValueInMonths(o,y,ctx.m0,ctx.m1); return {o, value:val, frac:v?val/v:0}; }).filter(x=>x.value>0);
}
function crTarget(ctx){
  const yt = (state.yearTargets && state.yearTargets[ctx.year]) || {};
  const q0 = Math.ceil(ctx.m0/3)-1, q1 = Math.ceil(ctx.m1/3)-1, fr = (ctx.m1-ctx.m0+1)/12;
  const ph = (arr, whole) => arr ? arr.slice(q0,q1+1).reduce((a,b)=>a+b,0) : Math.round((whole||0)*fr);
  return {total:ph(yt.quarters&&yt.quarters.total, yt.total), consulting:ph(yt.quarters&&yt.quarters.consulting, yt.consulting), pulse:ph(yt.quarters&&yt.quarters.pulse, yt.pulse)};
}
function crAchieved(ctx){
  if(ctx.kind==='year'){ const off = officialActuals(ctx.year); if(off) return {total:off.total, consulting:off.consulting, pulse:off.pulse}; }
  const wp = crWon(ctx);
  let c = wp.reduce((s,x)=>s+deptContribution(x.o).consulting*x.frac,0), p = wp.reduce((s,x)=>s+deptContribution(x.o).pulse*x.frac,0), t = wp.reduce((s,x)=>s+x.value,0);
  if(ctx.kind==='year'){ t += manualYearTotal(ctx.year); c += manualYearTotal(ctx.year,'Consulting'); p += manualYearTotal(ctx.year,'Pulse'); }
  return {total:t, consulting:c, pulse:p};
}
const crPct = (a,b) => b ? Math.round(a/b*100) : null;
const CR_LIB = [
 {id:'headlines', t:'Headlines', d:'A few plain-English bullets summarising the period.', kw:['executive summary','summary','key messages','headline','highlights','commentary','introduction','at a glance','overview'], build:ctx=>{
    const a = crAchieved(ctx), tg = crTarget(ctx), hs = hitStats(crOpps(ctx)), wins = crWon(ctx).sort((x,y)=>y.value-x.value);
    const items = [`${ctx.label}: <b>${fmtMoney(a.total)}</b> commissioned${tg.total?` — ${crPct(a.total,tg.total)}% of the ${fmtMoney(tg.total)} target`:''}.`,
      `Consulting ${fmtMoney(a.consulting)} · Pulse ${fmtMoney(a.pulse)}.`,
      `${hs.sent} proposals sent; <b>${hs.vol==null?'—':hs.vol+'%'}</b> commissioned by number, <b>${hs.val==null?'—':hs.val+'%'}</b> by value; ${hs.pending} still pending.`];
    if(wins[0]) items.push(`Largest win: <b>${esc(wins[0].o.name)}</b> (${esc(wins[0].o.client||'—')}), ${fmtMoney(wins[0].value)}.`);
    return [{type:'list', items}]; }},
 {id:'kpis', t:'Key metrics', d:'Won, proposals sent, hit rate (volume and value) and what is pending.', kw:['kpi','key metrics','scorecard','snapshot','metrics','headline numbers','dashboard','at a glance'], build:ctx=>{
    const o = crOpps(ctx), hs = hitStats(o), a = crAchieved(ctx);
    return [{type:'kpis', items:[{label:'Commissioned', value:fmtMoney(a.total)},{label:'Proposals sent', value:String(hs.sent)},{label:'Hit rate · volume', value:hs.vol==null?'—':hs.vol+'%'},{label:'Hit rate · value', value:hs.val==null?'—':hs.val+'%'},{label:'Pending', value:String(hs.pending)},{label:'Pending value', value:fmtMoney(hs.pendingVal)}]}]; }},
 {id:'target', t:'Target vs. achieved', d:'A progress bar of what was commissioned against the target for the period.', kw:['target','achieved','achievement','progress to target','vs target','versus target','goal','budget','financial overview','financial','revenue','secured','actual'], build:ctx=>{
    const a = crAchieved(ctx), tg = crTarget(ctx); return [{type:'progress', label:`${ctx.label} — commissioned vs. target`, achieved:a.total, target:tg.total}]; }},
 {id:'deptactual', t:'Consulting vs. Pulse — target vs. actual', d:'Target and actual side by side for the total, Consulting and Pulse.', kw:['consulting vs pulse','target vs actual','actual vs target','department performance','by department','consulting and pulse','split across','total split','practice performance'], build:ctx=>{
    const a = crAchieved(ctx), tg = crTarget(ctx);
    return [{type:'bars', fmt:'money', labels:['Total','Consulting','Pulse'], series:[{name:'Target', color:CR_COL.l, values:[tg.total,tg.consulting,tg.pulse]},{name:'Actual', color:CR_COL.c, values:[a.total,a.consulting,a.pulse]}]}]; }},
 {id:'deptsplit', t:'Split by department', d:'Consulting vs. Pulse share of what was commissioned.', kw:['by department','department split','split by department','by practice','practice mix','business unit','consulting and pulse','department mix','department share','revenue split'], build:ctx=>{
    const a = crAchieved(ctx); return [{type:'pie', fmt:'money', slices:[{label:'Consulting', value:a.consulting, color:CR_COL.c},{label:'Pulse', value:a.pulse, color:CR_COL.l}]}]; }},
 {id:'yoy', t:'Year-over-year comparison', d:'This period against the same period last year.', kw:['year over year','year on year','yoy','vs last year','versus last year','last year','previous year','prior year','comparison','compared to','same period'], build:ctx=>{
    const cur = crAchieved(ctx).total, prevCtx = Object.assign({}, ctx, {year:ctx.year-1});
    const prev = ctx.kind==='year' && officialActuals(ctx.year-1) ? officialActuals(ctx.year-1).total : crWon(prevCtx, ctx.year-1).reduce((s,x)=>s+x.value,0);
    return [{type:'bars', fmt:'money', labels:[ctx.lastLabel, ctx.label], series:[{name:'Commissioned', color:CR_COL.c, values:[prev,cur]}]}]; }},
 {id:'trend', t:'Monthly trend', d:'Commissioned value month by month.', kw:['monthly','trend','by month','month by month','run rate','over time','timeline','month'], build:ctx=>{
    const labels=[], vals=[]; for(let m=ctx.m0;m<=ctx.m1;m++){ labels.push(MONTH_LABELS[m-1]); vals.push(0); }
    state.opportunities.filter(o=>o.stage==='Won').forEach(o=>oppMonthParts(o).forEach(p=>{ if(yearOf(p.ym)===ctx.year){ const m=parseInt(p.ym.slice(5,7),10); if(m>=ctx.m0&&m<=ctx.m1) vals[m-ctx.m0]+=p.amount; } }));
    return [{type:'bars', fmt:'money', labels, series:[{name:'Commissioned', color:CR_COL.c, values:vals}]}]; }},
 {id:'topclients', t:'Key clients', d:'Clients ranked by value commissioned (names — add logos yourself afterwards).', kw:['key client','top client','clients','client','customers','logos','accounts'], build:ctx=>{
    const map = {}; crWon(ctx).forEach(x=>{ const c=x.o.client||'Unknown'; map[c]=(map[c]||0)+x.value; });
    const rows = Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,10), tot = rows.reduce((s,r)=>s+r[1],0);
    return [{type:'table', cols:['#','Client','Value','Share'], rows:rows.map((r,i)=>[String(i+1), r[0], fmtMoney(r[1]), (tot?Math.round(r[1]/tot*100):0)+'%'])}]; }},
 {id:'topdeals', t:'Biggest wins', d:'The largest commissioned proposals in the period.', kw:['top deals','biggest','largest','major wins','key wins','wins','deals','projects won','commissioned projects','notable'], build:ctx=>{
    const rows = crWon(ctx).sort((a,b)=>b.value-a.value).slice(0,8);
    return [{type:'table', cols:['Proposal','Client','Department','Value'], rows:rows.map(x=>[x.o.name, x.o.client||'—', x.o.serviceLine||'—', fmtMoney(x.value)])}]; }},
 {id:'hitrate', t:'Hit rate by year', d:'Volume and value hit rate for every year on record.', kw:['hit rate','win rate','conversion','success rate','strike rate'], build:ctx=>{
    const hr = hitRateByYear(); return [{type:'bars', fmt:'pct', labels:hr.map(y=>String(y.year)), series:[{name:'Volume', color:CR_COL.c, values:hr.map(y=>y.vol)},{name:'Value', color:CR_COL.l, values:hr.map(y=>y.val)}]}]; }},
 {id:'stages', t:'Proposals by outcome', d:'How many proposals are submitted, commissioned or lost.', kw:['stage','funnel','pipeline stage','status','outcome','proposals by','submitted'], build:ctx=>{
    const hs = hitStats(crOpps(ctx)); return [{type:'bars', fmt:'count', labels:['Submitted','Commissioned','Lost'], series:[{name:'Proposals', color:CR_COL.c, values:[hs.pending, hs.won, hs.lost]}]}]; }},
 {id:'sector', t:'Commissioned value by sector', d:'Which sectors the commissioned value came from.', kw:['sector','industry','vertical','industries','sectors'], build:ctx=>{
    const map = {}; crWon(ctx).forEach(x=>{ const s=x.o.sector||'Other'; map[s]=(map[s]||0)+x.value; });
    const rows = Object.entries(map).sort((a,b)=>b[1]-a[1]).slice(0,8); return [{type:'bars', fmt:'money', labels:rows.map(r=>r[0]), series:[{name:'Commissioned', color:CR_COL.c, values:rows.map(r=>r[1])}]}]; }},
 {id:'country', t:'Proposals by country', d:'Where proposals were sent.', kw:['country','countries','geography','geographic','region','regional','market','markets'], build:ctx=>{
    const map = {}; crOpps(ctx).forEach(o=>{ const c=(o.country||'EGY'); map[c]=(map[c]||0)+1; });
    const palette=[CR_COL.c,CR_COL.l,CR_COL.g,CR_COL.p,CR_COL.n,'#E4E1FA']; const rows=Object.entries(map).sort((a,b)=>b[1]-a[1]);
    const top=rows.slice(0,5), rest=rows.slice(5).reduce((s,r)=>s+r[1],0); const slices=top.map((r,i)=>({label:r[0], value:r[1], color:palette[i]})); if(rest) slices.push({label:'Other', value:rest, color:palette[5]});
    return [{type:'pie', fmt:'count', slices}]; }},
 {id:'forecast', t:'Pipeline forecast', d:'Open proposals by expected-close quarter, total and weighted.', kw:['forecast','outlook','weighted','pipeline forecast','forecast by quarter','expected revenue','projection','projected'], build:ctx=>{
    const f = buildForecast(); return [{type:'bars', fmt:'money', labels:f.quarters, series:[{name:'Total', color:CR_COL.l, values:f.quarters.map(q=>f.map[q].value)},{name:'Weighted', color:CR_COL.c, values:f.quarters.map(q=>f.map[q].weighted)}]}]; }},
 {id:'pending', t:'Largest pending proposals', d:'The biggest proposals still waiting for an answer.', kw:['pending','open proposals','pipeline','outstanding','awaiting','opportunities','live proposals','active proposals'], build:ctx=>{
    const rows = state.opportunities.filter(o=>oppYear(o)===ctx.year && OPEN_STAGES.includes(o.stage)).sort((a,b)=>(b.value||0)-(a.value||0)).slice(0,8);
    return [{type:'table', cols:['Proposal','Client','Owner','Value'], rows:rows.map(o=>[o.name, o.client||'—', o.owner||'—', fmtOppValue(o)])}]; }},
 {id:'team', t:'Team workload', d:'Active proposals per team member.', kw:['team','workload','capacity','resource','resourcing','calibers','talent','utilization','utilisation','people'], build:ctx=>{
    const rows = state.team.map(t=>({n:t.name, v:teamLoad(t.name)})).sort((a,b)=>b.v-a.v).slice(0,8);
    return [{type:'bars', fmt:'count', labels:rows.map(r=>r.n.split(' ')[0]), series:[{name:'Active proposals', color:CR_COL.c, values:rows.map(r=>r.v)}]}]; }},
 {id:'season', t:'Seasonality by quarter', d:'Average commissioned value in each quarter, across all years.', kw:['seasonality','seasonal','quarterly pattern','cyclical','seasons'], build:ctx=>{
    const q = seasonalityData('quarter'); return [{type:'bars', fmt:'money', labels:q.map(x=>x.label), series:[{name:'Avg. commissioned', color:CR_COL.c, values:q.map(x=>x.avgWon)}]}]; }},
 {id:'plan', t:'Next-year plan by quarter', d:'The planner’s suggested target, by quarter and department.', kw:['plan','operating plan','next year','phasing','pacing','roadmap','annual plan','aop'], build:ctx=>{
    const p = planTargets(); return [{type:'bars', fmt:'money', labels:['Q1','Q2','Q3','Q4'], series:[{name:'Consulting', color:CR_COL.c, values:p.cq},{name:'Pulse', color:CR_COL.l, values:p.pq}]},{type:'list', items:[`${p.planYear} target <b>${fmtMoney(p.total)}</b> (${esc(p.base.label)} ${p.growthPct>=0?'+':''}${p.growthPct}%) — Consulting ${fmtMoney(p.cT)}, Pulse ${fmtMoney(p.pT)}.`]}]; }},
 {id:'initiatives', t:'BD initiatives', d:'Campaigns and their owners, supporting members and status.', kw:['initiative','initiatives','campaign','outreach','bd activities','activities','actions','next steps','action plan'], build:ctx=>{
    const rows = (state.initiatives||[]).slice(0,10); return [{type:'table', cols:['Initiative','Owner','Supporting','Status','Due'], rows:rows.map(i=>[i.name, i.owner||'—', i.supporting||'—', i.status||'—', i.dueDate?fmtDate(i.dueDate):'—'])}]; }},
 {id:'risks', t:'Risks & alerts', d:'What needs attention: proposals without an owner, overdue preparation.', kw:['risk','risks','alert','alerts','issue','issues','watch','concern','concerns','challenge','challenges','attention'], build:ctx=>[{type:'list', items:generateSnapshotData(ctx.year).data.risks.map(r=>esc(r))}]},
];
function crLib(id){ return CR_LIB.find(c=>c.id===id); }
const CR_DEFAULT_ONEPAGER = ['kpis','target','trend','deptsplit','stages','risks'];
const CR_DEFAULTS_BY_TYPE = {'QBR':['target','yoy','deptactual','topclients'], 'Half-Year Review':['target','yoy','deptactual','topclients'], 'Full Year Analysis':['target','yoy','deptactual','trend','topclients'], 'Annual Operating Plan':['plan','initiatives','forecast']};
function crBuildAll(ctx, comps){ return comps.filter(c=>c.on).map(c=>{ const lib = crLib(c.id); return {id:c.id, title:c.title||lib.t, specs:lib?lib.build(ctx):[]}; }); }

/* ---------- rendering a spec: HTML (preview + PDF) and PowerPoint ---------- */
const CR_CSS = `.cr{font-family:'Segoe UI',Arial,sans-serif;color:#1a1a2e;-webkit-print-color-adjust:exact;print-color-adjust:exact;}
.cr h1{font-size:24px;margin:0 0 4px 0;font-weight:700;} .cr .cr-sub{color:#666;font-size:12.5px;margin-bottom:6px;} .cr .cr-ref{color:#8a8aa0;font-size:11px;font-style:italic;margin-bottom:16px;}
.cr .cr-grid{display:grid;gap:16px;} .cr .cr-grid.one{grid-template-columns:1fr 1fr;} .cr .cr-grid.multi{grid-template-columns:1fr;}
.cr .cr-card{break-inside:avoid;page-break-inside:avoid;border:1px solid #ececf3;border-radius:10px;padding:14px 16px;} .cr .cr-card.full{grid-column:1/-1;}
.cr h2{font-size:12.5px;color:#27266f;border-bottom:2px solid #6C68D6;padding-bottom:5px;margin:0 0 12px 0;text-transform:uppercase;letter-spacing:0.05em;}
.cr .kp{display:flex;gap:9px;flex-wrap:wrap;} .cr .kp>div{flex:1;min-width:105px;border:1px solid #ececf3;border-radius:8px;padding:9px 10px;} .cr .kp b{display:block;font-size:17px;color:#27266f;} .cr .kp span{font-size:9.5px;color:#888;text-transform:uppercase;letter-spacing:0.04em;}
.cr .pg-top{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:7px;} .cr .pg-top b{font-size:20px;color:#27266f;} .cr .pg-top span{font-size:12px;color:#888;} .cr .pg-top em{font-style:normal;font-weight:700;color:#6C68D6;font-size:16px;}
.cr .pg-track{height:13px;border-radius:7px;background:#EFEDF9;overflow:hidden;} .cr .pg-fill{height:100%;background:linear-gradient(90deg,#8B87E0,#6C68D6);}
.cr .bars{display:flex;gap:7px;align-items:stretch;height:165px;} .cr .bcol{flex:1;display:flex;flex-direction:column;height:100%;min-width:0;} .cr .bgroup{flex:1;display:flex;gap:3px;align-items:stretch;justify-content:center;}
.cr .bsub{flex:1;max-width:46px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;} .cr .bar{width:100%;min-height:2px;border-radius:3px 3px 0 0;} .cr .bv{font-size:9.5px;font-weight:700;margin-bottom:3px;white-space:nowrap;color:#333;}
.cr .bl{font-size:10px;color:#666;margin-top:5px;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;} .cr .lg{display:flex;gap:14px;justify-content:center;font-size:10.5px;color:#555;margin-top:8px;} .cr .lg i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px;}
.cr .pie-wrap{display:flex;align-items:center;gap:22px;} .cr .pie{width:128px;height:128px;border-radius:50%;box-shadow:0 0 0 1px #eee inset;flex-shrink:0;} .cr .pie-lg{font-size:12px;color:#333;line-height:1.9;} .cr .pie-lg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px;}
.cr table{width:100%;border-collapse:collapse;font-size:12px;} .cr th{text-align:left;font-size:10px;color:#888;text-transform:uppercase;letter-spacing:0.04em;border-bottom:1px solid #ddd;padding:5px 7px;} .cr td{padding:6px 7px;border-bottom:1px solid #f0f0f5;}
.cr ul{margin:0;padding-left:18px;font-size:12.5px;line-height:1.85;color:#333;} .cr .cr-empty{font-size:12px;color:#999;font-style:italic;}`;
function crFmt(fmt, v){ if(v==null||isNaN(v)) return '—'; return fmt==='money'?fmtMoney(v):fmt==='pct'?Math.round(v)+'%':String(Math.round(v*10)/10); }
function crSpecHTML(sp){
  if(sp.type==='kpis') return `<div class="kp">${sp.items.map(i=>`<div><b>${esc(i.value)}</b><span>${esc(i.label)}</span></div>`).join('')}</div>`;
  if(sp.type==='progress'){ const pct = sp.target ? Math.min(100,Math.round(sp.achieved/sp.target*100)) : 0;
    return `<div class="pg-top"><div><b>${fmtMoney(sp.achieved)}</b> <span>${sp.target?`achieved of ${fmtMoney(sp.target)}`:'achieved — no target set'}</span></div>${sp.target?`<em>${Math.round(sp.achieved/sp.target*100)}%</em>`:''}</div><div class="pg-track"><div class="pg-fill" style="width:${pct}%"></div></div><div style="font-size:10.5px;color:#999;margin-top:5px;">${esc(sp.label||'')}</div>`; }
  if(sp.type==='bars'){
    const all = sp.series.flatMap(s=>s.values.map(v=>v||0)), max = Math.max(1,...all);
    if(!sp.labels.length) return `<div class="cr-empty">No data for this period.</div>`;
    return `<div class="bars">${sp.labels.map((l,i)=>`<div class="bcol"><div class="bgroup">${sp.series.map(s=>{ const v=s.values[i]; return `<div class="bsub"><div class="bv">${v==null?'':crFmt(sp.fmt,v)}</div><div class="bar" style="height:${v?Math.max(2,Math.round(v/max*100)):0}%;background:${s.color};"></div></div>`; }).join('')}</div><div class="bl">${esc(l)}</div></div>`).join('')}</div>${sp.series.length>1?`<div class="lg">${sp.series.map(s=>`<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`:''}`; }
  if(sp.type==='pie'){
    const sl = sp.slices.filter(s=>s.value>0), tot = sl.reduce((a,s)=>a+s.value,0);
    if(!tot) return `<div class="cr-empty">No data for this period.</div>`;
    let acc = 0; const stops = sl.map(s=>{ const a0=acc; acc += s.value/tot*100; return `${s.color} ${a0}% ${acc}%`; }).join(',');
    return `<div class="pie-wrap"><div class="pie" style="background:conic-gradient(${stops});"></div><div class="pie-lg">${sl.map(s=>`<div><i style="background:${s.color}"></i>${esc(s.label)} — ${crFmt(sp.fmt,s.value)} (${Math.round(s.value/tot*100)}%)</div>`).join('')}</div></div>`; }
  if(sp.type==='table'){
    if(!sp.rows.length) return `<div class="cr-empty">Nothing to show for this period.</div>`;
    return `<table><thead><tr>${sp.cols.map(c=>`<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${sp.rows.map(r=>`<tr>${r.map(c=>`<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
  if(sp.type==='list') return sp.items.length ? `<ul>${sp.items.map(i=>`<li>${i}</li>`).join('')}</ul>` : `<div class="cr-empty">Nothing to report.</div>`;
  return '';
}
const CR_FULL = ['kpis','progress','table','list','headlines'];
function crDocBody(report){
  const d = report.data, one = report.layout==='onepager';
  const list = d.comps.filter(c=>c.on!==false).map(c=>({c, full: !one || c.specs.some(s=>s.type==='table'||s.type==='kpis'||s.type==='list'||s.type==='progress') || ['kpis','headlines','target'].includes(c.id)}));
  if(one){ for(let i=0;i<list.length;i++){ if(list[i].full) continue; if(list[i+1] && !list[i+1].full){ i++; } else { list[i].full = true; } } }   // no half-width card left standing alone
  const cards = list.map(({c,full})=>`<div class="cr-card ${full?'full':''}"><h2>${esc(c.title)}</h2>${c.specs.map(crSpecHTML).join('<div style="height:10px"></div>')}</div>`).join('');
  return `<div class="cr"><h1>${esc(report.title)}</h1><div class="cr-sub">The Board Consulting · ${esc(d.ctx.label)} · generated ${fmtDate(report.createdDate)}</div>${report.reference?`<div class="cr-ref">Built to follow the structure of “${esc(report.reference.name)}”</div>`:'<div style="height:12px"></div>'}<div class="cr-grid ${one?'one':'multi'}">${cards}</div></div>`;
}
function buildCustomHTML(report){
  const one = report.layout==='onepager';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(report.title)}</title><style>*{box-sizing:border-box;-webkit-print-color-adjust:exact !important;print-color-adjust:exact !important;} body{margin:0;padding:${one?'22px 26px':'36px 44px'};background:#fff;} ${one?'@page{size:A4;margin:10mm;} .cr h1{font-size:21px;} .cr .cr-card{padding:10px 12px;} .cr .bars{height:130px;}':''} ${CR_CSS}</style></head><body>${crDocBody(report)}</body></html>`;
}
async function crExportPPTX(report, pptx, HEAD, ACCENT){
  const d = report.data; const colorOf = c => String(c).replace('#','');
  d.comps.filter(c=>c.on!==false).forEach(c=>{
    let slide = pptx.addSlide();
    slide.addText(c.title, {x:0.5, y:0.3, w:9, h:0.6, fontSize:22, bold:true, color:HEAD});
    let y = 1.1; const specs = c.specs, hEach = specs.length>1 ? 2.1 : 4.1;
    specs.forEach(sp=>{
      if(sp.type==='kpis'){
        const n = sp.items.length, w = (9-(n-1)*0.1)/n;
        sp.items.forEach((it,i)=>{ const x = 0.5+i*(w+0.1);
          slide.addShape(pptx.ShapeType.roundRect, {x, y, w, h:1.2, rectRadius:0.06, fill:{color:'F5F4FB'}, line:{color:'D8D5F0', width:1}});
          slide.addText([{text:it.value, options:{fontSize:15, bold:true, color:HEAD, breakLine:true}},{text:it.label, options:{fontSize:8, color:ACCENT}}], {x:x+0.04, y:y+0.08, w:w-0.08, h:1.04, align:'center', valign:'middle'}); });
        y += 1.4;
      } else if(sp.type==='progress'){
        slide.addChart(pptx.ChartType.bar, [{name:'EGP', labels:['Target','Achieved'], values:[sp.target||0, sp.achieved||0]}], {x:1.5, y, w:7, h:hEach, barDir:'col', chartColors:[ACCENT], showValue:true, dataLabelFormatCode:'#,##0'});
        y += hEach;
      } else if(sp.type==='bars'){
        if(!sp.labels.length){ slide.addText('No data for this period.', {x:0.5,y,w:9,h:0.5,fontSize:13,italic:true,color:'888888'}); y+=0.6; return; }
        slide.addChart(pptx.ChartType.bar, sp.series.map(s=>({name:s.name, labels:sp.labels, values:s.values.map(v=>v||0)})), {x:0.7, y, w:8.6, h:hEach, barDir:'col', barGrouping:'clustered', chartColors:sp.series.map(s=>colorOf(s.color)), showValue:true, showLegend:sp.series.length>1, legendPos:'b', dataLabelFormatCode:sp.fmt==='money'?'#,##0':'0'});
        y += hEach;
      } else if(sp.type==='pie'){
        const sl = sp.slices.filter(s=>s.value>0);
        if(!sl.length){ slide.addText('No data for this period.', {x:0.5,y,w:9,h:0.5,fontSize:13,italic:true,color:'888888'}); y+=0.6; return; }
        slide.addChart(pptx.ChartType.pie, [{name:'Value', labels:sl.map(s=>s.label), values:sl.map(s=>s.value)}], {x:2.5, y, w:5, h:hEach, chartColors:sl.map(s=>colorOf(s.color)), showValue:true, showPercent:true, showLegend:true, legendPos:'b', dataLabelFormatCode:'#,##0'});
        y += hEach;
      } else if(sp.type==='table'){
        if(!sp.rows.length){ slide.addText('Nothing to show for this period.', {x:0.5,y,w:9,h:0.5,fontSize:13,italic:true,color:'888888'}); y+=0.6; return; }
        const head = sp.cols.map(cl=>({text:cl, options:{bold:true, fill:{color:'EFEDF9'}}}));
        slide.addTable([head].concat(sp.rows.map(r=>r.map(String))), {x:0.5, y, w:9, fontSize:11, border:{type:'solid', color:'DDDDDD', pt:0.5}, autoPage:true});
        y += 0.4+0.3*sp.rows.length;
      } else if(sp.type==='list'){
        slide.addText(sp.items.map(i=>({text:String(i).replace(/<[^>]*>/g,''), options:{bullet:true, breakLine:true, fontSize:14, color:'333333'}})), {x:0.5, y, w:9, h:Math.max(0.8,0.45*sp.items.length)});
        y += Math.max(0.9,0.45*sp.items.length);
      }
    });
  });
}
function reportTypeLabel(r){ return r.baseType ? `${r.baseType} · from reference` : r.type; }
function reportPeriodLabel(r){ return r.periodLabel ? r.periodLabel : (r.type==='QBR'?`Q${r.sub} ${r.year}`: r.type==='Half-Year Review'?`H${r.sub} ${r.year}`: r.year); }

/* ---------- reading a reference file (in the browser — nothing is uploaded) ---------- */
function crLoadScript(url){ return new Promise((res,rej)=>{ const t = setTimeout(()=>rej(new Error('timeout')), 15000); const s=document.createElement('script'); s.src=url; s.onload=()=>{ clearTimeout(t); res(); }; s.onerror=()=>{ clearTimeout(t); rej(new Error('load')); }; document.head.appendChild(s); }); }
async function crEnsureJSZip(){
  if(window.JSZip) return;
  try{ await crLoadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'); }catch(e){}
  if(!window.JSZip) throw new Error('The file reader could not be loaded — check your internet connection and try again.');
}
const crTxt = (el, tag) => Array.from(el.getElementsByTagName(tag)).map(t=>t.textContent).join('');
async function crFromPptx(buf){
  await crEnsureJSZip(); const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>parseInt(a.match(/(\d+)\.xml/)[1])-parseInt(b.match(/(\d+)\.xml/)[1]));
  const out = [];
  for(let i=0;i<names.length;i++){
    const doc = new DOMParser().parseFromString(await zip.files[names[i]].async('string'), 'application/xml');
    let title = '';
    Array.from(doc.getElementsByTagName('p:sp')).forEach(sp=>{
      const ph = sp.getElementsByTagName('p:ph')[0];
      if(!title && ph && /title/i.test(ph.getAttribute('type')||'')) title = Array.from(sp.getElementsByTagName('a:p')).map(p=>crTxt(p,'a:t')).filter(Boolean).join(' ');
    });
    const paras = Array.from(doc.getElementsByTagName('a:p')).map(p=>crTxt(p,'a:t').trim()).filter(Boolean);
    if(!title) title = paras[0] || '';
    out.push({where:`Slide ${i+1}`, title, text:paras.join(' · ')});
  }
  return out;
}
async function crFromDocx(buf){
  await crEnsureJSZip(); const zip = await JSZip.loadAsync(buf);
  const f = zip.files['word/document.xml']; if(!f) throw new Error('That Word file has no readable text.');
  const doc = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
  const paras = Array.from(doc.getElementsByTagName('w:p')).map(p=>{ const st = p.getElementsByTagName('w:pStyle')[0]; return {style: st ? (st.getAttribute('w:val')||'') : '', text: crTxt(p,'w:t').trim()}; }).filter(p=>p.text);
  const out = []; let cur = null, n = 0;
  paras.forEach(p=>{
    const isHead = /heading|title/i.test(p.style) || (p.text.length<70 && !/[.!?]$/.test(p.text) && p.text.split(' ').length<=9 && /^[A-Z0-9]/.test(p.text));
    if(isHead){ cur = {where:`Heading ${++n}`, title:p.text, text:''}; out.push(cur); } else if(cur){ cur.text += (cur.text?' · ':'') + p.text; }
  });
  return out.length ? out : paras.slice(0,40).map((p,i)=>({where:`Paragraph ${i+1}`, title:p.text.slice(0,80), text:p.text}));
}
function crFromSheet(buf, ext){
  if(typeof XLSX==='undefined') throw new Error('The spreadsheet reader did not load — check your internet connection.');
  const wb = ext==='csv' ? XLSX.read(new TextDecoder().decode(buf), {type:'string'}) : XLSX.read(buf, {type:'array'});
  return wb.SheetNames.map((n,i)=>{ const rows = XLSX.utils.sheet_to_json(wb.Sheets[n], {header:1, defval:''}).slice(0,6); return {where:`Sheet ${i+1}`, title:n, text:rows.map(r=>r.filter(x=>String(x).trim()).join(' | ')).join(' · ')}; });
}
async function crFromPdf(buf){
  if(!window.pdfjsLib){ try{ await crLoadScript('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'); }catch(e){} }
  const lib = window.pdfjsLib; if(!lib) throw new Error('The PDF reader could not be loaded — check your internet connection, or attach a PowerPoint / Word / Excel / text version instead.');
  try{ lib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'; }catch(e){}
  const doc = await lib.getDocument({data:new Uint8Array(buf)}).promise, out = [];
  for(let p=1;p<=Math.min(doc.numPages,40);p++){
    const tc = await (await doc.getPage(p)).getTextContent();
    const lines = {}; tc.items.forEach(it=>{ if(!String(it.str).trim()) return; const y = Math.round(it.transform[5]/3); (lines[y]=lines[y]||{size:0, parts:[]}); lines[y].parts.push(it.str); lines[y].size = Math.max(lines[y].size, Math.abs(it.transform[0])||it.height||0); });
    const rows = Object.keys(lines).map(Number).sort((a,b)=>b-a).map(y=>({size:lines[y].size, text:lines[y].parts.join(' ').trim()})).filter(r=>r.text);
    if(!rows.length) continue;
    const big = rows.slice().sort((a,b)=>b.size-a.size)[0];
    out.push({where:`Page ${p}`, title:big.text, text:rows.map(r=>r.text).join(' · ')});
  }
  return out;
}
function crFromText(text, ext){
  const lines = text.replace(/<[^>]+>/g,' ').split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const out = []; let cur = null, n = 0;
  lines.forEach(l=>{
    const md = l.match(/^#{1,4}\s+(.*)$/);
    const isHead = md || (l.length<70 && (/:$/.test(l) || (l===l.toUpperCase() && /[A-Z]/.test(l)) || (!/[.!?]$/.test(l) && l.split(' ').length<=8)));
    if(isHead){ cur = {where:`Section ${++n}`, title:(md?md[1]:l).replace(/:$/,''), text:''}; out.push(cur); } else if(cur){ cur.text += (cur.text?' · ':'') + l; }
  });
  return out.length ? out : lines.slice(0,40).map((l,i)=>({where:`Line ${i+1}`, title:l.slice(0,80), text:l}));
}
async function crReadReference(file){
  try{ return await crReadReferenceRaw(file); }
  catch(e){ const m = String(e && e.message || e); if(/central directory|zip|corrupt|encrypted|password|invalid/i.test(m)) throw new Error('That file couldn’t be opened — it may be damaged or password-protected. Try saving it again, or attach a different version.'); throw e; }
}
async function crReadReferenceRaw(file){
  const ext = (file.name.split('.').pop()||'').toLowerCase(); const buf = await file.arrayBuffer(); let sections;
  if(ext==='pptx') sections = await crFromPptx(buf);
  else if(ext==='docx') sections = await crFromDocx(buf);
  else if(['xlsx','xls','csv'].includes(ext)) sections = crFromSheet(buf, ext);
  else if(ext==='pdf') sections = await crFromPdf(buf);
  else if(['txt','md','markdown','html','htm'].includes(ext)) sections = crFromText(new TextDecoder().decode(buf), ext);
  else if(['png','jpg','jpeg','gif','webp'].includes(ext)) throw new Error('Pictures can’t be read offline. Attach a PowerPoint, Word, Excel, PDF or text version — or just tick the components you want below.');
  else throw new Error(`.${ext} files aren’t supported. Use PowerPoint (.pptx), Word (.docx), Excel (.xlsx), PDF, or a text file.`);
  sections = sections.filter(s=>(s.title||'').trim() || (s.text||'').trim());
  if(!sections.length) throw new Error('I couldn’t find any readable text in that file.');
  return {name:file.name, ext, sections};
}
function crMatchSections(sections, ext){
  const hasCover = ['pptx','pdf','docx'].includes(ext) && sections.length>=3;       // the first slide / page / heading is normally the cover
  const rows = sections.map((sec,idx)=>{
    if(hasCover && idx===0) return {where:sec.where, title:sec.title, comp:null, cover:true};
    const title = (sec.title||'').toLowerCase(), body = (sec.text||'').toLowerCase().slice(0,700);
    let best = null, bs = 0;
    CR_LIB.forEach(c=>{ let sc = 0; c.kw.forEach(k=>{ const w = k.includes(' ') ? 3 : (k.length>=6 ? 2 : 1.2); const at = title.indexOf(k); if(at>=0) sc += 3*w + (at===0?2:0); else if(body.includes(k)) sc += 0.6*w; }); if(sc>bs){ bs = sc; best = c; } });
    return {where:sec.where, title:sec.title, comp: bs>=3 ? best.id : null};
  });
  const order = []; rows.forEach(r=>{ if(r.comp && !order.includes(r.comp)) order.push(r.comp); });
  return {rows, order};
}
function crInferKind(sections){            // from the titles only; null = no clear signal, keep the report type's own period
  for(const s of sections){ const t = s.title||'';
    if(/annual|full[- ]year|\bFY\b|year[- ]end/i.test(t)) return 'year';
    if(/\bH[12]\b|half[- ]year|semi[- ]annual/i.test(t)) return 'half';
    if(/\bQ[1-4]\b|quarter/i.test(t)) return 'quarter'; }
  return null;
}
function crInferTitle(ref, cb){
  const ctx = crCtx(cb.year, cb.kind, cb.sub); let t = ((ref.sections[0]||{}).title||'').replace(/\s+/g,' ').trim();
  if(!t || t.length>70 || /^(agenda|contents|index|table of contents)$/i.test(t)) return `${ctx.label} ${cb.type||'Report'}`;
  t = t.replace(/20\d\d/g, String(cb.year));
  if(cb.kind==='quarter') t = t.replace(/\bQ[1-4]\b/gi, 'Q'+cb.sub);
  if(cb.kind==='half') t = t.replace(/\bH[12]\b/gi, 'H'+cb.sub);
  if(!/20\d\d/.test(t)) t += ` — ${ctx.label}`;
  return t;
}

/* ---------- builder dialog ---------- */
function isCustomReport(r){ return r && (r.type==='Custom 1-Pager' || r.type==='Reference Report'); }
function crCompList(onIds, titles){
  const rest = CR_LIB.filter(c=>!onIds.includes(c.id)).map(c=>c.id);
  return onIds.concat(rest).map(id=>({id, on:onIds.includes(id), title:(titles&&titles[id])||crLib(id).t, from:''}));
}
// the most recent quarter / half that has actually finished (a report on a quarter that has barely started isn't useful)
function crLatestQuarter(year){ const now = new Date(), ty = now.getFullYear(); if(year<ty) return 4; if(year>ty) return 1; return Math.max(1, Math.floor(now.getMonth()/3)); }
function crLatestHalf(year){ const now = new Date(), ty = now.getFullYear(); if(year<ty) return 2; if(year>ty) return 1; return now.getMonth()>=11 ? 2 : 1; }
function openCustomBuilder(mode, arg){
  const year = CURRENT_YEAR();
  const cb = state.cb = {mode, flavor: mode==='edit' ? null : (mode==='onepager'?'onepager':'reference'), type:null, reportId:null, year, kind:'year', sub:1, layout:'report', title:'', ref:null, refErr:'', reading:false, comps:[]};
  if(mode==='onepager'){ cb.layout='onepager'; cb.title = `${year} Snapshot`; cb.comps = crCompList(CR_DEFAULT_ONEPAGER); }
  else if(mode==='reference'){
    cb.type = arg || 'QBR';
    cb.kind = cb.type==='QBR' ? 'quarter' : cb.type==='Half-Year Review' ? 'half' : 'year';
    cb.sub = cb.kind==='quarter' ? crLatestQuarter(year) : cb.kind==='half' ? crLatestHalf(year) : 1;
    cb.title = `${crCtx(year,cb.kind,cb.sub).label} ${cb.type}`;
    cb.comps = crCompList(CR_DEFAULTS_BY_TYPE[cb.type]||['target','yoy','deptactual','topclients']);
  } else {
    const r = state.reports.find(x=>x.id===arg); if(!r) return;
    cb.reportId = r.id; cb.flavor = r.type==='Custom 1-Pager' ? 'onepager' : 'reference'; cb.type = r.baseType||null;
    cb.year = r.year; cb.kind = r.data.ctx.kind; cb.sub = r.data.ctx.sub||1; cb.layout = r.layout; cb.title = r.title; cb.ref = r.reference ? {name:r.reference.name, sections:[], kept:true} : null;
    cb.comps = r.build.comps.map(c=>({id:c.id, on:c.on, title:c.title, from:''}));
  }
  renderCustomBuilder();
}
function cbSet(k, v){ const cb = state.cb; if(!cb) return; if(k==='year'||k==='sub') v = Number(v); cb[k] = v;
  if(k==='kind' && v==='half' && cb.sub>2) cb.sub = 1; if(k==='kind' && v==='quarter' && !cb.sub) cb.sub = 1;
  if((k==='year'||k==='kind'||k==='sub') && cb.autoTitle!==false && cb.flavor==='reference' && !cb.titleEdited){ cb.title = cb.ref && cb.ref.sections && cb.ref.sections.length ? crInferTitle(cb.ref, cb) : `${crCtx(cb.year,cb.kind,cb.sub).label} ${cb.type||'Report'}`; }
  if(k==='year' && cb.flavor==='onepager' && !cb.titleEdited) cb.title = `${cb.year} Snapshot`;
  renderCustomBuilder(); }
function cbTitle(v){ state.cb.title = v; state.cb.titleEdited = true; }
function cbToggle(i){ state.cb.comps[i].on = !state.cb.comps[i].on; renderCustomBuilder(); }
function cbMove(i, dir){ const a = state.cb.comps, j = i+dir; if(j<0||j>=a.length) return; [a[i],a[j]] = [a[j],a[i]]; renderCustomBuilder(); }
function cbRename(i, v){ state.cb.comps[i].title = v; }
function cbAll(on){ state.cb.comps.forEach(c=>c.on = on); renderCustomBuilder(); }
function renderCustomBuilder(){
  const cb = state.cb; if(!cb) return;
  const editing = cb.mode==='edit', ref = cb.flavor==='reference';
  const years = [...new Set(availableYears().concat([cb.year]))].sort((a,b)=>b-a);
  const ctx = crCtx(cb.year, cb.kind, cb.sub);
  const matchByComp = {}; if(cb.ref && cb.ref.rows) cb.ref.rows.forEach(r=>{ if(r.comp && !matchByComp[r.comp]) matchByComp[r.comp] = `${r.where}: “${(r.title||'').slice(0,34)}”`; });
  const refBlock = ref ? `
    <div class="field"><label>Attach a reference — a past or example report you want this one to resemble</label>
      <input type="file" id="cb-file" accept=".pptx,.docx,.xlsx,.xls,.csv,.pdf,.txt,.md,.markdown,.html,.htm" onchange="cbReadFile(this)">
      <div style="font-size:11px;color:var(--text-3);margin-top:6px;line-height:1.5;">PowerPoint, Word, Excel, PDF or text. It is read inside your browser and nothing is uploaded. I look at the section and slide titles, match them to the report components below, and build the report from your live numbers.</div>
    </div>
    ${cb.reading?`<div class="section-note">Reading the file…</div>`:''}
    ${cb.refErr?`<div class="section-note" style="border-color:var(--brick);color:var(--amber);">${esc(cb.refErr)}</div>`:''}
    ${cb.ref && cb.ref.rows ? `<div class="section-note" style="margin-bottom:12px;"><b style="color:var(--text-1);">Read “${esc(cb.ref.name)}”</b> — ${cb.ref.sections.length} section${cb.ref.sections.length===1?'':'s'} found, ${cb.ref.order.length} matched to report components (ticked below, in the same order).
      <div style="max-height:130px;overflow:auto;margin-top:8px;font-size:11.5px;line-height:1.7;">${cb.ref.rows.map(r=>`<div>${esc(r.where)} · “${esc((r.title||'').slice(0,50))}” → ${r.comp?`<b style="color:var(--teal);">${esc(crLib(r.comp).t)}</b>`:r.cover?`<span style="color:var(--text-3);">cover — used for the report title</span>`:`<span style="color:var(--text-3);">no matching component — skipped</span>`}</div>`).join('')}</div></div>` : ''}
    ${cb.ref && cb.ref.kept ? `<div class="section-note">Originally built from “${esc(cb.ref.name)}”.</div>` : ''}` : '';
  const periodBlock = ref ? `
      <div class="field"><label>Period</label><select class="input" onchange="cbSet('kind',this.value)"><option value="quarter" ${cb.kind==='quarter'?'selected':''}>Quarter</option><option value="half" ${cb.kind==='half'?'selected':''}>Half-year</option><option value="year" ${cb.kind==='year'?'selected':''}>Full year</option></select></div>
      ${cb.kind!=='year'?`<div class="field"><label>${cb.kind==='quarter'?'Quarter':'Half'}</label><select class="input" onchange="cbSet('sub',this.value)">${(cb.kind==='quarter'?[1,2,3,4]:[1,2]).map(n=>`<option value="${n}" ${cb.sub===n?'selected':''}>${cb.kind==='quarter'?'Q':'H'}${n}</option>`).join('')}</select></div>`:''}` : '';
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:740px;">
      <div class="modal-head"><div class="modal-title">${editing?'Edit components':ref?`Generate from a reference — ${esc(cb.type||'Report')}`:'Custom 1-Pager'}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div style="font-size:13px;color:var(--text-2);line-height:1.6;margin-bottom:14px;">${ref?'Attach an example and I’ll build a similar report from your live data — or skip the file and just tick what you want.':'Choose exactly which components go on the page, in what order. Fits best with up to 6 components.'}</div>
        ${refBlock}
        <div class="field-row">
          <div class="field" style="flex:2;"><label>Report title</label><input type="text" value="${esc(cb.title)}" oninput="cbTitle(this.value)"></div>
          <div class="field"><label>Year</label><select class="input" onchange="cbSet('year',this.value)">${years.map(y=>`<option ${y===cb.year?'selected':''}>${y}</option>`).join('')}</select></div>
          ${periodBlock}
          ${ref?`<div class="field"><label>Layout</label><select class="input" onchange="cbSet('layout',this.value)"><option value="report" ${cb.layout==='report'?'selected':''}>Multi-page</option><option value="onepager" ${cb.layout==='onepager'?'selected':''}>One page</option></select></div>`:''}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin:4px 0 8px;">
          <div class="panel-title-sm" style="text-transform:none;">Components · ${cb.comps.filter(c=>c.on).length} selected · ${esc(ctx.label)}</div>
          <div style="font-size:12px;"><a style="color:var(--brass-bright);cursor:pointer;" onclick="cbAll(true)">All</a> · <a style="color:var(--brass-bright);cursor:pointer;" onclick="cbAll(false)">None</a></div>
        </div>
        <div style="max-height:290px;overflow:auto;border:1px solid var(--line);border-radius:10px;">
          ${cb.comps.map((c,i)=>{ const lib = crLib(c.id); return `<div style="display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid var(--line);${c.on?'background:rgba(108,104,214,0.10);':''}">
            <input type="checkbox" ${c.on?'checked':''} onchange="cbToggle(${i})" style="width:15px;height:15px;accent-color:var(--brass);flex-shrink:0;">
            <div style="flex:1;min-width:0;"><input type="text" value="${esc(c.title)}" oninput="cbRename(${i},this.value)" style="width:100%;background:transparent;border:none;border-bottom:1px dashed transparent;color:var(--text-1);font-size:13px;font-weight:600;outline:none;padding:0;" onfocus="this.style.borderBottomColor='var(--line-bright)'" onblur="this.style.borderBottomColor='transparent'">
              <div style="font-size:11px;color:var(--text-3);line-height:1.4;">${esc(lib.d)}${matchByComp[c.id]?` <span style="color:var(--teal);">← ${esc(matchByComp[c.id])}</span>`:''}</div></div>
            <div class="cp-hbtn" onclick="cbMove(${i},-1)" title="Move up">↑</div><div class="cp-hbtn" onclick="cbMove(${i},1)" title="Move down">↓</div>
          </div>`; }).join('')}
        </div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="cbGenerate()">${editing?'Save & refresh':'Generate →'}</button>
      </div>
    </div>
  </div>`;
}
async function cbReadFile(input){
  const f = input.files && input.files[0]; if(!f) return; const cb = state.cb;
  cb.reading = true; cb.refErr = ''; renderCustomBuilder();
  try{
    const ref = await crReadReference(f); const m = crMatchSections(ref.sections, ref.ext);
    ref.rows = m.rows; ref.order = m.order; cb.ref = ref; cb.reading = false;
    if(m.order.length){ cb.comps = crCompList(m.order); }
    cb.kind = crInferKind(ref.sections) || cb.kind;
    if(cb.kind==='quarter') cb.sub = crLatestQuarter(cb.year); else if(cb.kind==='half') cb.sub = crLatestHalf(cb.year); else cb.sub = 1;
    cb.titleEdited = false; cb.title = crInferTitle(ref, cb);
    renderCustomBuilder();
  }catch(e){ cb.reading = false; cb.ref = null; cb.refErr = e.message || 'I couldn’t read that file.'; renderCustomBuilder(); }
}
function cbGenerate(){
  const cb = state.cb; if(!cb) return;
  if(!cb.comps.some(c=>c.on)){ showToast('Tick at least one component'); return; }
  const kind = cb.flavor==='onepager' ? 'year' : cb.kind, sub = kind==='year' ? null : cb.sub;
  const ctx = crCtx(cb.year, kind, sub);
  const comps = crBuildAll(ctx, cb.comps).map(c=>Object.assign({on:true}, c));
  const title = (cb.title||'').trim() || `${ctx.label} Report`;
  const build = {comps:cb.comps.map(c=>({id:c.id, on:c.on, title:c.title}))};
  if(cb.mode==='edit'){
    const r = state.reports.find(x=>x.id===cb.reportId); if(!r) return;
    Object.assign(r, {title, year:cb.year, sub, periodLabel:ctx.label, layout:cb.layout, build});
    r.data = {ctx, comps};
    saveKey('bdos:reports', state.reports);
    logActivity('update', `Report components changed — <b>${esc(r.title)}</b>`);
    closeModal(); state.editingReportId = r.id; setView('customPreview'); showToast('Report updated'); return;
  }
  const rep = {id:uid('report'), type: cb.flavor==='onepager' ? 'Custom 1-Pager' : 'Reference Report', baseType: cb.flavor==='reference' ? cb.type : null,
    year:cb.year, sub, periodLabel:ctx.label, title, createdDate:new Date().toISOString().slice(0,10), layout:cb.layout,
    reference: cb.ref ? {name:cb.ref.name, sections:(cb.ref.sections||[]).length} : null, sectionsEnabled:{}, build, data:{ctx, comps}};
  state.reports.unshift(rep);
  saveKey('bdos:reports', state.reports);
  logActivity('create', `<b>${esc(rep.title)}</b> report drafted${rep.reference?` from reference “${esc(rep.reference.name)}”`:' with chosen components'}`);
  closeModal(); state.editingReportId = rep.id; setView('customPreview');
}
function crRefresh(id){
  const r = state.reports.find(x=>x.id===id); if(!r) return;
  const ctx = crCtx(r.year, r.data.ctx.kind, r.data.ctx.sub);
  r.data = {ctx, comps: crBuildAll(ctx, r.build.comps).map(c=>Object.assign({on:true}, c))};
  saveKey('bdos:reports', state.reports);
  logActivity('update', `Report numbers refreshed — <b>${esc(r.title)}</b>`);
  render(); showToast('Numbers refreshed');
}
function renderCustomPreview(){
  const r = state.reports.find(x=>x.id===state.editingReportId);
  if(!r || !isCustomReport(r)) return emptyState('reports','Nothing to preview','Head back to Reports Center to generate a report.', 'setView(\'reports\')', 'Back to Reports Center');
  return `
  <div class="panel">
    <div class="panel-head">
      <div><div class="panel-title">Preview — ${esc(r.title)}</div><div class="panel-title-sm">${esc(reportTypeLabel(r))} · ${esc(r.periodLabel)} · this is exactly what will export</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn btn-ghost btn-sm" onclick="setView('reports')">← Back</button>
        <button class="btn btn-ghost btn-sm" onclick="openCustomBuilder('edit','${r.id}')">Edit components</button>
        <button class="btn btn-ghost btn-sm" onclick="crRefresh('${r.id}')">Refresh numbers</button>
        <button class="btn btn-primary btn-sm" onclick="openExportChoiceModal('${r.id}')">${ICONS.plus} Confirm &amp; Export</button>
      </div>
    </div>
  </div>
  <div style="background:#FFFFFF;border-radius:14px;padding:32px 36px;box-shadow:0 20px 50px -20px rgba(0,0,0,0.6);"><style>${CR_CSS}</style>${crDocBody(r)}</div>`;
}
