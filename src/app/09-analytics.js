/* ===================== ANALYTICS ===================== */
/* ===================== PERFORMANCE & ANALYTICS ===================== */
const MONTH_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const COUNTRY_COLORS = ['#6C68D6','#B1A7DA','#4FC98A','#F47381','#8B87E0','#E4E1FA','#2B2D6E','#8189AC'];
function oppMonth(o){ const d=o.expectedCloseDate||o.createdDate; const m=parseInt(String(d||'').slice(5,7),10); return (m>=1&&m<=12)?m:null; }
function setAnalyticsCountryPeriod(v){ state.analyticsCountryPeriod = v; render(); }
function setAnalyticsSeasonMode(m){ state.analyticsSeasonMode = m; render(); }
function setAnalyticsHeatMetric(m){ state.analyticsHeatMetric = m; render(); }
function toggleAnalyticsExcludeEgypt(){ state.analyticsExcludeEgypt = !state.analyticsExcludeEgypt; render(); }
function analyticsFocusYear(){
  const ys = [...new Set(state.opportunities.map(oppYear).filter(Boolean))];
  return ys.includes(CURRENT_YEAR()) ? CURRENT_YEAR() : Math.max(...ys);
}

function setAnalyticsHitMetric(m){ state.analyticsHitMetric = m; render(); }
function hitRateByYear(){
  const years = [...new Set(state.opportunities.map(oppYear).filter(Boolean))].sort((a,b)=>a-b);
  return years.map(y=>({year:y, ...hitStats(state.opportunities.filter(o=>oppYear(o)===y))})).filter(y=>y.sent>0);
}
function countryRows(period, excludeEgypt){
  const list = state.opportunities.filter(o=>(period==='All' || oppYear(o)===Number(period)) && !(excludeEgypt && ((o.country||'EGY')+'').trim()==='EGY'));
  const g = {};
  list.forEach(o=>{ const k = ((o.country||'EGY')+'').trim() || 'EGY'; (g[k] = g[k] || []).push(o); });
  const mk = (name, arr) => { const s = hitStats(arr);
    return {country:name, deals:s.sent, won:s.won, lost:s.lost, pending:s.pending, wonValue:s.wonVal, sentVal:s.sentVal, usdOnly:s.usdOnly, vol:s.vol, val:s.val,
            wonUSD: arr.filter(o=>o.stage==='Won' && !Number(o.value)).reduce((a,o)=>a+(Number(o.valueUSD)||0),0)}; };
  const entries = Object.entries(g).sort((a,b)=>b[1].length-a[1].length);
  if(entries.length>8) return entries.slice(0,7).map(([k,arr])=>mk(k,arr)).concat([mk('Other', entries.slice(7).flatMap(e=>e[1]))]);
  return entries.map(([k,arr])=>mk(k,arr));
}
function deptWonByYear(year){
  const off = officialActuals(year);
  if(off) return {consulting:off.consulting, pulse:off.pulse, official:true};
  const won = wonRevenueOpps(year);
  let c = won.reduce((s,x)=>s+deptContribution(x.o).consulting*x.frac,0);
  let p = won.reduce((s,x)=>s+deptContribution(x.o).pulse*x.frac,0);
  c += manualYearTotal(year,'Consulting'); p += manualYearTotal(year,'Pulse');
  return {consulting:c, pulse:p, official:false};
}
function deptHitRates(year){
  return ['Consulting','Pulse','Cross-Practice'].map(d=>{
    const s = hitStats(state.opportunities.filter(o=>o.serviceLine===d && (year==null || oppYear(o)===year)));
    return {dept:d, ...s, vol: s.sent>=HIT_MIN_SENT ? s.vol : null, val: s.sent>=HIT_MIN_SENT ? s.val : null};
  });
}
function seasonalityData(mode){
  const opps = state.opportunities.filter(o=>oppMonth(o) && oppYear(o));
  if(!opps.length) return [];
  const maxY = Math.max(...opps.map(oppYear));
  const maxM = Math.max(...opps.filter(o=>oppYear(o)===maxY).map(oppMonth));
  const years = [...new Set(opps.map(oppYear))];
  const quarter = mode==='quarter', n = quarter ? 4 : 12;
  const bucket = m => quarter ? Math.ceil(m/3) : m, lastMonth = b => quarter ? b*3 : b;
  const observed = (y,b) => y<maxY || lastMonth(b)<=maxM;
  const out = Array.from({length:n}, (_,i)=>({label: quarter?`Q${i+1}`:MONTH_LABELS[i], wonValue:0, years:0, sent:0, won:0, lost:0, sentVal:0, wonValAll:0}));
  years.forEach(y=>{ for(let b=1;b<=n;b++) if(observed(y,b)) out[b-1].years++; });
  opps.forEach(o=>{
    const b = bucket(oppMonth(o)), s = out[b-1], v = Number(o.value)||0;
    s.sent++; s.sentVal += v;
    if(o.stage==='Won'){ s.won++; s.wonValAll += v; if(observed(oppYear(o),b)) s.wonValue += v; }
    else if(o.stage==='Lost') s.lost++;
  });
  return out.map(s=>({label:s.label, avgWon: s.years ? s.wonValue/s.years : 0,
    hitRate: s.sent>=HIT_MIN_SENT ? Math.round(s.won/s.sent*100) : null,
    hitRateVal: (s.sent>=HIT_MIN_SENT && s.sentVal>0) ? Math.round(s.wonValAll/s.sentVal*100) : null,
    sent:s.sent, won:s.won, lost:s.lost, sentVal:s.sentVal, wonValAll:s.wonValAll, years:s.years}));
}
// year x month grid for the heat maps. metric: 'rate' (volume hit rate) | 'vrate' (value hit rate) | 'value' | 'count'
function monthGrid(metric){
  const opps = state.opportunities.filter(o=>oppMonth(o) && oppYear(o));
  if(!opps.length) return [];
  const maxY = Math.max(...opps.map(oppYear));
  const maxM = Math.max(...opps.filter(o=>oppYear(o)===maxY).map(oppMonth));
  const years = [...new Set(opps.map(oppYear))].sort((a,b)=>b-a);
  const rateOf = (s, kind) => s.sent>=HIT_MIN_SENT ? (kind==='vrate' ? (s.sentVal>0 ? Math.round(s.wonVal/s.sentVal*100) : null) : s.vol) : null;
  return years.map(y=>{
    const cells = MONTH_LABELS.map((lab,i)=>{
      const m = i+1, observed = y<maxY || m<=maxM;
      const s = hitStats(opps.filter(o=>oppYear(o)===y && oppMonth(o)===m));
      let v=null, sub='';
      if(metric==='value'){ v = s.wonVal; sub = `${s.won} won`; }
      else if(metric==='count'){ v = s.sent; sub = `${s.won} won`; }
      else if(metric==='vrate'){ v = rateOf(s,'vrate'); sub = `${fmtMoney(s.wonVal)}/${fmtMoney(s.sentVal)}`; }
      else { v = rateOf(s,'rate'); sub = `${s.won} of ${s.sent}`; }
      return {observed, v, sub, total:s.sent, sent:s.sent, wonN:s.won, lostN:s.lost, pending:s.pending, wonVal:s.wonVal, sentVal:s.sentVal};
    });
    const t = hitStats(opps.filter(o=>oppYear(o)===y));
    const total = metric==='value' ? t.wonVal : metric==='count' ? t.sent : metric==='vrate' ? t.val : t.vol;
    return {year:y, cells, total, yWon:t.won, yLost:t.lost, yPending:t.pending, yCount:t.sent, yWonVal:t.wonVal, ySentVal:t.sentVal};
  });
}
// one shared scale for every heat map: navy -> purple -> lavender -> pink
const HEAT_SCALES = {
  value: [[0,'#2B2D6E'],[0.4,'#6C68D6'],[0.72,'#B1A7DA'],[1,'#F47381']]                   // navy -> purple -> lavender -> pink
};
function heatColor(stops, t){
  t = Math.max(0, Math.min(1, t));
  let i = 0; while(i < stops.length-2 && t > stops[i+1][0]) i++;
  const [t0,c0] = stops[i], [t1,c1] = stops[i+1];
  const k = t1===t0 ? 0 : (t-t0)/(t1-t0);
  const a = [1,3,5].map(p=>parseInt(c0.slice(p,p+2),16)), b = [1,3,5].map(p=>parseInt(c1.slice(p,p+2),16));
  const rgb = a.map((x,j)=>Math.round(x+(b[j]-x)*k));
  const lum = (0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2])/255;
  return {css:`rgb(${rgb.join(',')})`, text: lum>0.58 ? '#171E36' : '#FFFFFF'};
}
function heatCellTip(metric, lab, c){
  if(!c.observed) return tipHTML(lab, [], 'This month has not happened yet in your data.');
  const rows = [['Proposals sent', c.sent],['Commissioned (won)', c.wonN],['Lost', c.lostN],['Still pending', c.pending],['£ sent', fmtMoney(c.sentVal)],['£ won', fmtMoney(c.wonVal)]];
  const isRate = metric==='rate' || metric==='vrate';
  if(isRate){
    if(c.v==null) return tipHTML(lab+' — no hit rate shown', rows, `Only ${c.sent} proposal${c.sent===1?'':'s'} sent, and a hit rate needs at least ${HIT_MIN_SENT}${metric==='vrate'?' with a £ value':''}.`);
    return metric==='rate'
      ? tipHTML(lab+' — volume hit rate '+c.v+'%', rows, `Volume hit rate = commissioned ÷ all sent, by number: ${c.wonN} of ${c.sent}. Pending proposals count as not won yet, so recent months can look low until clients answer.`)
      : tipHTML(lab+' — value hit rate '+c.v+'%', rows, `Value hit rate = £ commissioned ÷ £ sent: ${fmtMoney(c.wonVal)} of ${fmtMoney(c.sentVal)}. Dollar-priced proposals have no £ value, so they are not in this figure.`);
  }
  if(metric==='value') return tipHTML(lab+' — won '+fmtMoney(c.v||0), rows, 'Total £ value of proposals commissioned that month, from deal records. Dollar-priced deals are not included.');
  return tipHTML(lab+' — '+c.v+' proposals sent', rows, 'Every proposal logged with that month as its date, whatever its outcome.');
}
function heatTotalTip(metric, r){
  const rows = [['Proposals sent', r.yCount],['Commissioned (won)', r.yWon],['Lost', r.yLost],['Still pending', r.yPending],['£ sent', fmtMoney(r.ySentVal)],['£ won', fmtMoney(r.yWonVal)]];
  const head = metric==='rate' ? `${r.year} — volume hit rate ${r.total==null?'—':r.total+'%'}` : metric==='vrate' ? `${r.year} — value hit rate ${r.total==null?'—':r.total+'%'}` : metric==='value' ? `${r.year} — won ${fmtMoney(r.total)}` : `${r.year} — ${r.total} proposals sent`;
  const note = metric==='rate' ? 'Whole-year volume hit rate = commissioned ÷ all sent, by number.' : metric==='vrate' ? 'Whole-year value hit rate = £ commissioned ÷ £ sent.' : metric==='value' ? 'Sum of the monthly won values in this row, from deal records (the official year-end total can differ).' : 'All proposals logged in the year.';
  return tipHTML(head, rows, note);
}
function heatMapHTML(grid, metric){
  if(!grid.length) return '';
  const isRate = metric==='rate' || metric==='vrate';
  const fmt = v => v==null ? '' : metric==='value' ? fmtMoney(v) : isRate ? v+'%' : String(v);
  const stops = HEAT_SCALES.value;
  const vals = grid.flatMap(r=>r.cells.filter(c=>c.observed && c.v!=null && c.v>0).map(c=>c.v));
  const max = Math.max(1, ...vals);
  const tOf = v => isRate ? v/100 : Math.pow(v/max, 0.6);
  const cols = `62px repeat(12,minmax(0,1fr)) 70px`;
  const head = `<div></div>${MONTH_LABELS.map(m=>`<div style="text-align:center;font-size:10.5px;color:var(--text-3);">${m}</div>`).join('')}<div style="text-align:center;font-size:10.5px;color:var(--text-3);">${isRate?'Year':'Total'}</div>`;
  const rows = grid.map(r=>{
    const cells = r.cells.map((c,ci)=>{
      const tip = `data-tip="${esc(heatCellTip(metric, MONTH_LABELS[ci]+' '+r.year, c))}"` + (c.sent ? ' '+drillClick({title:`${metric==='value'?'Won':'Proposals'} in ${MONTH_LABELS[ci]} ${r.year}`, year:r.year, month:ci+1, stage:metric==='value'?'Won':undefined}) : '');
      if(!c.observed) return `<div ${tip} style="border:1px dashed var(--line);border-radius:6px;min-height:50px;display:flex;align-items:center;justify-content:center;color:var(--text-3);font-size:11px;">·</div>`;
      if(c.v==null || (!isRate && c.v===0)){
        const why = c.sent ? `${c.sent} sent` : 'none';
        return `<div ${tip} style="background:rgba(255,255,255,0.04);border-radius:6px;min-height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--text-3);"><div style="font-size:12px;">—</div><div style="font-size:8.5px;opacity:0.85;">${why}</div></div>`;
      }
      const col = heatColor(stops, tOf(c.v));
      return `<div ${tip} style="background:${col.css};border-radius:6px;min-height:50px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:${col.text};"><div style="font-size:12px;font-weight:700;">${fmt(c.v)}</div><div style="font-size:8.5px;opacity:0.8;">${c.sub}</div></div>`;
    }).join('');
    return `<div style="display:flex;align-items:center;font-size:12px;font-weight:700;color:var(--text-1);" ${drillClick({title:'Proposals in '+r.year, year:r.year})}>${r.year}</div>${cells}<div data-tip="${esc(heatTotalTip(metric, r))}" ${drillClick({title:(metric==='value'?'Won in ':'Proposals in ')+r.year, year:r.year, stage:metric==='value'?'Won':undefined})} style="display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:var(--text-1);">${r.total==null?'—':fmt(r.total)}</div>`;
  }).join('');
  const grad = `linear-gradient(90deg,${stops.map(s=>`${s[1]} ${Math.round(s[0]*100)}%`).join(',')})`;
  const lo = isRate ? '0%' : 'Low', hi = isRate ? '100%' : `High (${fmt(max)})`;
  return `<div style="display:grid;grid-template-columns:${cols};gap:4px;align-items:stretch;">${head}${rows}</div>
  <div style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:10.5px;color:var(--text-3);">${lo} <div style="width:150px;height:9px;border-radius:5px;background:${grad};"></div> ${hi} <span style="margin-left:12px;">· hover any cell for the numbers behind it${isRate?` · "—" = fewer than ${HIT_MIN_SENT} proposals sent`:''} · dashed = month not reached</span></div>`;
}

