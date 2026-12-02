/* ---------- Derived metrics ---------- */
function CURRENT_YEAR(){ return state.activeYear; }
function yearOf(dateStr){ if(!dateStr) return null; const y = parseInt(String(dateStr).slice(0,4),10); return isNaN(y)?null:y; }
// A manual input is either a one-off amount, or a monthly retainer: {kind:'retainer', monthly, start:'YYYY-MM', end:'YYYY-MM', earnedOnly}
function retainerMonths(m){
  const out = []; if(!m.start || !m.end) return out;
  let [y,mo] = m.start.split('-').map(Number); const [ey,em] = m.end.split('-').map(Number);
  while((y<ey || (y===ey && mo<=em)) && out.length<240){ out.push(`${y}-${String(mo).padStart(2,'0')}`); mo++; if(mo>12){ mo=1; y++; } }
  return out;
}
function manualAmount(m, year){            // £ of this input that counts toward `year`
  if(m.kind==='retainer'){
    const nowYM = new Date().toISOString().slice(0,7);
    return retainerMonths(m).filter(ym=>yearOf(ym)===year && (!m.earnedOnly || ym<=nowYM)).length * (Number(m.monthly)||0);
  }
  return yearOf(m.date)===year ? (Number(m.value)||0) : 0;
}
function manualTouchesYear(m, year){
  return m.kind==='retainer' ? retainerMonths(m).some(ym=>yearOf(ym)===year) : yearOf(m.date)===year;
}
function manualYearTotal(year, serviceLine){
  return (state.manualInputs||[]).filter(m=>!serviceLine || m.serviceLine===serviceLine).reduce((s,m)=>s+manualAmount(m,year),0);
}
function currentYearManualInputs(){
  return (state.manualInputs||[]).filter(m=>manualTouchesYear(m, CURRENT_YEAR()));
}
function manualInputsTotal(serviceLine){ return manualYearTotal(CURRENT_YEAR(), serviceLine); }
function yearDefaultDate(){
  const y = CURRENT_YEAR(), now = new Date(), ty = now.getFullYear();
  return y===ty ? now.toISOString().slice(0,10) : (y>ty ? `${y}-01-01` : `${y}-12-31`);
}
function oppYear(o){ return yearOf(o.expectedCloseDate) || yearOf(o.createdDate); }
function propYear(p){ return yearOf(p.submittedDate); }
function currentYearOpps(){ return state.opportunities.filter(o=>oppYear(o)===CURRENT_YEAR()); }
function currentYearProps(){ return state.proposals.filter(p=>propYear(p)===CURRENT_YEAR()); }
function yearsAvailable(){
  const set = new Set();
  state.opportunities.forEach(o=>{ const y=oppYear(o); if(y && y!==CURRENT_YEAR()) set.add(y); });
  return Array.from(set).sort((a,b)=>b-a);
}
function openOpps(){ return currentYearOpps().filter(o=>OPEN_STAGES.includes(o.stage)); }
function wonOpps(){ return currentYearOpps().filter(o=>o.stage==='Won'); }
function lostOpps(){ return currentYearOpps().filter(o=>o.stage==='Lost'); }
function hasDeptSplit(o){ return (Number(o.consultingSplitValue)||0)>0 || (Number(o.pulseSplitValue)||0)>0; }
function deptContribution(o){
  if(hasDeptSplit(o)){
    return {consulting:Number(o.consultingSplitValue)||0, pulse:Number(o.pulseSplitValue)||0};
  }
  if(o.serviceLine==='Consulting') return {consulting:Number(o.value)||0, pulse:0};
  if(o.serviceLine==='Pulse') return {consulting:0, pulse:Number(o.value)||0};
  return {consulting:0, pulse:0};
}
// A commissioned project's fee can be phased across quarters (and years): o.phasing = [{year, q, pct}] summing to 100.
// Revenue (targets, department totals, reports) counts each part in the period it is earned; the proposal itself stays in its original year.
function isPhased(o){ return !isRetainer(o) && !!(o.phasing && o.phasing.length); }
// A retainer client: o.kind='retainer', o.retainerStart / o.retainerEnd as 'YYYY-MM', o.value = the total contract value.
// The total is spread equally over every month from start to end (both included), and each month's
// share counts toward the year it falls in. For the hit rate and totals it counts once, in its start year.
const RETAINER_MONTH_RE = /^\d{4}-\d{2}/;
function isRetainer(o){ return !!o && o.kind==='retainer' && RETAINER_MONTH_RE.test(o.retainerStart||'') && RETAINER_MONTH_RE.test(o.retainerEnd||''); }
function oppKind(o){ return isRetainer(o) ? 'retainer' : 'proposal'; }
function retainerMonthList(o){ return isRetainer(o) ? retainerMonths({start:o.retainerStart.slice(0,7), end:o.retainerEnd.slice(0,7)}) : []; }
function retainerMonthly(o){ const n = retainerMonthList(o).length; return n ? (Number(o.value)||0)/n : 0; }
// Month-by-month amounts: equal parts of the total, unless someone adjusted them by hand
// (o.retainerManual with o.retainerAmounts = {'YYYY-MM': amount}; the total is then their sum).
function isRetainerManual(o){ return isRetainer(o) && !!o.retainerManual && !!o.retainerAmounts; }
function retainerSchedule(o){
  const months = retainerMonthList(o);
  if(!months.length) return [];
  if(isRetainerManual(o)) return months.map(ym=>({ym, amount:Number(o.retainerAmounts[ym])||0}));
  const v = Number(o.value)||0;
  return months.map(ym=>({ym, amount:v/months.length}));
}
function retainerByYear(o){ const out = {}; retainerSchedule(o).forEach(p=>{ const y = yearOf(p.ym); out[y] = (out[y]||0) + p.amount; }); return out; }
function fmtMonthYear(ym){ const [y,m] = String(ym||'').split('-').map(Number); return (y && m) ? `${MONTH_LABELS[m-1]} ${y}` : '—'; }
function retainerLabel(o){ const n = retainerMonthList(o).length; return `${fmtMonthYear(o.retainerStart)} to ${fmtMonthYear(o.retainerEnd)} · ${n} month${n===1?'':'s'} · ${isRetainerManual(o)?'about '+fmtMoney(retainerMonthly(o))+' a month on average, adjusted by month':fmtMoney(retainerMonthly(o))+' a month'}`; }
function quarterMonths(y,q){ return [0,1,2].map(i=>`${y}-${String((q-1)*3+i+1).padStart(2,'0')}`); }
function oppMonthParts(o){
  const v = Number(o.value)||0;
  if(isRetainer(o)){
    const sched = retainerSchedule(o);
    if(sched.length) return sched;
  }
  if(isPhased(o)){
    const out = [];
    o.phasing.forEach(p=>{ const amt = v*(Number(p.pct)||0)/100; quarterMonths(p.year,p.q).forEach(ym=>out.push({ym, amount:amt/3})); });
    return out;
  }
  const d = o.expectedCloseDate || o.createdDate || '';
  return [{ym:d.slice(0,7), amount:v}];
}
function oppValueInYear(o, y){ return oppMonthParts(o).filter(p=>yearOf(p.ym)===y).reduce((s,p)=>s+p.amount,0); }
function oppValueInMonths(o, y, m0, m1){
  return oppMonthParts(o).filter(p=>{ const mm = parseInt(p.ym.slice(5,7),10); return yearOf(p.ym)===y && mm>=m0 && mm<=m1; }).reduce((s,p)=>s+p.amount,0);
}
function wonRevenueOpps(y){   // commissioned deals with the share of their fee that counts in year y
  return state.opportunities.filter(o=>o.stage==='Won').map(o=>{ const v = Number(o.value)||0, val = oppValueInYear(o,y); return {o, value:val, frac: v ? val/v : 0}; }).filter(x=>x.value>0);
}
function phasingLabel(o){ return isPhased(o) ? o.phasing.map(p=>`Q${p.q} ${p.year} ${Math.round(p.pct*10)/10}%`).join(' · ') : ''; }
function phaseBadge(o){
  if(isRetainer(o)){
    const n = retainerMonthList(o).length, manual = isRetainerManual(o);
    return ` <span class="role-tag retainer-tag" ${tipAttr('Retainer client', [['Runs', `${fmtMonthYear(o.retainerStart)} to ${fmtMonthYear(o.retainerEnd)}`],['Months', n],[manual?'Average month':'Each month', fmtMoney(retainerMonthly(o))]].concat(Object.entries(retainerByYear(o)).map(([y,v])=>[`Counts in ${y}`, fmtMoney(v)])), manual ? 'The monthly amounts were adjusted by hand; the total is their sum.' : 'The total contract value is split equally across the months of the contract.')}>↻ retainer</span>`;
  }
  if(!isPhased(o)) return '';
  const v = Number(o.value)||0;
  return ` <span class="role-tag" ${tipAttr('Fee split across periods', o.phasing.map(p=>[`Q${p.q} ${p.year}`, `${Math.round(p.pct*10)/10}% · ${fmtMoney(v*p.pct/100)}`]), 'Each part counts toward the target of the period it falls in.')}>⇄ split</span>`;
}
function totalPipelineValue(){ return openOpps().reduce((s,o)=>s+(Number(o.value)||0),0); }
function weightedPipelineValue(){ return openOpps().reduce((s,o)=>s+(Number(o.value)||0)*((Number(o.probability)||STAGE_PROB[o.stage]||0)/100),0); }
// Hit rate = commissioned proposals ÷ ALL proposals sent. Two views of it:
//   volume — by number of proposals;  value — by £ value (dollar-priced proposals have no £ value, so they count in volume only)
const HIT_MIN_SENT = 3;   // smaller slices (a month, a department...) need this many proposals before a % is shown
function hitStats(list){
  const won = list.filter(o=>o.stage==='Won'), lost = list.filter(o=>o.stage==='Lost');
  const v = o => Number(o.value)||0;
  const sentVal = list.reduce((s,o)=>s+v(o),0), wonVal = won.reduce((s,o)=>s+v(o),0), lostVal = lost.reduce((s,o)=>s+v(o),0);
  return { sent:list.length, won:won.length, lost:lost.length, pending:list.length-won.length-lost.length,
           sentVal, wonVal, lostVal, pendingVal:sentVal-wonVal-lostVal, usdOnly:list.filter(o=>!v(o) && Number(o.valueUSD)).length,
           vol: list.length ? Math.round(won.length/list.length*100) : null,
           val: sentVal ? Math.round(wonVal/sentVal*100) : null };
}
function winRate(){ return hitStats(currentYearOpps()).vol; }
function pendingProposalsList(){
  return currentYearProps().filter(p=>p.outcome==='Submitted');
}
function highPotentialPending(){
  return pendingProposalsList().filter(p=>{
    const opp = state.opportunities.find(o=>o.id===p.opportunityId);
    const val = opp ? (Number(opp.value)||0) : 0;
    return val >= (state.highPotentialThreshold||1000000);
  });
}
function proposalsDueSoon(days=7){
  return openOpps().filter(o=>{ const d=daysUntil(o.expectedCloseDate); return d!==null && d>=0 && d<=days; });
}
function overdueOrAtRisk(){
  return openOpps().filter(o=>{ const d=daysUntil(o.expectedCloseDate); return d!==null && d<0; });
}
function teamLoad(memberName){
  return openOpps().filter(o=>o.owner===memberName).length;
}
function owners(){
  const set = new Set();
  state.opportunities.forEach(o=>{ if(o.owner) set.add(o.owner); });
  state.team.forEach(t=>{ if(t.name) set.add(t.name); });
  return Array.from(set).sort();
}
function allTags(){
  const set = new Set();
  state.proposals.forEach(p=>(p.tags||[]).forEach(t=>set.add(t)));
  return Array.from(set).sort();
}
const CORE_TEAM = ['Mostafa Serag','Youssef Ottuzbir','Hazem Hamdy','Roshan Hassan'];
function availability(t){
  const load = teamLoad(t.name);
  const cap = Number(t.capacity)||5;
  return Math.max(0, cap - load);
}
function bestAvailableOwner(){
  if(!state.team.length) return null;
  return state.team.slice().sort((a,b)=> availability(b)-availability(a))[0];
}
