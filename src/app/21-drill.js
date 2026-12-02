/* ===================== DRILL-DOWN: every number opens the proposals behind it ===================== */
// A spec is a plain object of filters, so it can sit in an onclick attribute and in the page address:
//   {title, year, years:[..], stage:'Won'|'Lost'|'Submitted'|'decided', sector, owner, client, serviceLine,
//    country ('EGY', or '!EGY' for everything outside Egypt), month (1-12), quarter (1-4), minValue,
//    kind ('proposal' or 'retainer'), ids:[..]}
function drillMatch(o, s){
  if(s.ids) return s.ids.includes(o.id);
  if(s.year!=null && oppYear(o)!==Number(s.year)) return false;
  if(s.years && !s.years.map(Number).includes(oppYear(o))) return false;
  if(s.stage){
    if(s.stage==='decided'){ if(o.stage!=='Won' && o.stage!=='Lost') return false; }
    else if(o.stage!==s.stage) return false;
  }
  if(s.sector!=null && (o.sector||'Other')!==s.sector) return false;
  if(s.owner!=null && (o.owner||'')!==s.owner) return false;
  if(s.client!=null && (o.client||'').trim().toLowerCase()!==String(s.client).trim().toLowerCase()) return false;
  if(s.serviceLine!=null && (o.serviceLine||'')!==s.serviceLine) return false;
  if(s.country!=null){
    const c = o.country||'EGY';
    if(String(s.country).startsWith('!') ? c===s.country.slice(1) : c!==s.country) return false;
  }
  if(s.month!=null && oppMonth(o)!==Number(s.month)) return false;
  if(s.quarter!=null && Math.ceil((oppMonth(o)||0)/3)!==Number(s.quarter)) return false;
  if(s.kind!=null && oppKind(o)!==s.kind) return false;
  if(s.minValue!=null && (Number(o.value)||0)<Number(s.minValue)) return false;
  return true;
}
function drillList(spec){ return state.opportunities.filter(o=>drillMatch(o, spec||{})); }
// onclick for any element that should open the list behind it. Also keyboard-reachable.
function drillAttr(spec){
  return `class="drill" role="button" tabindex="0" onclick="event.stopPropagation();drill(${esc(JSON.stringify(spec))})" onkeydown="if(event.key==='Enter'){event.stopPropagation();drill(${esc(JSON.stringify(spec))})}"`;
}
// For SVG marks and table rows that already carry a class.
function drillClick(spec){ return spec ? `data-drill="1" onclick="event.stopPropagation();drill(${esc(JSON.stringify(spec))})"` : ''; }
function drillLink(text, spec){ return `<a class="drill-link" href="javascript:void 0" onclick="event.stopPropagation();drill(${esc(JSON.stringify(spec))})">${esc(text)}</a>`; }
function clientLink(client){ return client ? drillLink(client, {title:'All proposals for '+client, client}) : '—'; }
function ownerLink(owner){ return owner ? drillLink(owner, {title:'Proposals owned by '+owner, owner}) : 'Unassigned'; }