// ---------- dependency-free SVG charts (no external library, nothing to fail to load) ----------
function tipHTML(title, rows, note){
  return `<div class="t-title">${esc(title)}</div>` + (rows||[]).map(r=>`<div class="t-row"><span>${esc(String(r[0]))}</span><b>${esc(String(r[1]))}</b></div>`).join('') + (note?`<div class="t-note">${esc(note)}</div>`:'');
}
function tipAttr(title, rows, note){ return `data-tip="${esc(tipHTML(title, rows, note))}"`; }
function hexLum(hex){ const r=parseInt(hex.slice(1,3),16), g=parseInt(hex.slice(3,5),16), b=parseInt(hex.slice(5,7),16); return (0.2126*r+0.7152*g+0.0722*b)/255; }
function niceCeil(v){ if(!(v>0)) return 1; const p=Math.pow(10,Math.floor(Math.log10(v))), n=v/p; return ([1,1.5,2,2.5,3,4,5,6,8,10].find(k=>n<=k)||10)*p; }
function svgBarChart(o){
  const W=o.w||540, H=o.h||250, m={l:o.mL||50,r:12,t:24,b:30}, pw=W-m.l-m.r, ph=H-m.t-m.b;
  const vals = o.series.flatMap(s=>s.values.filter(v=>v!=null&&!isNaN(v)));
  const max = o.yMax || niceCeil(Math.max(...vals,1));
  const yFmt = o.yFmt || (v=>String(v)), vFmt = o.valFmt || yFmt;
  const n=o.labels.length, ns=o.series.length, gw=pw/n, bw=Math.max(8,Math.min(54,(gw*0.72-(ns-1)*4)/ns));
  let g='', bars='';
  for(let i=0;i<=4;i++){ const v=max*i/4, y=m.t+ph-(v/max)*ph; g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,0.07)"/><text x="${m.l-8}" y="${y+3.5}" text-anchor="end" fill="#8189AC" font-size="10.5">${yFmt(v)}</text>`; }
  o.labels.forEach((lab,i)=>{
    const cx=m.l+gw*i+gw/2, total=ns*bw+(ns-1)*4; let x=cx-total/2;
    o.series.forEach((s,si)=>{
      const v=s.values[i];
      if(v!=null && !isNaN(v)){
        const h=Math.max(v>0?2:0,(v/max)*ph), y=m.t+ph-h, col=(o.barColors&&ns===1)?o.barColors[i]:s.color;
        const tip=o.tipFn?o.tipFn(si,i):tipHTML(`${lab}${s.name?' — '+s.name:''}`, [['Value', vFmt(v)]]);
        const dc = o.drillFn ? drillClick(o.drillFn(si,i)) : '';
        bars+=`<rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="4" fill="${col}" data-tip="${esc(tip)}" ${dc}/>${o.hideLabels?'':`<text x="${x+bw/2}" y="${y-6}" text-anchor="middle" fill="#E4E1FA" font-size="10.5" font-weight="600" data-tip="${esc(tip)}" ${dc}>${vFmt(v)}</text>`}`;
      }
      x+=bw+4;
    });
    bars+=`<text x="${cx}" y="${H-10}" text-anchor="middle" fill="#8189AC" font-size="11">${esc(lab)}</text>`;
  });
  const legend = ns>1 ? `<div style="display:flex;gap:14px;justify-content:center;font-size:11px;color:var(--text-2);margin-top:6px;">${o.series.map(s=>`<span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${s.color};margin-right:5px;"></span>${esc(s.name)}</span>`).join('')}</div>` : '';
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;font-family:var(--font-body);">${g}${bars}</svg>${legend}`;
}
function svgPie(slices, o){
  o=o||{}; const S=o.size||190, r=S/2-4, ri=(o.donut||0)*r, cx=S/2, cy=S/2;
  const sl=slices.filter(s=>s.value>0), total=sl.reduce((a,s)=>a+s.value,0);
  if(!total) return `<div style="width:${S}px;height:${S}px;display:flex;align-items:center;justify-content:center;color:var(--text-3);font-size:12px;">No data</div>`;
  const pt=(rad,a)=>[cx+rad*Math.cos(a), cy+rad*Math.sin(a)];
  let ang=-Math.PI/2, out='';
  sl.forEach(s=>{
    const frac=s.value/total, a2=ang+frac*2*Math.PI, tip=s.tipHtml||tipHTML(s.label, [['Value', s.tip||s.value],['Share', Math.round(frac*100)+'%']]);
    let d;
    if(frac>=0.9999){
      d = `M ${cx+r} ${cy} A ${r} ${r} 0 1 1 ${cx-r} ${cy} A ${r} ${r} 0 1 1 ${cx+r} ${cy} Z` + (ri?` M ${cx+ri} ${cy} A ${ri} ${ri} 0 1 0 ${cx-ri} ${cy} A ${ri} ${ri} 0 1 0 ${cx+ri} ${cy} Z`:'');
    } else {
      const [x1,y1]=pt(r,ang), [x2,y2]=pt(r,a2), large=frac>0.5?1:0;
      if(ri){ const [x3,y3]=pt(ri,a2), [x4,y4]=pt(ri,ang); d=`M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${ri} ${ri} 0 ${large} 0 ${x4} ${y4} Z`; }
      else d=`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
    }
    out+=`<path d="${d}" fill="${s.color}" fill-rule="evenodd" stroke="#171E36" stroke-width="2" data-tip="${esc(tip)}" ${drillClick(s.drill)}/>`;
    if(frac>=0.06 && frac<0.9999){ const mid=ang+frac*Math.PI, [lx,ly]=pt(ri?(r+ri)/2:r*0.62, mid); out+=`<text x="${lx}" y="${ly+4}" text-anchor="middle" pointer-events="none" fill="${hexLum(s.color)>0.58?'#171E36':'#FFFFFF'}" font-size="${(o.sliceText?o.sliceText(s,frac):'').length>4?10.5:12}" font-weight="700">${o.sliceText?o.sliceText(s,frac):Math.round(frac*100)+'%'}</text>`; }
    ang=a2;
  });
  if(o.center) out+=`<text x="${cx}" y="${cy+2}" text-anchor="middle" pointer-events="none" fill="#F3F5FC" font-size="22" font-weight="700">${esc(o.center)}</text><text x="${cx}" y="${cy+18}" text-anchor="middle" pointer-events="none" fill="#8189AC" font-size="10">${esc(o.centerSub||'')}</text>`;
  return `<svg viewBox="0 0 ${S} ${S}" style="width:${S}px;max-width:100%;height:auto;display:block;flex-shrink:0;font-family:var(--font-body);">${out}</svg>`;
}
function pieLegend(slices, fmt, noPct){
  const sl=slices.filter(s=>s.value>0), total=sl.reduce((a,s)=>a+s.value,0);
  return `<div style="display:flex;flex-direction:column;gap:7px;font-size:12px;min-width:150px;flex:1;">${sl.map(s=>`<div data-tip="${esc(s.tipHtml||tipHTML(s.label, [['Value', s.tip||s.value],['Share', Math.round(s.value/total*100)+'%']]))}" ${drillClick(s.drill)} style="display:flex;align-items:center;gap:8px;"><span style="width:10px;height:10px;border-radius:3px;background:${s.color};flex-shrink:0;"></span><span style="color:var(--text-1);">${esc(s.label)}</span><span style="color:var(--text-3);margin-left:auto;font-family:var(--font-mono);white-space:nowrap;">${fmt?fmt(s.value):s.value}${noPct?'':' · '+Math.round(s.value/total*100)+'%'}</span></div>`).join('')}</div>`;
}
function pieBlock(slices, o){ return `<div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap;">${svgPie(slices,o)}${pieLegend(slices,o&&o.legendFmt,o&&o.noPct)}</div>`; }
function svgCombo(o){
  const W=o.w||700, H=o.h||290, m={l:58,r:46,t:20,b:30}, pw=W-m.l-m.r, ph=H-m.t-m.b, n=o.labels.length, gw=pw/n;
  const maxB=niceCeil(Math.max(...o.bars,1)), bw=Math.min(44,gw*0.62);
  let g='', bars='', dots='', hits='';
  for(let i=0;i<=4;i++){ const y=m.t+ph-(i/4)*ph; g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${y}" y2="${y}" stroke="rgba(255,255,255,0.07)"/><text x="${m.l-8}" y="${y+3.5}" text-anchor="end" fill="#8189AC" font-size="10.5">${fmtMoney(maxB*i/4)}</text><text x="${W-m.r+8}" y="${y+3.5}" fill="#4FC98A" font-size="10.5">${i*25}%</text>`; }
  const pathOf = arr => { let p='', open=false; arr.forEach((r,i)=>{ if(r==null){ open=false; return; } const cx=m.l+gw*i+gw/2, y=m.t+ph-(r/100)*ph; p+=`${open?'L':'M'} ${cx} ${y} `; open=true; }); return p; };
  const dotsOf = (arr,color) => arr.map((r,i)=> r==null?'':`<circle cx="${m.l+gw*i+gw/2}" cy="${m.t+ph-(r/100)*ph}" r="4" fill="${color}" stroke="#171E36" stroke-width="1.5" pointer-events="none"/>`).join('');
  o.labels.forEach((lab,i)=>{
    const cx=m.l+gw*i+gw/2, v=o.bars[i], h=(v/maxB)*ph, c=o.counts[i];
    bars+=`<rect x="${cx-bw/2}" y="${m.t+ph-h}" width="${bw}" height="${Math.max(h,0)}" rx="4" fill="rgba(108,104,214,0.78)"/><text x="${cx}" y="${H-10}" text-anchor="middle" fill="#8189AC" font-size="11">${esc(lab)}</text>`;
    hits+=`<rect x="${m.l+gw*i}" y="${m.t}" width="${gw}" height="${ph}" fill="transparent" ${o.drillFn?drillClick(o.drillFn(i)):''} data-tip="${esc(tipHTML(lab+' — seasonality', [['Avg. won value', fmtMoney(v)],['Years averaged', o.years[i]],['Proposals sent (all years)', c.sent],['Commissioned (won)', c.won],['Volume hit rate', o.line[i]==null?'not enough proposals':o.line[i]+'%'],['Value hit rate', o.line2[i]==null?'not enough proposals':o.line2[i]+'%']], 'Avg. won value = total won in this period ÷ the years that reached it. Volume hit rate = commissioned ÷ all sent, by number; value hit rate = £ commissioned ÷ £ sent. Both pool every year, and need '+HIT_MIN_SENT+'+ proposals.'))}"/>`;
  });
  const p1=pathOf(o.line), p2=pathOf(o.line2);
  const lines = (p2?`<path d="${p2}" fill="none" stroke="#F47381" stroke-width="2.2" stroke-dasharray="5 4" stroke-linejoin="round" stroke-linecap="round"/>`:'') + (p1?`<path d="${p1}" fill="none" stroke="#4FC98A" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`:'');
  const lg = (sw,txt)=>`<span><span style="display:inline-block;${sw}margin-right:5px;vertical-align:middle;"></span>${txt}</span>`;
  const legend=`<div style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap;font-size:11px;color:var(--text-2);margin-top:6px;">${lg('width:10px;height:10px;border-radius:2px;background:rgba(108,104,214,0.78);','Avg. won value')}${lg('width:14px;height:3px;border-radius:2px;background:#4FC98A;','Volume hit rate')}${lg('width:14px;height:0;border-top:3px dashed #F47381;','Value hit rate')}</div>`;
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;font-family:var(--font-body);">${g}${bars}${lines}${dotsOf(o.line,'#4FC98A')}${dotsOf(o.line2,'#F47381')}${hits}</svg>${legend}`;
}
function deptOutcomes(year){
  return ['Consulting','Pulse','Cross-Practice'].map(d=>{
    const s = hitStats(state.opportunities.filter(o=>o.serviceLine===d && (year==null||oppYear(o)===year)));
    return {dept:d, total:s.sent, won:s.won, lost:s.lost, pending:s.pending, sentVal:s.sentVal, wonVal:s.wonVal,
            vol: s.sent>=HIT_MIN_SENT ? s.vol : null, val: s.sent>=HIT_MIN_SENT ? s.val : null};
  });
}

function setAnalyticsDeptMetric(m){ state.analyticsDeptMetric = m; render(); }
function setAnalyticsDeptSeasonMode(m){ state.analyticsDeptSeasonMode = m; render(); }
// seasonality split by department, all years combined
function deptSeasonData(mode){
  const opps = state.opportunities.filter(o=>oppMonth(o) && oppYear(o));
  if(!opps.length) return null;
  const maxY = Math.max(...opps.map(oppYear));
  const maxM = Math.max(...opps.filter(o=>oppYear(o)===maxY).map(oppMonth));
  const years = [...new Set(opps.map(oppYear))];
  const quarter = mode==='quarter', n = quarter ? 4 : 12;
  const bucket = m => quarter ? Math.ceil(m/3) : m, lastMonth = b => quarter ? b*3 : b;
  const observed = (y,b) => y<maxY || lastMonth(b)<=maxM;
  const mk = () => Array.from({length:n}, ()=>({value:0, sent:0, won:0, lost:0, sentAll:0, sentVal:0, wonVal:0}));
  const D = {'Consulting':mk(), 'Pulse':mk(), 'Cross-Practice':mk()};
  const yrs = Array(n).fill(0);
  years.forEach(y=>{ for(let b=1;b<=n;b++) if(observed(y,b)) yrs[b-1]++; });
  opps.forEach(o=>{
    const b = bucket(oppMonth(o)), y = oppYear(o), obs = observed(y,b), v = Number(o.value)||0;
    const cell = (D[o.serviceLine] || D['Consulting'])[b-1];
    cell.sentAll++; cell.sentVal += v; if(obs) cell.sent++;
    if(o.stage==='Won'){ cell.won++; cell.wonVal += v; if(obs){ const c = deptContribution(o); D['Consulting'][b-1].value += c.consulting; D['Pulse'][b-1].value += c.pulse; } }
    else if(o.stage==='Lost') cell.lost++;
  });
  return {labels: Array.from({length:n}, (_,i)=> quarter?`Q${i+1}`:MONTH_LABELS[i]), years:yrs, D};
}
function deptSeasonHeatHTML(metric){
  const data = deptSeasonData('month'); if(!data) return '';
  const isRate = metric==='rate' || metric==='vrate';
  const depts = metric==='value' ? ['Consulting','Pulse'] : ['Consulting','Pulse','Cross-Practice'];
  const stops = HEAT_SCALES.value;
  const rateOf = (c, kind) => c.sentAll>=HIT_MIN_SENT ? (kind==='vrate' ? (c.sentVal>0 ? Math.round(c.wonVal/c.sentVal*100) : null) : Math.round(c.won/c.sentAll*100)) : null;
  const val = (d,i) => { const c=data.D[d][i], y=data.years[i];
    if(metric==='value') return y ? c.value/y : 0;
    if(metric==='count') return y ? c.sent/y : 0;
    return rateOf(c, metric); };
  const fmt = v => v==null ? '—' : metric==='value' ? fmtMoney(v) : isRate ? v+'%' : String(Math.round(v*10)/10);
  const pos = depts.flatMap(d=>MONTH_LABELS.map((_,i)=>val(d,i))).filter(v=>v!=null && v>0);
  const max = Math.max(1, ...pos);
  const tOf = v => isRate ? v/100 : Math.pow(v/max, 0.6);
  const note = metric==='value' ? "Average £ won per year in this month. Includes each department's share of Cross-Practice deals, using the Consulting / Pulse amounts entered on the deal."
             : metric==='count' ? 'Average number of proposals sent per year in this month, counted by the department the proposal is tagged to.'
             : metric==='rate' ? `Volume hit rate = commissioned ÷ all sent, by number, across all years — by the department the proposal is tagged to. Needs ${HIT_MIN_SENT}+ proposals.`
             : `Value hit rate = £ commissioned ÷ £ sent across all years — by the department the proposal is tagged to. Dollar-priced proposals have no £ value, so they are not included. Needs ${HIT_MIN_SENT}+ proposals.`;
  const cols = '104px repeat(12,minmax(0,1fr)) 78px';
  const head = `<div></div>${MONTH_LABELS.map(m=>`<div style="text-align:center;font-size:10.5px;color:var(--text-3);">${m}</div>`).join('')}<div style="text-align:center;font-size:10.5px;color:var(--text-3);">${isRate?'Overall':'Per year'}</div>`;
  const rows = depts.map(d=>{
    const cells = MONTH_LABELS.map((m,i)=>{
      const v = val(d,i), c = data.D[d][i], y = data.years[i];
      const rowsTip = metric==='value' ? [['Avg. won value / year', fmtMoney(v)],['Years averaged', y]]
                    : metric==='count' ? [['Avg. proposals / year', fmt(v)],['Years averaged', y],['Commissioned (won)', c.won]]
                    : metric==='rate' ? [['Proposals sent', c.sentAll],['Commissioned (won)', c.won]]
                    : [['£ sent', fmtMoney(c.sentVal)],['£ won', fmtMoney(c.wonVal)],['Proposals sent', c.sentAll]];
      const tip = `data-tip="${esc(tipHTML(`${d} — ${m}${v==null?': not enough proposals':''}`, rowsTip, note))}"` + (c.sentAll ? ' '+drillClick({title:`${d} ${metric==='value'?'won':'proposals'} in ${m}, all years`, serviceLine:d, month:i+1, stage:metric==='value'?'Won':undefined}) : '');
      if(v==null || (!isRate && v===0)) return `<div ${tip} style="background:rgba(255,255,255,0.04);border-radius:6px;min-height:50px;display:flex;align-items:center;justify-content:center;color:var(--text-3);font-size:12px;">—</div>`;
      const col = heatColor(stops, tOf(v));
      return `<div ${tip} style="background:${col.css};border-radius:6px;min-height:50px;display:flex;align-items:center;justify-content:center;color:${col.text};font-size:12px;font-weight:700;">${fmt(v)}</div>`;
    }).join('');
    const sum = MONTH_LABELS.reduce((a,_,i)=>a+(val(d,i)||0),0);
    const all = data.D[d].reduce((a,c)=>({sentAll:a.sentAll+c.sentAll, won:a.won+c.won, sentVal:a.sentVal+c.sentVal, wonVal:a.wonVal+c.wonVal}), {sentAll:0,won:0,sentVal:0,wonVal:0});
    const tot = isRate ? rateOf(all, metric) : sum;
    const totTip = metric==='rate' ? tipHTML(`${d} — overall volume hit rate ${tot==null?'—':tot+'%'}`, [['Proposals sent', all.sentAll],['Commissioned (won)', all.won]], 'Commissioned ÷ all sent, every month and year.')
                 : metric==='vrate' ? tipHTML(`${d} — overall value hit rate ${tot==null?'—':tot+'%'}`, [['£ sent', fmtMoney(all.sentVal)],['£ won', fmtMoney(all.wonVal)]], '£ commissioned ÷ £ sent, every month and year.')
                 : tipHTML(`${d} — ${metric==='value'?'average won value':'average proposals'} per year`, [['Per year', metric==='value'?fmtMoney(sum):fmt(sum)]], 'Adds up the twelve monthly averages in this row.');
    return `<div style="display:flex;align-items:center;font-size:12px;font-weight:700;color:var(--text-1);" ${drillClick({title:d+' proposals, all years', serviceLine:d})}>${d}</div>${cells}<div data-tip="${esc(totTip)}" style="display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:var(--text-1);">${tot==null?'—':(metric==='value'?fmtMoney(tot):isRate?tot+'%':fmt(tot))}</div>`;
  }).join('');
  const grad = `linear-gradient(90deg,${stops.map(s=>`${s[1]} ${Math.round(s[0]*100)}%`).join(',')})`;
  return `<div style="display:grid;grid-template-columns:${cols};gap:4px;align-items:stretch;">${head}${rows}</div>
  <div style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:10.5px;color:var(--text-3);">${isRate?'0%':'Low'} <div style="width:150px;height:9px;border-radius:5px;background:${grad};"></div> ${isRate?'100%':'High ('+fmt(max)+')'} <span style="margin-left:12px;">· hover any cell for the numbers behind it</span></div>`;
}
function deptSeasonPanelHTML(sub){
  const metric = state.analyticsDeptMetric || 'value';
  const mode = state.analyticsDeptSeasonMode || 'month';
  const dm = deptSeasonData(mode), dq = deptSeasonData('quarter');
  if(!dm) return '';
  const avg = (data,d,i) => data.years[i] ? data.D[d][i].value/data.years[i] : 0;
  const totalOf = (data,d) => data.labels.reduce((a,_,i)=>a+avg(data,d,i),0);
  const barTip = d => (si,i) => { const v = avg(dm,d,i), tot = totalOf(dm,d);
    return tipHTML(`${d} — ${dm.labels[i]}`, [['Avg. won value / year', fmtMoney(v)],['Share of its yearly total', (tot?Math.round(v/tot*100):0)+'%'],['Years averaged', dm.years[i]]], "Average £ won per year in this "+(mode==='quarter'?'quarter':'month')+", including the department's share of Cross-Practice deals."); };
  const bars = svgBarChart({labels:dm.labels, series:[
      {name:'Consulting', color:'#6C68D6', values:dm.labels.map((_,i)=>avg(dm,'Consulting',i))},
      {name:'Pulse', color:'#B1A7DA', values:dm.labels.map((_,i)=>avg(dm,'Pulse',i))}],
    yFmt:fmtMoney, valFmt:fmtMoney, w:760, h:290, mL:60, hideLabels: mode!=='quarter',
    drillFn:(si,i)=>Object.assign({title:`${si===0?'Consulting':'Pulse'} won in ${dm.labels[i]}, all years`, serviceLine:si===0?'Consulting':'Pulse', stage:'Won'}, mode==='quarter'?{quarter:i+1}:{month:i+1}),
    tipFn:(si,i)=> barTip(si===0?'Consulting':'Pulse')(si,i)});
  const QC = ['#6C68D6','#4FC98A','#F47381','#8B87E0'];
  const qPie = d => { const tot = totalOf(dq,d);
    return pieBlock(dq.labels.map((q,i)=>({label:q, drill:{title:`${d} won in ${q}, all years`, serviceLine:d, quarter:i+1, stage:'Won'}, value:avg(dq,d,i), color:QC[i], tipHtml:tipHTML(`${d} — ${q}: ${fmtMoney(avg(dq,d,i))}`, [['Share of its yearly total', (tot?Math.round(avg(dq,d,i)/tot*100):0)+'%'],['Years averaged', dq.years[i]]], 'Average £ won per year in this quarter, as a share of the department\'s yearly average.')})), {size:150, donut:0.5, legendFmt:fmtMoney}); };
  const peak = d => { let bi=0; dm.labels.forEach((_,i)=>{ if(avg(dm,d,i)>avg(dm,d,bi)) bi=i; }); return `<b style="color:var(--text-1);">${d}</b> peaks in <b style="color:var(--text-1);">${dm.labels[bi]}</b> (${fmtMoney(avg(dm,d,bi))} on average)`; };
  const chipsMetric = [['value','Won value'],['count','Proposals sent'],['rate','Volume hit rate'],['vrate','Value hit rate']].map(([k,l])=>`<div class="chip ${metric===k?'active':''}" onclick="setAnalyticsDeptMetric('${k}')">${l}</div>`).join('');
  const title = metric==='value' ? 'Average won value per month — by department' : metric==='count' ? 'Average proposals sent per month — by department' : metric==='rate' ? 'Volume hit rate by month — by department' : 'Value hit rate by month — by department';
  return `
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Seasonality by Department</div><div class="panel-title-sm">When Consulting and Pulse each win business — all years combined</div></div></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      ${sub(title+' — heat map')}
      <div style="display:flex;gap:8px;">${chipsMetric}</div>
    </div>
    ${deptSeasonHeatHTML(metric)}
    <div style="display:grid;grid-template-columns:2fr 1fr;gap:28px;margin-top:28px;align-items:start;">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          ${sub('Average won value — Consulting vs. Pulse')}
          <div style="display:flex;gap:8px;">
            <div class="chip ${mode==='month'?'active':''}" onclick="setAnalyticsDeptSeasonMode('month')">Monthly</div>
            <div class="chip ${mode==='quarter'?'active':''}" onclick="setAnalyticsDeptSeasonMode('quarter')">Quarterly</div>
          </div>
        </div>
        ${bars}
      </div>
      <div>
        ${sub('Consulting — share by quarter')}${qPie('Consulting')}
        <div style="height:14px;"></div>
        ${sub('Pulse — share by quarter')}${qPie('Pulse')}
      </div>
    </div>
    <div class="section-note" style="margin:14px 0 0 0;">${peak('Consulting')} · ${peak('Pulse')}. Won value includes each department's share of Cross-Practice deals; proposal counts and hit rates follow the department a proposal is tagged to. Averages only count months each year has actually reached.</div>
  </div>`;
}

function pieTotal(label, big, unit, tip){
  return `<div ${tip} style="margin:-2px 0 12px 0;"><div style="font-size:10.5px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.08em;">${label}</div><div style="font-family:var(--font-display);font-size:22px;color:var(--parchment);line-height:1.2;">${big} <span style="font-family:var(--font-body);font-size:12px;color:var(--text-3);">${unit}</span></div></div>`;
}
function renderAnalytics(){
  const cur = CURRENT_YEAR();
  const note = state.opportunities.length && !state.opportunities.some(o=>oppYear(o)===cur)
    ? `<div class="panel" style="padding:12px 18px;margin-bottom:14px;font-size:12.5px;color:var(--text-2);line-height:1.5;"><b style="color:var(--text-1);">No ${cur} proposals logged yet.</b> The charts that focus on a single year are showing ${analyticsFocusYear()}, the latest year with data; they switch to ${cur} as soon as it has proposals. Trend, seasonality and year-by-year charts always cover every year.</div>` : '';
  const bar = state.opportunities.length ? `<div class="filter-bar" style="justify-content:flex-end;gap:8px;">
    <span style="font-size:12px;color:var(--text-3);margin-right:auto;">Exports follow the year, country and chart choices below.</span>
    <button class="btn btn-ghost btn-sm" onclick="exportAnalyticsPDF()" title="This page as a report, ready to print or save as PDF">Export report</button>
    <button class="btn btn-ghost btn-sm" onclick="exportAnalyticsExcel()" title="The numbers behind every chart">Excel</button>
  </div>` : '';
  return bar + note + renderAnalyticsBody();
}

/* ---------- export ---------- */
// PDF: the page as you see it (same charts and colours), without the buttons, in a print window.
function exportAnalyticsPDF(){
  const root = document.getElementById('view-root');
  if(!root) return;
  const clone = root.cloneNode(true);
  clone.querySelectorAll('button, .filter-bar, select, input, .chip:not(.active)').forEach(el=>el.remove());
  const styles = [...document.querySelectorAll('link[rel="stylesheet"]')].map(l=>`<link rel="stylesheet" href="${esc(l.href)}">`).join('')
    + [...document.querySelectorAll('style')].map(s=>`<style>${s.textContent}</style>`).join('');
  const title = `Performance & Analytics — ${analyticsFocusYear()}`;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title>${styles}
    <style>*{cursor:auto !important;-webkit-print-color-adjust:exact !important;print-color-adjust:exact !important;}
      body{background:#0A0D18 !important;padding:28px 32px;min-height:auto;} .panel,.kpi-card,.hero-banner{animation:none !important;box-shadow:none !important;break-inside:avoid;}
      .rep-head{color:#F3F5FC;font-family:var(--font-display);margin-bottom:18px;} .rep-head h1{font-size:24px;margin:0 0 4px;} .rep-head div{color:#AEB6D4;font-size:12px;}
      @page{size:A4 landscape;margin:10mm;}</style></head>
    <body><div class="rep-head"><h1>${esc(title)}</h1><div>The Board Consulting · Business Development · exported ${fmtDate(new Date().toISOString().slice(0,10))} by ${esc(state.currentUser||'')}</div></div>${clone.innerHTML}</body></html>`;
  let win = null; try{ win = window.open('', '_blank'); }catch(e){ win = null; }
  if(!win){
    bdosSaveFile(`BDOS_Analytics_${analyticsFocusYear()}.html`, html).then(ok=>{ if(ok) showToast('Saved a print-ready file — open it and choose Print → Save as PDF'); });
    return;
  }
  win.document.write(html);
  win.document.close();
  let printed = false;
  const go = ()=>{ if(printed) return; printed = true; win.focus(); win.print(); };
  win.addEventListener('load', ()=>setTimeout(go, 150));
  setTimeout(go, 1500);
  logActivity('update', `Performance & Analytics exported as a report`);
}
// Excel: the numbers behind every chart, one sheet each.
function exportAnalyticsExcel(){
  const focus = analyticsFocusYear();
  const period = state.analyticsCountryPeriod || String(focus);
  const exEgy = !!state.analyticsExcludeEgypt;
  const pct = v => v==null ? '' : v;
  const wb = XLSX.utils.book_new();
  const add = (rows, name) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{}]), name);
  add(hitRateByYear().map(y=>({Year:y.year, 'Proposals sent':y.sent, Won:y.won, Lost:y.lost, Pending:y.pending, 'Value sent':Math.round(y.sentVal), 'Value won':Math.round(y.wonVal), 'Hit rate by number %':pct(y.vol), 'Hit rate by value %':pct(y.val)})), 'Hit rate by year');
  add(deptOutcomes(focus).map(d=>({Department:d.dept, Year:focus, 'Proposals sent':d.total, Won:d.won, Lost:d.lost, Pending:d.pending, 'Value sent':Math.round(d.sentVal), 'Value won':Math.round(d.wonVal)})), 'Departments');
  const off = deptWonByYear(focus);
  add([{Year:focus, Consulting:Math.round(off.consulting||0), Pulse:Math.round(off.pulse||0), Source: off.official ? 'Official year-end totals' : 'Won proposals in BDOS'}], 'Revenue by department');
  const sectors = {};
  state.opportunities.filter(o=>oppYear(o)===focus).forEach(o=>{ (sectors[o.sector||'Other'] = sectors[o.sector||'Other'] || []).push(o); });
  add(Object.entries(sectors).map(([s, list])=>{ const h = hitStats(list); return {Sector:s, Year:focus, 'Proposals sent':h.sent, Won:h.won, Lost:h.lost, 'Value sent':Math.round(h.sentVal), 'Value won':Math.round(h.wonVal), 'Hit rate by number %':pct(h.vol), 'Hit rate by value %':pct(h.val)}; }).sort((a,b)=>b['Proposals sent']-a['Proposals sent']), 'Sectors');
  add(seasonalityData('month').map(m=>({Month:m.label, 'Average won per year':Math.round(m.avgWon), 'Proposals sent (all years)':m.sent, Won:m.won, Lost:m.lost, 'Hit rate by number %':pct(m.hitRate), 'Hit rate by value %':pct(m.hitRateVal)})), 'Seasonality by month');
  add(seasonalityData('quarter').map(m=>({Quarter:m.label, 'Average won per year':Math.round(m.avgWon), 'Proposals sent (all years)':m.sent, Won:m.won, Lost:m.lost, 'Hit rate by number %':pct(m.hitRate), 'Hit rate by value %':pct(m.hitRateVal)})), 'Seasonality by quarter');
  add(countryRows(period, exEgy).map(c=>({Country:c.country, Period:period==='All'?'All years':period, 'Proposals sent':c.deals, Won:c.won, Lost:c.lost, Pending:c.pending, 'Value sent':Math.round(c.sentVal), 'Value won':Math.round(c.wonValue), 'Hit rate by number %':pct(c.vol), 'Hit rate by value %':pct(c.val)})), 'Countries');
  const out = XLSX.write(wb, {bookType:'xlsx', type:'array'});
  bdosSaveFile(`BDOS_Analytics_${focus}.xlsx`, new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  logActivity('update', `Performance & Analytics exported to Excel`);
}
function renderAnalyticsBody(){
  if(!state.opportunities.length){
    return emptyState('analytics','Nothing to analyze yet','Once opportunities are logged, hit rate, country, department and seasonality analysis will appear here.', null, null);
  }
  const focus = analyticsFocusYear();
  const period = state.analyticsCountryPeriod || String(focus);
  const exEgy = !!state.analyticsExcludeEgypt;
  const years = [...new Set(state.opportunities.map(oppYear).filter(Boolean))].sort((a,b)=>b-a);
  const periodLabel = period==='All' ? 'all years' : period;
  const mode = state.analyticsSeasonMode || 'month';
  const heatMetric = state.analyticsHeatMetric || 'value';
  const sub = t => `<div style="font-size:11px;color:var(--text-3);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:10px;">${t}</div>`;
  const pct = v => v+'%';

  const hitMetric = state.analyticsHitMetric || 'rate';

  // ---- 1. hit rate = commissioned ÷ all proposals sent  (volume = by number, value = by £)
  const hr = hitRateByYear();
  const hitBars = svgBarChart({labels:hr.map(y=>String(y.year)), series:[{name:'Volume hit rate', color:'#6C68D6', values:hr.map(y=>y.vol)},{name:'Value hit rate', color:'#B1A7DA', values:hr.map(y=>y.val)}],
    yMax:100, yFmt:pct, valFmt:pct, w:540, h:250, mL:44, drillFn:(si,i)=>({title:'Proposals sent in '+hr[i].year, year:hr[i].year}),
    tipFn:(si,i)=>{ const y=hr[i], p=hr[i-1]; const isVol=si===0, v=isVol?y.vol:y.val, pv=p?(isVol?p.vol:p.val):null;
      return tipHTML(`${y.year} ${isVol?'volume':'value'} hit rate — ${v==null?'—':v+'%'}`,
        (isVol ? [['Proposals sent', y.sent],['Commissioned (won)', y.won],['Lost', y.lost],['Still pending', y.pending]] : [['£ sent', fmtMoney(y.sentVal)],['£ commissioned', fmtMoney(y.wonVal)],['Proposals priced in $ only (not included)', y.usdOnly]])
        .concat(pv!=null&&v!=null?[[`Change vs ${p.year}`, `${v-pv>=0?'+':''}${v-pv} pts`]]:[]),
        isVol ? 'Volume hit rate = commissioned proposals ÷ all proposals sent, by number.' : 'Value hit rate = £ value of commissioned proposals ÷ £ value of all proposals sent.'); }});
  const fo = state.opportunities.filter(o=>oppYear(o)===focus);
  const fh = hitStats(fo);
  const outTip = (lbl,v,note) => tipHTML(`${lbl} — ${v} proposal${v===1?'':'s'}`, [['Share of all '+fh.sent+' sent in '+focus, (fh.sent?Math.round(v/fh.sent*100):0)+'%']], note);
  const outcomePie = pieBlock([
    {label:'Won',drill:{title:'Won in '+focus, year:focus, stage:'Won'},value:fh.won,color:'#4FC98A',tipHtml:outTip('Won',fh.won,'Commissioned proposals. Won ÷ all sent is the volume hit rate.')},
    {label:'Lost',drill:{title:'Lost in '+focus, year:focus, stage:'Lost'},value:fh.lost,color:'#ED2429',tipHtml:outTip('Lost',fh.lost,'Proposals the client turned down or gave to someone else.')},
    {label:'Pending',drill:{title:'Pending in '+focus, year:focus, stage:'Submitted'},value:fh.pending,color:'#8189AC',tipHtml:outTip('Pending',fh.pending,'Submitted and still waiting for an answer. They count as not won yet.')}
  ], {size:170, donut:0.55, center:fh.vol==null?'—':fh.vol+'%', centerSub:'volume hit rate', sliceText:s=>String(s.value), noPct:true});
  const valTip = (lbl,v,note) => tipHTML(`${lbl} — ${fmtMoney(v)}`, [['Share of the '+fmtMoney(fh.sentVal)+' sent in '+focus, (fh.sentVal?Math.round(v/fh.sentVal*100):0)+'%']], note);
  const valuePie = pieBlock([
    {label:'Won',drill:{title:'Won in '+focus, year:focus, stage:'Won'},value:fh.wonVal,color:'#4FC98A',tipHtml:valTip('Won',fh.wonVal,'£ value of commissioned proposals. Won ÷ all sent is the value hit rate.')},
    {label:'Lost',drill:{title:'Lost in '+focus, year:focus, stage:'Lost'},value:fh.lostVal,color:'#ED2429',tipHtml:valTip('Lost',fh.lostVal,'£ value of proposals that were declined.')},
    {label:'Pending',drill:{title:'Pending in '+focus, year:focus, stage:'Submitted'},value:fh.pendingVal,color:'#8189AC',tipHtml:valTip('Pending',fh.pendingVal,'£ value of proposals still waiting for an answer.')}
  ], {size:170, donut:0.55, center:fh.val==null?'—':fh.val+'%', centerSub:'value hit rate', sliceText:s=>fmtMoney(s.value), noPct:true, legendFmt:fmtMoney});

  // ---- 2. country
  const crows = countryRows(period, exEgy);
  const totalSent = crows.reduce((a,r)=>a+r.deals,0);
  const countryTip = r => tipHTML(`${r.country} — ${r.deals} proposal${r.deals===1?'':'s'} sent`, [['Share of all proposals sent', (totalSent?Math.round(r.deals/totalSent*100):0)+'%'],['Commissioned (won)', r.won],['Lost', r.lost],['Still pending', r.pending],['Volume hit rate', r.vol==null?'—':r.vol+'%'],['Value hit rate', r.val==null?'no £ value on record':r.val+'%'],['£ won', (r.wonValue||r.wonUSD) ? [r.wonValue?fmtMoney(r.wonValue):'', r.wonUSD?fmtMoney(r.wonUSD).replace('£','$'):''].filter(Boolean).join(' + ') : '—']], 'Hit rate = commissioned ÷ all sent. Volume counts proposals; value uses their £ fee. Dollar-priced deals show in $ here but have no £ value, so they are not in the value hit rate.');
  const countrySpec = r => r.country==='Other' ? null : Object.assign({title:`Proposals in ${r.country}, ${periodLabel}`, country:r.country}, period==='All'?{}:{year:Number(period)});
  const countryPie = pieBlock(crows.map((r,i)=>({label:r.country, drill:countrySpec(r), value:r.deals, color:COUNTRY_COLORS[i%COUNTRY_COLORS.length], tipHtml:countryTip(r)})), {size:210, donut:0.5, center:String(totalSent), centerSub:'proposals sent'});
  const bar = (v,color) => v==null ? '' : `<div style="width:${Math.max(v,3)}%;height:100%;border-radius:7px;background:${color};"></div><span style="position:absolute;right:8px;top:0;line-height:14px;font-size:10px;font-weight:700;color:#F3F5FC;">${v}%</span>`;
  const countryBars = `<div style="display:flex;flex-direction:column;gap:14px;">${crows.map(r=>{
    const low = r.deals<5;
    return `<div data-tip="${esc(countryTip(r))}" ${r.country==='Other'?'':drillAttr(countrySpec(r))}><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;"><span style="color:var(--text-1);font-weight:600;">${esc(r.country)}</span><span style="color:var(--text-3);">${r.deals} sent · ${r.won} won</span></div>
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:3px;"><span style="width:42px;font-size:9.5px;color:var(--text-3);">Volume</span><div style="flex:1;height:14px;border-radius:7px;background:var(--panel-3);position:relative;overflow:hidden;">${bar(r.vol, low?'#8189AC':'#6C68D6')}</div></div>
    <div style="display:flex;align-items:center;gap:8px;"><span style="width:42px;font-size:9.5px;color:var(--text-3);">Value</span><div style="flex:1;height:14px;border-radius:7px;background:var(--panel-3);position:relative;overflow:hidden;">${bar(r.val, low?'#8189AC':'#B1A7DA')}</div></div></div>`;
  }).join('')}</div>`;

  // ---- 3. department
  const dv = deptWonByYear(focus);
  const revTotal = (dv.consulting||0)+(dv.pulse||0);
  const revNote = dv.official ? `Official year-end total for ${focus}.` : `Won deals in ${focus}, split between departments using the Consulting / Pulse amounts entered on each deal (plus any manual inputs).`;
  const revTip = (lbl,v) => tipHTML(`${lbl} — ${fmtMoney(v)}`, [['Share of won revenue', (revTotal?Math.round(v/revTotal*100):0)+'%'],['Total won revenue', fmtMoney(revTotal)]], revNote);
  const revPie = pieBlock([{label:'Consulting',drill:{title:'Won in '+focus, year:focus, stage:'Won'},value:dv.consulting,color:'#6C68D6',tipHtml:revTip('Consulting',dv.consulting)},{label:'Pulse',drill:{title:'Won in '+focus, year:focus, stage:'Won'},value:dv.pulse,color:'#B1A7DA',tipHtml:revTip('Pulse',dv.pulse)}], {size:180, legendFmt:fmtMoney});
  const dOut = deptOutcomes(focus), dAll = deptOutcomes(null);
  const DEPT_COLORS = {'Consulting':'#6C68D6','Pulse':'#B1A7DA','Cross-Practice':'#F47381'};
  const sentTotal = dOut.reduce((a,d)=>a+d.total,0);
  const deptTip = d => tipHTML(`${d.dept} — ${d.total} proposal${d.total===1?'':'s'} sent in ${focus}`, [['Share of all proposals', (sentTotal?Math.round(d.total/sentTotal*100):0)+'%'],['Commissioned (won)', d.won],['Lost', d.lost],['Still pending', d.pending],['Volume hit rate', d.vol==null?'not enough proposals':d.vol+'%'],['Value hit rate', d.val==null?'not enough proposals':d.val+'%'],['£ won of £ sent', fmtMoney(d.wonVal)+' of '+fmtMoney(d.sentVal)]], (d.dept==='Cross-Practice' ? 'Cross-Practice = proposals delivered jointly by Consulting and Pulse. ' : '')+'Hit rate = commissioned ÷ all sent; needs '+HIT_MIN_SENT+'+ proposals.');
  const sentPie = pieBlock(dOut.map(d=>({label:d.dept, drill:{title:d.dept+' proposals in '+focus, serviceLine:d.dept, year:focus}, value:d.total, color:DEPT_COLORS[d.dept], tipHtml:deptTip(d)})), {size:180, donut:0.5, center:String(sentTotal), centerSub:'proposals'});
  const outcomeRows = `<div style="display:flex;flex-direction:column;gap:16px;">${dOut.map(d=>{
    const t = Math.max(d.total,1);
    return `<div data-tip="${esc(deptTip(d))}" ${drillAttr({title:d.dept+' proposals in '+focus, serviceLine:d.dept, year:focus})}><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px;"><span style="color:var(--text-1);font-weight:600;">${d.dept}</span><span style="color:var(--text-3);">${d.total} sent · ${d.vol==null?'—':d.vol+'%'} by number · ${d.val==null?'—':d.val+'%'} by value</span></div>
    <div style="display:flex;height:20px;border-radius:10px;overflow:hidden;background:var(--panel-3);">
      <div style="width:${d.won/t*100}%;background:#4FC98A;" ${tipAttr(d.dept+' — won', [['Won', d.won+' of '+d.total],['Share of this department', Math.round(d.won/t*100)+'%']], 'Commissioned proposals.')}></div><div style="width:${d.lost/t*100}%;background:#ED2429;" ${tipAttr(d.dept+' — lost', [['Lost', d.lost+' of '+d.total],['Share of this department', Math.round(d.lost/t*100)+'%']], 'Proposals the client declined.')}></div><div style="width:${d.pending/t*100}%;background:#8189AC;" ${tipAttr(d.dept+' — pending', [['Pending', d.pending+' of '+d.total],['Share of this department', Math.round(d.pending/t*100)+'%']], 'Still waiting for a decision.')}></div></div>
    <div style="display:flex;gap:14px;font-size:10.5px;color:var(--text-3);margin-top:4px;"><span style="color:#4FC98A;">${d.won} won</span><span style="color:#F47381;">${d.lost} lost</span><span>${d.pending} pending</span></div></div>`;
  }).join('')}</div>`;
  const yrs = hr.map(y=>y.year), yv = yrs.map(deptWonByYear);
  const revBars = svgBarChart({labels:yrs.map(String), series:[{name:'Consulting',color:'#6C68D6',values:yv.map(v=>v.consulting)},{name:'Pulse',color:'#B1A7DA',values:yv.map(v=>v.pulse)}], yFmt:fmtMoney, valFmt:fmtMoney, w:540, h:250, mL:60, drillFn:(si,i)=>({title:'Won in '+yrs[i], year:yrs[i], stage:'Won'}),
    tipFn:(si,i)=>{ const v=yv[i], val=si===0?v.consulting:v.pulse, tot=(v.consulting||0)+(v.pulse||0); return tipHTML(`${yrs[i]} — ${si===0?'Consulting':'Pulse'} ${fmtMoney(val)}`, [['Share of the year', (tot?Math.round(val/tot*100):0)+'%'],['Total won revenue', fmtMoney(tot)],['Source', v.official?'Official year-end total':'Calculated from won deals']], v.official?'Closed years use the official totals from the year-end sheet.':'Open year: won deals split between departments using the amounts on each deal, plus manual inputs.'); }});
  const hitDept = svgBarChart({labels:dOut.map(d=>d.dept), series:[{name:'Volume hit rate',color:'#6C68D6',values:dOut.map(d=>d.vol)},{name:'Value hit rate',color:'#B1A7DA',values:dOut.map(d=>d.val)}], yMax:100, yFmt:pct, valFmt:pct, w:540, h:250, mL:44, drillFn:(si,i)=>({title:dOut[i].dept+' proposals in '+focus, serviceLine:dOut[i].dept, year:focus}),
    tipFn:(si,i)=>{ const d=dOut[i], a=dAll[i], isVol=si===0, v=isVol?d.vol:d.val, av=isVol?a.vol:a.val; return tipHTML(`${d.dept} ${isVol?'volume':'value'} hit rate — ${v==null?'n/a':v+'%'} (${focus})`, (isVol ? [['Proposals sent', d.total],['Commissioned (won)', d.won]] : [['£ sent', fmtMoney(d.sentVal)],['£ commissioned', fmtMoney(d.wonVal)]]).concat([['All years', av==null?'n/a':av+'%']]), 'Hit rate = commissioned ÷ all sent. Shown once a department has '+HIT_MIN_SENT+'+ proposals.'); }});
  const anyOfficial = hr.some(y=>officialActuals(y.year));

  // ---- 4. seasonality
  const season = seasonalityData(mode), qs = seasonalityData('quarter');
  const peak = season.slice().sort((a,b)=>b.avgWon-a.avgWon)[0];
  const bestRate = season.filter(s=>s.sent>=5 && s.hitRate!=null).sort((a,b)=>b.hitRate-a.hitRate)[0];
  const seasonNote = peak ? `Strongest ${mode==='quarter'?'quarter':'month'} by average won value: <b style="color:var(--text-1);">${peak.label}</b> (${fmtMoney(peak.avgWon)})${bestRate?` · Best volume hit rate: <b style="color:var(--text-1);">${bestRate.label}</b> (${bestRate.hitRate}%)`:''}.` : '';
  const combo = svgCombo({labels:season.map(s=>s.label), bars:season.map(s=>s.avgWon), line:season.map(s=>s.hitRate), line2:season.map(s=>s.hitRateVal), years:season.map(s=>s.years), counts:season, w:700, h:290, drillFn:i=>Object.assign({title:`Proposals in ${season[i].label}, all years`}, mode==='quarter'?{quarter:i+1}:{month:i+1})});
  const qTotal = qs.reduce((a,q)=>a+q.avgWon,0);
  const quarterPie = pieBlock(qs.map((q,i)=>({label:q.label, drill:{title:`Won in ${q.label}, all years`, quarter:i+1, stage:'Won'}, value:q.avgWon, color:['#6C68D6','#4FC98A','#F47381','#8B87E0'][i], tipHtml:tipHTML(`${q.label} — ${fmtMoney(q.avgWon)} average`, [['Share of the year\'s won value', (qTotal?Math.round(q.avgWon/qTotal*100):0)+'%'],['Years averaged', q.years],['Commissioned (all years)', q.won]], 'Average won value per year in this quarter, across every year on record. A part-finished year only counts quarters it has completed.')})), {size:190, donut:0.5, legendFmt:fmtMoney});

  return `
  ${kindSplitPanelHTML(focus)}
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Hit Rate Analysis</div><div class="panel-title-sm">Commissioned proposals ÷ all proposals sent — by number and by value, this year and back</div></div></div>
    <div style="display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:26px;align-items:start;">
      <div>${sub('Hit rate by year')}${hitBars}</div>
      <div>${sub(`Volume — ${focus} proposals`)}${pieTotal('Total volume', String(fh.sent), 'proposals sent', drillClick({title:'Proposals sent in '+focus, year:focus})+' '+tipAttr(`Total volume — ${fh.sent} proposals`, [['Won', fh.won],['Lost', fh.lost],['Pending', fh.pending]], `Every proposal sent in ${focus}, by number.`))}${outcomePie}</div>
      <div>${sub(`Value — ${focus} £ sent`)}${pieTotal('Total value', fmtMoney(fh.sentVal), 'sent', drillClick({title:'Proposals sent in '+focus, year:focus})+' '+tipAttr(`Total value — ${fmtMoney(fh.sentVal)}`, [['Won', fmtMoney(fh.wonVal)],['Lost', fmtMoney(fh.lostVal)],['Pending', fmtMoney(fh.pendingVal)]], `£ value of every proposal sent in ${focus}. Proposals priced only in dollars are not included.`))}${valuePie}</div>
    </div>
    <div class="section-note" style="margin:14px 0 0 0;"><b style="color:var(--text-1);">Volume hit rate</b> — number of proposals: ${fh.won} commissioned ÷ ${fh.sent} sent = ${fh.vol==null?'—':fh.vol+'%'}. <b style="color:var(--text-1);">Value hit rate</b> — financial value: ${fmtMoney(fh.wonVal)} ÷ ${fmtMoney(fh.sentVal)} sent = ${fh.val==null?'—':fh.val+'%'}. Pending proposals count as not won yet, so the most recent months look lower until clients answer. ${fh.usdOnly} ${focus} proposal${fh.usdOnly===1?'':'s'} priced only in dollars ${fh.usdOnly===1?'is':'are'} counted by number but left out of the value figures.</div>
    <div style="margin-top:24px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        ${sub(hitMetric==='rate'?'Volume hit rate by month — each year':'Value hit rate by month — each year')}
        <div style="display:flex;gap:8px;">
          <div class="chip ${hitMetric==='rate'?'active':''}" onclick="setAnalyticsHitMetric('rate')">Volume</div>
          <div class="chip ${hitMetric==='vrate'?'active':''}" onclick="setAnalyticsHitMetric('vrate')">Value</div>
        </div>
      </div>
      ${heatMapHTML(monthGrid(hitMetric),hitMetric)}
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Consulting vs. Pulse</div><div class="panel-title-sm">Analysis by department — ${focus}${anyOfficial?' · closed years use the official year-end totals':''}</div></div></div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:28px;align-items:start;">
      <div>${sub(`Won revenue split — ${focus}`)}${revPie}</div>
      <div>${sub(`Proposals sent by department — ${focus}`)}${sentPie}</div>
      <div>${sub(`Outcomes by department — ${focus}`)}${outcomeRows}</div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:26px;">
      <div>${sub('Won revenue by year')}${revBars}</div>
      <div>${sub(`Hit rate — ${focus}: by number vs. by value`)}${hitDept}</div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Seasonality Analysis</div><div class="panel-title-sm">When business lands — use it to pace next year's pipeline</div></div></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      ${sub(heatMetric==='value'?'Won value by month — heat map (from deal records, £ only)':'Proposals sent by month — heat map')}
      <div style="display:flex;gap:8px;">
        <div class="chip ${heatMetric==='value'?'active':''}" onclick="setAnalyticsHeatMetric('value')">Won value</div>
        <div class="chip ${heatMetric==='count'?'active':''}" onclick="setAnalyticsHeatMetric('count')">Proposals sent</div>
      </div>
    </div>
    ${heatMapHTML(monthGrid(heatMetric),heatMetric)}
    <div style="display:grid;grid-template-columns:2fr 1fr;gap:28px;margin-top:28px;align-items:start;">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          ${sub('Average won value (bars) · volume and value hit rate (lines)')}
          <div style="display:flex;gap:8px;">
            <div class="chip ${mode==='month'?'active':''}" onclick="setAnalyticsSeasonMode('month')">Monthly</div>
            <div class="chip ${mode==='quarter'?'active':''}" onclick="setAnalyticsSeasonMode('quarter')">Quarterly</div>
          </div>
        </div>
        ${combo}
      </div>
      <div>${sub('Share of won value by quarter')}${quarterPie}</div>
    </div>
    <div class="section-note" style="margin:14px 0 0 0;">${seasonNote} Averages only count months each year has actually reached, so a part-finished year never drags a month down.</div>
  </div>

  ${deptSeasonPanelHTML(sub)}

  <div class="panel">
    <div class="panel-head">
      <div><div class="panel-title">Country Analysis</div><div class="panel-title-sm">Where we sent proposals and where they convert — ${periodLabel}</div></div>
      <div style="display:flex;gap:8px;align-items:center;">
        <div class="chip ${exEgy?'active':''}" onclick="toggleAnalyticsExcludeEgypt()">Exclude Egypt</div>
        <select class="select" onchange="setAnalyticsCountryPeriod(this.value)">
          ${years.map(y=>`<option value="${y}" ${String(period)===String(y)?'selected':''}>${y}</option>`).join('')}
          <option value="All" ${period==='All'?'selected':''}>All years</option>
        </select>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1.15fr;gap:32px;align-items:start;">
      <div>${sub(`Proposals sent by country — ${periodLabel}`)}${countryPie}</div>
      <div>${sub(`Hit rate by country — ${periodLabel} · volume and value · grey = under 5 proposals`)}${countryBars}</div>
    </div>
  </div>`;
}

function groupWinRate(list, key){
  const groups = {};
  list.forEach(o=>{
    const k = o[key] || 'Unspecified';
    if(!groups[k]) groups[k] = {won:0,lost:0};
    if(o.stage==='Won') groups[k].won++; else if(o.stage==='Lost') groups[k].lost++;
  });
  return groups;
}
const chartGrid = () => currentTheme()==='light' ? 'rgba(26,26,46,0.08)' : 'rgba(255,255,255,0.07)';
const chartText = () => currentTheme()==='light' ? '#6B7090' : '#8189AC';
function baseChartOptions(extra){
  return Object.assign({
    responsive:true, maintainAspectRatio:false,
    plugins:{ legend:{labels:{color:chartText(), font:{size:11}}} },
    scales:{
      x:{ grid:{color:chartGrid()}, ticks:{color:chartText(), font:{size:10.5}} },
      y:{ grid:{color:chartGrid()}, ticks:{color:chartText(), font:{size:10.5}}, beginAtZero:true }
    }
  }, extra||{});
}
function destroyChart(key){ if(state.charts[key]){ state.charts[key].destroy(); delete state.charts[key]; } }

function mountAnalyticsCharts(){ /* Analytics is drawn as built-in SVG/HTML — nothing to mount */ }