const DRILL_SORTS = {value:'Value', date:'Date', client:'Client', stage:'Stage'};
function drill(spec, sort){
  if(window.hideChartTip) hideChartTip();
  state.drillSpec = spec;
  state.drillSort = sort || state.drillSort || 'value';
  const list = drillList(spec);
  const by = state.drillSort;
  const cmp = {
    value:(a,b)=>(Number(b.value)||0)-(Number(a.value)||0),
    date:(a,b)=>String(b.expectedCloseDate||b.createdDate||'').localeCompare(String(a.expectedCloseDate||a.createdDate||'')),
    client:(a,b)=>(a.client||'').localeCompare(b.client||''),
    stage:(a,b)=>(a.stage||'').localeCompare(b.stage||'')
  }[by] || (()=>0);
  list.sort(cmp);
  const hs = hitStats(list);
  const years = [...new Set(list.map(oppYear).filter(Boolean))].sort();
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeDrill()">
    <div class="modal drill-modal" role="dialog" aria-labelledby="drill-title">
      <div class="modal-head">
        <div><div class="modal-title" id="drill-title">${esc(spec.title||'Proposals')}</div>
        <div style="font-size:12px;color:var(--text-3);margin-top:3px;">${list.length} proposal${list.length===1?'':'s'}${years.length?' · '+(years.length>1?years[0]+'–'+years[years.length-1]:years[0]):''}</div></div>
        <div class="close-x" onclick="closeDrill()">${ICONS.x}</div>
      </div>
      <div class="modal-body">
        <div class="drill-kpis">
          <div><span>Sent</span><b>${hs.sent}</b><em>${fmtMoney(hs.sentVal)}</em></div>
          <div><span>Won</span><b style="color:var(--teal)">${hs.won}</b><em>${fmtMoney(hs.wonVal)}</em></div>
          <div><span>Lost</span><b style="color:var(--brick)">${hs.lost}</b><em>${fmtMoney(hs.lostVal)}</em></div>
          <div><span>Pending</span><b>${hs.pending}</b><em>${fmtMoney(hs.pendingVal)}</em></div>
          <div><span>Hit rate</span><b>${hs.vol==null?'—':hs.vol+'%'}</b><em>${hs.val==null?'':'by value '+hs.val+'%'}</em></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin:14px 0 8px;">
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;"><span style="font-size:11.5px;color:var(--text-3);">Sort by</span>${Object.entries(DRILL_SORTS).map(([k,l])=>`<div class="chip ${by===k?'active':''}" onclick="drill(state.drillSpec,'${k}')">${l}</div>`).join('')}</div>
          <button class="btn btn-ghost btn-sm" onclick="exportDrillExcel()" ${list.length?'':'disabled'}>Export to Excel</button>
        </div>
        ${list.length ? `<div class="table-wrap"><table class="drill-table"><thead><tr><th>Proposal</th><th>Client</th><th>Owner</th><th>Sector</th><th>Stage</th><th>Value</th><th>Date</th></tr></thead><tbody>
          ${list.map(o=>`<tr class="row" onclick="openOppDrawer('${o.id}', true)">
            <td><b>${esc(o.name)}</b></td><td>${esc(o.client||'—')}</td><td>${esc(o.owner||'—')}</td><td>${esc(o.sector||'Other')}</td>
            <td>${stagePill(o.stage)}</td><td style="font-family:var(--font-mono);white-space:nowrap;">${fmtOppValue(o)}${phaseBadge(o)}</td><td style="white-space:nowrap;">${fmtDate(o.expectedCloseDate||o.createdDate)}</td></tr>`).join('')}
        </tbody></table></div>` : `<div class="empty" style="padding:24px 10px;"><div class="empty-sub">No proposals match.</div></div>`}
      </div>
    </div>
  </div>`;
}
function closeDrill(){ state.drillSpec = null; closeModal(); }
function drillBack(){ if(state.drillSpec) drill(state.drillSpec); else closeDrawer(); }
function exportDrillExcel(){
  const spec = state.drillSpec; if(!spec) return;
  const rows = drillList(spec).map(o=>({Proposal:o.name, Client:o.client||'', Owner:o.owner||'', Sector:o.sector||'Other',
    Type:isRetainer(o)?'Retainer':'Proposal', Department:o.serviceLine||'', Stage:o.stage, 'Value (EGP)':Number(o.value)||0, 'Value ($)':Number(o.valueUSD)||0,
    Date:o.expectedCloseDate||o.createdDate||'', 'Retainer start':isRetainer(o)?o.retainerStart:'', 'Retainer end':isRetainer(o)?o.retainerEnd:'',
    'Per month (EGP)':isRetainer(o)?Math.round(retainerMonthly(o)):'', Country:o.country||'', Notes:o.notes||''}));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Proposals');
  const out = XLSX.write(wb, {bookType:'xlsx', type:'array'});
  const name = String(spec.title||'Proposals').replace(/[^A-Za-z0-9 _-]+/g,'').trim().replace(/\s+/g,'_').slice(0,60) || 'Proposals';
  bdosSaveFile(`BDOS_${name}.xlsx`, new Blob([out], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
}
// BD meetings whose items mention this proposal (by id, or by name and client).
function meetingsMentioning(o){
  return (state.meetings||[]).filter(m=>(m.items||[]).some(it=>it.oppId===o.id ||
    (it.name && o.name && String(it.name).trim().toLowerCase()===String(o.name).trim().toLowerCase()))
  ).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
}
function openMeetingFromDrawer(id){
  document.body.classList.remove('nav-open');
  state.view = 'meetings'; state.meetingId = id; state.search = '';
  render(); window.scrollTo(0,0);
}

/* ---------- Proposals vs. retainers ---------- */
// Sent, won and hit rate count each record once, in its start year. "Counts in <year>" is revenue:
// for retainers, the months of the contract that fall in that year, whenever it started.
function kindSplitStats(year){
  const earned = wonRevenueOpps(year);
  return ['proposal','retainer'].map(kind=>{
    const list = state.opportunities.filter(o=>oppYear(o)===year && oppKind(o)===kind);
    const rev = earned.filter(x=>oppKind(x.o)===kind);
    return {kind, list, hs:hitStats(list), revenue:rev.reduce((s,x)=>s+x.value,0), revIds:rev.map(x=>x.o.id)};
  });
}
function kindSplitPanelHTML(year){
  const [p, r] = kindSplitStats(year);
  const all = hitStats(p.list.concat(r.list)), revAll = p.revenue + r.revenue;
  const name = {proposal:'Proposals', retainer:'Retainers'};
  const cell = (txt, spec) => `<td ${spec?drillClick(spec):''} style="font-family:var(--font-mono);white-space:nowrap;">${txt}</td>`;
  const spec = (kind, extra, title) => Object.assign({title, year}, kind?{kind}:{}, extra||{});
  const row = (label, f, specFor) => `<tr><td style="color:var(--text-2);">${label}</td>${[p,r].map(k=>cell(f(k.hs,k), specFor(k.kind, k))).join('')}${cell(f(all,{revenue:revAll, revIds:p.revIds.concat(r.revIds)}), specFor(null, {revIds:p.revIds.concat(r.revIds)}))}</tr>`;
  const pct = v => v==null ? '—' : v+'%';
  const share = revAll ? Math.round(p.revenue/revAll*100) : 0;
  return `
  <div class="panel kind-split">
    <div class="panel-head"><div><div class="panel-title">Proposals vs. Retainers</div><div class="panel-title-sm">${year} · both count in the hit rate and the totals</div></div>
      ${canEdit()?`<button class="btn btn-ghost btn-sm" onclick="setView('pipeline');openOppModal(null,null,null,'retainer')">↻ Add retainer</button>`:''}</div>
    <div class="table-wrap"><table class="kind-split-table">
      <thead><tr><th></th><th>Proposals</th><th>Retainers</th><th>Total</th></tr></thead>
      <tbody>
        ${row('Sent', h=>h.sent, k=>spec(k, null, `${k?name[k]:'Proposals and retainers'} in ${year}`))}
        ${row('Value sent', h=>fmtMoney(h.sentVal), k=>spec(k, null, `${k?name[k]:'Proposals and retainers'} in ${year}`))}
        ${row('Won', h=>h.won, k=>spec(k, {stage:'Won'}, `${k?name[k]:'Proposals and retainers'} won in ${year}`))}
        ${row('Won value', h=>fmtMoney(h.wonVal), k=>spec(k, {stage:'Won'}, `${k?name[k]:'Proposals and retainers'} won in ${year}`))}
        ${row('Hit rate (number / value)', h=>`${pct(h.vol)} / ${pct(h.val)}`, k=>spec(k, {stage:'decided'}, `${k?name[k]:'Proposals and retainers'} decided in ${year}`))}
        ${row(`Revenue counting in ${year}`, (h,k)=>fmtMoney(k.revenue), (kind,k)=>({title:`${kind?name[kind]:'Revenue'} counting in ${year}`, ids:k.revIds}))}
      </tbody>
    </table></div>
    <div class="kind-split-bar" ${tipAttr(`Revenue counting in ${year}`, [['Proposals', fmtMoney(p.revenue)+' ('+share+'%)'],['Retainers', fmtMoney(r.revenue)+' ('+(revAll?100-share:0)+'%)']], 'Retainers count the months of the contract that fall in this year.')}>
      <div style="width:${revAll?share:50}%;background:#6C68D6;"></div><div style="width:${revAll?100-share:50}%;background:#4FC98A;"></div>
    </div>
    <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-3);margin-top:5px;"><span>Proposals ${revAll?share+'%':'—'}</span><span>Retainers ${revAll?(100-share)+'%':'—'}</span></div>
  </div>`;
}
