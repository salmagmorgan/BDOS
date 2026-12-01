/* ===================== COPILOT — knowledge ===================== */
const CP_PAGES = {
  dashboard:{name:'Executive Center', tips:['See the year at a glance: won vs. target, hit rate (volume / value) and proposals sent.','Click the Total, Consulting or Pulse target rows to see exactly which deals and inputs make them up.','Use “Manual Input” for revenue that isn’t a proposal — a one-off amount or a monthly retainer.'], chips:['How are we doing this year?','What is our hit rate?','How do I add a manual input?']},
  pipeline:{name:'Opportunity Pipeline', tips:['Every proposal for the year you’re viewing, newest first. Change a stage right in the table.','“New Proposal” (top right) adds one. Click any row to open its details, fee phasing and department split.','Use the filters to narrow by stage, sector, department, owner or potential.'], chips:['How do I add a proposal?','How do I mark a proposal as won?','How do I split a fee across quarters?']},
  prep:{name:'Proposals to Prepare & Submit', tips:['Track proposals you’re still writing. “Submit →” moves one into the pipeline and the library.','The “needs an owner” list shows submitted proposals nobody valid is assigned to.'], chips:['How do I submit a proposal?','Which proposals need an owner?']},
  library:{name:'Proposal Library', tips:['Every proposal ever logged, grouped by year, with its fee. Open one to edit fees or download its PDF.','“Log Proposal” adds a library-only record.'], chips:['How do I edit a fee?','How do I attach a PDF?']},
  team:{name:'BD Calibers', tips:['Your team: proposals handled and current workload. Click a person to edit or remove them.','Core vs. supporting is just a tier — set it when you add someone.'], chips:['How do I add a team member?','Who is the busiest?']},
  historical:{name:'Historical Business', tips:['Past years: official totals, hit rate and the proposals behind them.','Pick a year at the top; use the search bar to find a specific deal.'], chips:['How do I see 2025?','What is the official total?']},
  contacts:{name:'Contacts', tips:['Your client contacts, searchable by company, industry or notes. “Add Contact” creates one.'], chips:['How do I add a contact?']},
  forecast:{name:'Pipeline Forecast', tips:['Open proposals rolled up by quarter, plain and probability-weighted.','“Plan next year’s target” (lower down) suggests a target with department split and quarterly phasing.'], chips:['How do I plan next year’s target?','What is weighted value?']},
  initiatives:{name:'BD Initiatives', tips:['Campaigns outside the direct pipeline, each with an owner and a supporting member.'], chips:['How do I add an initiative?']},
  analytics:{name:'Performance & Analytics', tips:['Hit rate (by number and by value), department, seasonality and country analysis.','Hover any bar, slice or heat-map cell for the numbers behind it.'], chips:['What is volume vs. value hit rate?','When do we win the most?']},
  reports:{name:'Reports Center', tips:['Generate a 1-pager, QBR, half-year review, operating plan or full-year analysis.','Review the preview, edit anything, then export to PDF or PowerPoint. Every report is saved in Data Management.'], chips:['How do I create a QBR?','How do I export a report?']},
  settings:{name:'Settings', tips:['Set the high-potential threshold, and (optionally) connect Copilot to an AI model.'], chips:['How do I turn on AI answers?']},
  datamgmt:{name:'Data Management', tips:['Import a year of data from Excel, export everything as JSON, and open the report library.'], chips:['How do I import a year from Excel?','How do I back up my data?']},
  audit:{name:'Audit Trail', tips:['Every change with who made it and when. Filter by person or search the text.'], chips:['Who changed things recently?']}
};
const CP_KB = [
 {id:'start', t:'Getting started — I’m new', kw:'new start begin first where onboarding beginner how to use help what do i do getting started basics overview', a:`<div class="cp-h">Welcome — here’s the 5-minute version</div><ol>
  <li><b>Tell the app who you are</b> when it opens (your name + Editor or Viewer). Everything you change is logged under your name.</li>
  <li><b>Pick the year</b> with the 📅 button at the top — every tab follows it.</li>
  <li><b>Executive Center</b> shows how the year is going against the target.</li>
  <li><b>Add proposals</b> in <i>Opportunity Pipeline → New Proposal</i> (or draft them in <i>Proposals to Prepare & Submit</i> and press Submit).</li>
  <li><b>Update the stage</b> when a client answers: Submitted → Commissioned (won) or Lost.</li>
  <li><b>Check Performance & Analytics</b> and create reports in <i>Reports Center</i>.</li></ol><div class="cp-note">Tip: the search bar at the top finds any proposal, client, sector or person, and hovering any number explains it.</div>`, acts:['tour','go_dashboard','go_pipeline']},
 {id:'roles', t:'Editor vs. Viewer', kw:'editor viewer role read only view only permission cant edit cannot edit locked switch role', a:`<b>Editors</b> can add, change and delete things. <b>Viewers</b> can browse, search, filter and export but can’t change anything.<ol><li>Click your name at the top right.</li><li>Choose your name and Editor or Viewer, then Switch.</li></ol><div class="cp-note">It’s a team convention, not a security login — anyone with the file can switch.</div>`, acts:['switch_user']},
 {id:'year', t:'Switching years', kw:'year switch change show view 2025 2024 2026 2027 past year picker', a:`Click the <b>📅 year</b> button at the top of any tab and pick a year. Every year-based tab (Executive Center, Pipeline, Forecast, Library, Analytics…) switches to it. Past years show a pink “past year” tag.`, acts:[]},
 {id:'newyear', t:'Closing a year & starting the next', kw:'close year end of year start new year 2027 new sheets next year rollover open', a:`<ol><li>Click the <b>📅 year</b> button → <b>＋ Start 2027</b>.</li><li>Check the suggested target (from the Pipeline Forecast planner) and edit if needed.</li><li>In <b>Ongoing projects</b>, press <b>Split…</b> on any project that carries over, and say how much of its fee counts in Q4 and how much in Q1 of the new year.</li><li>Press <b>Start 2027</b> — the tabs switch to empty 2027 sheets. 2026 stays untouched.</li></ol><div class="cp-note">Proposals still pending from the old year stay in that year; set a new-year expected close date on any you win later.</div>`, acts:['start_year','plan_target'], edit:true},
 {id:'addprop', t:'Adding a proposal', kw:'add new proposal opportunity create log submit pitch bid enter', a:`<ol><li>Go to <b>Opportunity Pipeline</b>.</li><li>Press <b>New Proposal</b> (top right).</li><li>Fill in the name, client, sector, department, fee, owner, potential (High / Medium / Low) and dates.</li><li>Save — it appears in the pipeline and the Proposal Library.</li></ol><div class="cp-note">Still writing it? Use <i>Proposals to Prepare & Submit → Add Proposal in Preparation</i> instead, then press Submit when it goes out.</div>`, acts:['new_proposal','new_prep'], edit:true},
 {id:'submit', t:'Preparing and submitting a proposal', kw:'prepare preparation submit draft in preparation attach pdf needs owner queue', a:`<ol><li>Open <b>Proposals to Prepare & Submit</b>.</li><li><b>Add Proposal in Preparation</b> — client, sector, department, fee, owner, due date.</li><li>When it’s sent, press <b>Submit →</b>. Optionally attach the PDF and set the potential.</li><li>It moves into the Opportunity Pipeline as <i>Submitted</i> and is logged in the Proposal Library.</li></ol><div class="cp-note">“Submitted, needs an owner” lists proposals whose owner isn’t on the team roster — assign them there.</div>`, acts:['go_prep','new_prep'], edit:true},
 {id:'stage', t:'Marking a proposal won or lost', kw:'won lost commissioned commission stage status change win lose mark close deal result', a:`<ol><li>Open <b>Opportunity Pipeline</b>.</li><li>In the row, use the <b>stage dropdown</b>: Submitted / Commissioned (won) / Lost.</li><li>When you choose Commissioned you’ll be asked to split the fee between Consulting and Pulse — this feeds the department targets.</li></ol><div class="cp-note">“Won” and “Commissioned” are the same thing in this app.</div>`, acts:['go_pipeline'], edit:true},
 {id:'deptsplit', t:'Splitting a fee between Consulting and Pulse', kw:'split department consulting pulse cross practice share value split allocate', a:`Open the proposal (click its row) → <b>Value Split (Consulting vs. Pulse)</b> → <b>Add / Edit Split</b>. Enter how much belongs to each department. This is how Cross-Practice deals count toward each department’s target.`, acts:['go_pipeline'], edit:true},
 {id:'phasing', t:'Splitting a fee across quarters (ongoing projects)', kw:'phase phasing split fee quarter q4 q1 ongoing project carry over spread across years installment', a:`For a project that runs past the year end:<ol><li>Open the proposal → <b>Fee Phasing</b> → <b>Split fee</b> (or use <b>Split…</b> in the Start-new-year dialog).</li><li>Choose year, quarter and % for each part — e.g. 60% Q4 2026 and 40% Q1 2027. It must total 100%.</li><li>Save. Each part now counts toward the target of the period it falls in.</li></ol><div class="cp-note">The proposal itself stays in its original year for hit rate and pipeline; only the revenue is spread.</div>`, acts:['go_pipeline'], edit:true},
 {id:'fees', t:'Viewing and editing a fee', kw:'fee fees edit price value amount execution proposal fee change', a:`<ol><li>Open <b>Proposal Library</b> (cards show each fee) or the Pipeline.</li><li>Open the proposal → <b>Edit fees</b> (or <b>Fees</b> section in the library panel).</li><li>Set the EGP fee, a $ fee if quoted in dollars, and execution fees. Save.</li></ol><div class="cp-note">Fees live on the linked opportunity, so the pipeline, targets and analytics update too.</div>`, acts:['go_library'], edit:true},
 {id:'library', t:'Proposal Library & PDFs', kw:'library pdf download attach upload file document archive past proposals', a:`The <b>Proposal Library</b> lists every proposal by year. Open one to see its details, fee and linked opportunity. If a PDF is attached you’ll see a <b>Download</b> button; to add one, open the proposal and use the attach option.`, acts:['go_library']},
 {id:'contacts', t:'Contacts', kw:'contact contacts client person email phone crm add contact', a:`<b>Contacts</b> → <b>Add Contact</b>. Store name, title, company, industry, email, phone and notes. The list is searchable by anything you typed.`, acts:['new_contact','go_contacts'], edit:true},
 {id:'initiatives', t:'BD Initiatives', kw:'initiative initiatives campaign outreach owner supporting member task push', a:`<b>BD Initiatives</b> → <b>New Initiative</b>. Give it a name and task, a due date, an <b>Owner</b> and a <b>Supporting Member</b>, a status and notes. Overdue ones show their date in red.`, acts:['new_initiative','go_initiatives'], edit:true},
 {id:'team', t:'Adding or removing a team member', kw:'team member talent caliber add remove delete roster employee left core supporting tier', a:`<ol><li>Open <b>BD Calibers</b>.</li><li><b>Add Team Member</b> to create one (choose Core or Supporting tier).</li><li>To remove someone, click their card or roster row → <b>Remove</b>.</li></ol><div class="cp-note">Their name stays on proposals they already worked on — they just stop appearing as a team member.</div>`, acts:['new_member','go_team'], edit:true},
 {id:'exec', t:'Reading the Executive Center', kw:'executive center dashboard target progress hero won achieved projected weighted what contributed', a:`The top banner shows won vs. target, <b>hit rate (volume / value)</b> and proposals logged. Below, the target panel shows the bar (solid = won, pale = won + weighted pipeline) and the Consulting / Pulse split. <b>Click any target row</b> to see exactly which deals and manual inputs add up to it.`, acts:['go_dashboard']},
 {id:'target', t:'Setting or editing the target', kw:'target set edit change goal annual budget quota 125', a:`On the Executive Center, press <b>Set / Edit Target</b> in the target panel (or “Set one” if none exists). Enter the total and the Consulting / Pulse targets. For next year, the <b>Pipeline Forecast planner</b> can suggest one.`, acts:['set_target','plan_target'], edit:true},
 {id:'manual', t:'Manual inputs & monthly retainers', kw:'manual input retainer monthly recurring revenue outside proposal adjustment one-off', a:`<ol><li>Executive Center → <b>Manual Input</b>.</li><li>Choose <b>One-off amount</b> (value + date) or <b>🔁 Monthly retainer</b> (monthly fee, first and last month).</li><li>Pick the department and Add.</li></ol><div class="cp-note">A retainer counts month by month, each month in its own year. Tick “Count only the months already earned” if you don’t want future months counted yet.</div>`, acts:['manual_input'], edit:true},
 {id:'forecast', t:'Pipeline Forecast & weighted value', kw:'forecast weighted probability pipeline outlook expected revenue quarter open value', a:`<b>Pipeline Forecast</b> rolls open proposals up by expected-close quarter. <b>Total value</b> adds every open proposal; <b>weighted value</b> multiplies each by its win chance — High 80%, Medium 50%, Low 20% — so it’s the more realistic number.`, acts:['go_forecast']},
 {id:'plan', t:'Planning next year’s target', kw:'plan next year target 2027 suggest growth seasonality quarter phasing department split planner budget', a:`<ol><li>Open <b>Pipeline Forecast</b> and scroll to <b>Plan 2027 Target</b>.</li><li>Choose what to <b>start from</b> (this year’s target, last year’s result, an average or this year’s projection) and a <b>growth %</b>.</li><li>Adjust the <b>Consulting share</b> if you want a different mix.</li><li>Review the department split and the quarterly phasing (based on when each department historically wins).</li><li>Press <b>Set as 2027 target</b>.</li></ol>`, acts:['plan_target'], edit:true},
 {id:'hitrate', t:'What is hit rate? (volume vs. value)', kw:'hit rate win rate volume value definition decided pending commissioned percent conversion meaning calculate', a:`<b>Hit rate = commissioned proposals ÷ all proposals sent.</b><ul><li><b>Volume hit rate</b> — by number of proposals (e.g. 64 of 152 = 42%).</li><li><b>Value hit rate</b> — by £ value (£ won ÷ £ sent).</li></ul>Pending proposals count as not won <i>yet</i>, so recent months look lower until clients answer. Proposals priced only in dollars count in volume but not value.`, acts:['go_analytics']},
 {id:'analytics', t:'Performance & Analytics', kw:'analytics performance charts seasonality country department heat map pie bar insights', a:`<b>Performance & Analytics</b> has: hit rate by year and month (volume and value), Consulting vs. Pulse analysis, seasonality (when business lands, overall and by department) and country analysis. <b>Hover any bar, slice or heat-map cell</b> for the numbers behind it; use the toggles to switch views.`, acts:['go_analytics']},
 {id:'reports', t:'Creating and exporting reports', kw:'report reports qbr quarterly half year annual operating plan full year analysis snapshot one pager export pdf powerpoint pptx edit preview create generate', a:`<ol><li>Open <b>Reports Center</b>.</li><li>Press <b>Generate</b> on a report type (1-Pager, QBR, Half-Year, Annual Operating Plan, Full Year Analysis) and pick the period.</li><li>Review the preview or the editor — you can change numbers, toggle sections and edit client lists.</li><li>Press <b>Export</b> and choose <b>PDF</b> or <b>PowerPoint</b>.</li></ol><div class="cp-note">Every report is also saved in Data Management → Report Library.</div>`, acts:['go_reports'], edit:true},
 {id:'custom', t:'Custom 1-Pager & reports built from a reference', kw:'custom one pager 1-pager components choose pick select reference attach example similar template like previous past report resemble upload', a:`<b>Custom 1-Pager:</b><ol><li>Reports Center → <b>☑ Custom 1-Pager — choose components</b>.</li><li>Tick the components you want (key metrics, target, trend, department split, key clients, risks…), reorder them, rename them.</li><li>Generate → review the preview → Export to PDF or PowerPoint.</li></ol><b>Reports from a reference</b> (QBR, Half-Year, Annual Operating Plan, Full Year Analysis):<ol><li>Press <b>📎 From a reference</b> on the report card.</li><li>Attach a past or example report (PowerPoint, Word, Excel, PDF or text). I read its section titles, match them to report components and tick them in the same order.</li><li>Check the period and the ticked components, then Generate.</li></ol><div class="cp-note">The reference is read in your browser — nothing is uploaded. Sections I can’t build from your data are listed as skipped.</div>`, acts:['go_reports'], edit:true},
 {id:'import', t:'Importing a year from Excel', kw:'import excel xlsx upload data year spreadsheet load file columns headers', a:`<ol><li>Open <b>Data Management</b>.</li><li>In <b>Import Year Data</b>, set the year and choose your .xlsx.</li><li>Press <b>Import</b>.</li></ol>Recognised columns: Proposal Name, Client, Sector, Department, Status, Value EGP (or Value $), Responsible Person, Month. Sheets named “Consulting” / “Pulse” set the department automatically.`, acts:['go_datamgmt'], edit:true},
 {id:'export', t:'Backing up / exporting data', kw:'export backup download json save all data copy', a:`<b>Data Management → Export All Data (JSON)</b> downloads everything in the workspace. Individual reports export from the Reports Center.`, acts:['export_data','go_datamgmt']},
 {id:'settings', t:'Settings', kw:'settings threshold high potential configure preferences', a:`<b>Settings</b> lets you change the <b>high-potential threshold</b> (proposals at or above it are flagged) and connect Copilot to an AI model.`, acts:['go_settings']},
 {id:'undo', t:'Undoing a change (Audit Trail)', kw:'undo redo revert reverse rollback mistake accident oops restore deleted back previous change undone', a:`<ol><li>Open <b>Audit Trail</b> and find the change (filter by person or search).</li><li>Press <b>↶ Undo</b> on that entry.</li><li>Read the list of exactly what will be reverted — it warns you if something was changed again afterwards.</li><li>Confirm. The undo is logged under your name and can be <b>redone</b> the same way.</li></ol><div class="cp-note">Only Editors can undo. Very old or very large changes (e.g. a whole-workspace import) can’t be undone.</div>`, acts:['go_audit'], edit:true},
 {id:'audit', t:'Audit Trail — who changed what', kw:'audit trail history log who changed changes activity name tracking', a:`<b>Audit Trail</b> lists every change with the person’s name and time. Use the person dropdown to filter, or the search bar to find an entry. Names come from the sign-in at the start.`, acts:['go_audit']},
 {id:'search', t:'Searching & hover details', kw:'search find look hover tooltip details explain number bar', a:`Type in the <b>search bar</b> at the top — it finds proposals, contacts, team members, initiatives and reports by any word (name, client, sector, member, country, stage, amount). <b>Hover any number or chart element</b> to see a small box explaining it.`, acts:[]},
 {id:'glossary', t:'Terms used in the app', kw:'glossary meaning terms term definition commissioned pending weighted cross practice potential what does mean official actual', a:`<ul><li><b>Commissioned</b> = won.</li><li><b>Pending / Submitted</b> = sent, no answer yet.</li><li><b>Weighted value</b> = value × win chance (High 80 / Medium 50 / Low 20).</li><li><b>Cross-Practice</b> = delivered jointly by Consulting and Pulse.</li><li><b>Potential</b> = your High / Medium / Low rating of a pending proposal.</li><li><b>Official actual</b> = the year-end total for a closed year.</li></ul>`, acts:[]},
 {id:'mismatch', t:'Why doesn’t a number match?', kw:'doesnt match mismatch different wrong number discrepancy why different missing disappeared gone vanished cant find not showing empty absent', a:`Common reasons:<ul><li><b>Year:</b> every tab shows the year picked at the top — check the 📅 button.</li><li><b>Closed years</b> use the official year-end total, which can differ from adding up deals.</li><li><b>Fee phasing:</b> a split project counts part in each year.</li><li><b>Dollar-only proposals</b> have no £ value, so they’re left out of £ totals.</li><li>Heat maps and seasonality use proposal dates, not the phased dates.</li></ul>`, acts:[]}
];

/* ===================== COPILOT — actions, live answers, chat ===================== */
const CP_VIEW_NAMES = {dashboard:'Executive Center', pipeline:'Opportunity Pipeline', prep:'Proposals to Prepare & Submit', team:'BD Calibers', historical:'Historical Business', library:'Proposal Library', contacts:'Contacts', forecast:'Pipeline Forecast', initiatives:'BD Initiatives', analytics:'Performance & Analytics', reports:'Reports Center', settings:'Settings', datamgmt:'Data Management', audit:'Audit Trail'};
const CP_ACTIONS = {
  tour:{label:'▶ Take the tour', run:()=>copilotTour(0)},
  new_proposal:{label:'Open the New Proposal form', edit:true, run:()=>{ setView('pipeline'); openOppModal(); }},
  new_prep:{label:'Start a proposal in preparation', edit:true, run:()=>{ setView('prep'); openPrepItemModal(); }},
  new_contact:{label:'Add a contact', edit:true, run:()=>{ setView('contacts'); openContactModal(); }},
  new_initiative:{label:'Add an initiative', edit:true, run:()=>{ setView('initiatives'); openInitiativeModal(); }},
  new_member:{label:'Add a team member', edit:true, run:()=>{ setView('team'); openTeamModal(); }},
  manual_input:{label:'Open Manual Inputs', edit:true, run:()=>{ setView('dashboard'); openManualInputModal(); }},
  start_year:{label:'Start the next year', edit:true, run:()=>openStartYearModal()},
  set_target:{label:'Edit the target', edit:true, run:()=>{ setView('dashboard'); openTargetModal(); }},
  plan_target:{label:'Open the target planner', run:()=>setView('forecast')},
  export_data:{label:'Export all data (JSON)', run:()=>exportAllData()},
  switch_user:{label:'Switch user / role', run:()=>openWelcomeModal(true)},
};
Object.keys(CP_VIEW_NAMES).forEach(v=>{ CP_ACTIONS['go_'+v] = {label:'Open '+CP_VIEW_NAMES[v], run:()=>setView(v)}; });
function cpAct(key, arg, label){ return {key, arg, label: label || (CP_ACTIONS[key]&&CP_ACTIONS[key].label) || key}; }
function cpRun(a){
  if(a.key==='tour_next'){ copilotTour(a.arg); return; }
  if(a.key==='open_opp'){ openOppDrawer(a.arg); return; }
  if(a.key==='go_year'){ selectYear(a.arg); return; }
  const def = CP_ACTIONS[a.key]; if(!def) return;
  if(def.edit && !canEdit()){ cpPush('bot', `You’re in <b>Viewer</b> mode, so I can’t open that for you. Click your name at the top right to switch to <b>Editor</b>.`, [cpAct('switch_user')]); return; }
  def.run();
}
function copilotAct(mi, ai){ const m = state.copilot.messages[mi]; if(m && m.acts && m.acts[ai]) cpRun(m.acts[ai]); }

/* ---------- live answers from the workspace's own numbers ---------- */
const cpM = n => fmtMoney(n);
function cpYearNumbers(){
  const y = CURRENT_YEAR(), off = officialActuals(y), hs = hitStats(currentYearOpps());
  const won = off ? off.total : wonRevenueOpps(y).reduce((s,x)=>s+x.value,0) + manualInputsTotal();
  const target = (currentYearTargets().total)||0, weighted = weightedPipelineValue();
  return {y, off, hs, won, target, weighted, open:openOpps()};
}
function cpFindOpps(q){
  const stop = new Set(['status','of','the','who','owns','owner','what','is','are','tell','me','about','find','show','details','detail','on','proposal','project','opportunity','for','a','an','where','s','fee','how','much','stage','client','with','whose','in']);
  const tk = searchTokens(q).filter(t=>!stop.has(t) && t.length>1);
  if(!tk.length) return [];
  return state.opportunities.filter(o=>matchQ(oppHay(o),tk)).sort((a,b)=>(b.createdDate||'').localeCompare(a.createdDate||''));
}
const CP_INTENTS = [
  {re:/\b(how are we doing|how.?s (the )?year|progress|on track|status of (the )?year|target progress|are we (ahead|behind)|year so far)\b/i, run:()=>{
    const n = cpYearNumbers(); const pct = n.target ? Math.round(n.won/n.target*100) : null;
    const proj = n.won + n.weighted;
    return {html:`<div class="cp-h">${n.y} so far</div><ul>
      <li><b>Won:</b> ${cpM(n.won)}${n.target?` of the ${cpM(n.target)} target (<b>${pct}%</b>)`:' — no target is set yet'}</li>
      <li><b>Pipeline:</b> ${n.open.length} pending proposals worth ${cpM(totalPipelineValue())} (${cpM(n.weighted)} weighted)</li>
      ${n.target?`<li><b>If the weighted pipeline lands:</b> ${cpM(proj)} (${Math.round(proj/n.target*100)}% of target)</li>`:''}
      <li><b>Hit rate:</b> ${n.hs.vol==null?'—':n.hs.vol+'%'} by number (${n.hs.won} of ${n.hs.sent}) · ${n.hs.val==null?'—':n.hs.val+'%'} by value</li></ul>`, acts:[cpAct('go_dashboard')]};
  }},
  {re:/\bhit.?rate\b|\bwin.?rate\b|\bconversion\b/i, skip:/\b(define|explain|meaning|difference|calculat|volume vs|vs\.? value|how is .* (calculated|defined)|what does .* mean)\b/i, run:()=>{
    const all = hitRateByYear().slice().reverse();
    return {html:`<div class="cp-h">Hit rate (commissioned ÷ all sent)</div><ul>${all.map(y=>`<li><b>${y.year}:</b> ${y.vol}% by number (${y.won} of ${y.sent}) · ${y.val==null?'—':y.val+'%'} by value</li>`).join('')}</ul><div class="cp-note">Pending proposals count as not won yet, so the latest year looks lower until clients answer.</div>`, acts:[cpAct('go_analytics')]};
  }},
  {re:/\b(pending|open|outstanding|waiting|awaiting)\b.*\b(proposals?|projects?|deals?|bids?)\b|\b(proposals?|projects?|deals?|bids?)\b.*\b(pending|outstanding|waiting|awaiting)\b|\bhow many (proposals?|open|pending)\b|\bpipeline value\b/i, run:()=>{
    const open = openOpps().slice().sort((a,b)=>(b.value||0)-(a.value||0));
    if(!open.length) return {html:`There are no pending proposals in ${CURRENT_YEAR()}.`};
    return {html:`<div class="cp-h">${open.length} pending in ${CURRENT_YEAR()} — ${cpM(totalPipelineValue())} (${cpM(weightedPipelineValue())} weighted)</div><div>Largest:</div><ul>${open.slice(0,5).map(o=>`<li><b>${esc(o.name)}</b> — ${esc(o.client||'—')}, ${fmtOppValue(o)}, ${esc(o.owner||'no owner')}</li>`).join('')}</ul>`, acts:[cpAct('go_pipeline'), ...open.slice(0,3).map(o=>cpAct('open_opp', o.id, 'Open '+(o.name.length>26?o.name.slice(0,26)+'…':o.name)))]};
  }},
  {re:/\bneed(s)?\b.*\bowner\b|\bno owner\b|\bunassigned\b|\bwithout (an )?owner\b/i, run:()=>{
    const q = prepQueue();
    return q.length ? {html:`<div class="cp-h">${q.length} proposal${q.length===1?'':'s'} need${q.length===1?'s':''} an owner</div><ul>${q.slice(0,6).map(o=>`<li><b>${esc(o.name)}</b> — ${esc(o.client||'—')}, ${fmtOppValue(o)} (listed under “${esc(o.owner||'nobody')}”)</li>`).join('')}</ul>`, acts:[cpAct('go_prep')]} : {html:'Every pending proposal has a valid owner. 👍'};
  }},
  {re:/\b(overdue|late|due soon|past due|deadline)s?\b/i, run:()=>{
    const today = new Date().toISOString().slice(0,10);
    const prep = (state.prepItems||[]).filter(p=>p.dueDate && p.dueDate<today), inits = (state.initiatives||[]).filter(i=>i.dueDate && i.dueDate<today && i.status!=='Completed');
    if(!prep.length && !inits.length) return {html:'Nothing is overdue right now. 🎉'};
    return {html:`<div class="cp-h">Overdue</div>${prep.length?`<div><b>In preparation (${prep.length}):</b></div><ul>${prep.slice(0,5).map(p=>`<li>${esc(p.name)} — due ${fmtDate(p.dueDate)} (${esc(p.owner||'no owner')})</li>`).join('')}</ul>`:''}${inits.length?`<div><b>Initiatives (${inits.length}):</b></div><ul>${inits.slice(0,5).map(i=>`<li>${esc(i.name)} — due ${fmtDate(i.dueDate)} (${esc(i.owner||'no owner')})</li>`).join('')}</ul>`:''}`, acts:[cpAct('go_prep'), cpAct('go_initiatives')]};
  }},
  {re:/\b(top|biggest|largest|best)\b.*\b(clients?|deals?|wins?|projects?|proposals?)\b|\bmost valuable\b/i, run:()=>{
    const rows = wonRevenueOpps(CURRENT_YEAR()).sort((a,b)=>b.value-a.value).slice(0,5);
    return rows.length ? {html:`<div class="cp-h">Biggest wins in ${CURRENT_YEAR()}</div><ul>${rows.map(x=>`<li><b>${esc(x.o.name)}</b> — ${esc(x.o.client||'—')}, ${cpM(x.value)}${isPhased(x.o)?' (part of a phased fee)':''}</li>`).join('')}</ul>`, acts:rows.slice(0,3).map(x=>cpAct('open_opp', x.o.id, 'Open '+(x.o.name.length>26?x.o.name.slice(0,26)+'…':x.o.name)))} : {html:`No commissioned proposals in ${CURRENT_YEAR()} yet.`};
  }},
  {re:/\b(consulting|pulse)\b.*\b(vs|versus|split|mix|share|how much)\b|\bdepartments?\b|\bby department\b/i, run:()=>{
    const y = CURRENT_YEAR(), d = deptWonByYear(y), t = currentYearTargets();
    return {html:`<div class="cp-h">${y} by department</div><ul><li><b>Consulting:</b> ${cpM(d.consulting)}${t.consulting?` of ${cpM(t.consulting)} (${Math.round(d.consulting/t.consulting*100)}%)`:''}</li><li><b>Pulse:</b> ${cpM(d.pulse)}${t.pulse?` of ${cpM(t.pulse)} (${Math.round(d.pulse/t.pulse*100)}%)`:''}</li></ul>${d.official?'<div class="cp-note">Official year-end totals.</div>':''}`, acts:[cpAct('go_analytics')]};
  }},
  {re:/\b(next year|2027|plan(ning)?)\b.*\b(target|budget|goal)\b|\bsuggest(ed)?\b.*\btarget\b/i, run:()=>{
    const p = planTargets();
    return {html:`<div class="cp-h">Suggested ${p.planYear} target</div><ul><li><b>${cpM(p.total)}</b> (${esc(p.base.label)} ${p.growthPct>=0?'+':''}${p.growthPct}%)</li><li>Consulting ${cpM(p.cT)} · Pulse ${cpM(p.pT)}</li><li>By quarter: ${p.tq.map((v,i)=>`Q${i+1} ${cpM(v)}`).join(' · ')}</li></ul><div class="cp-note">Change the starting point, growth and split in the planner, then press “Set as ${p.planYear} target”.</div>`, acts:[cpAct('plan_target')]};
  }},
  {re:/\b(season|best month|worst month|when do we (win|close)|busiest month|peak)\b/i, run:()=>{
    const m = seasonalityData('month'), q = seasonalityData('quarter');
    const pk = m.slice().sort((a,b)=>b.avgWon-a.avgWon)[0], pq = q.slice().sort((a,b)=>b.avgWon-a.avgWon)[0], lo = m.slice().sort((a,b)=>a.avgWon-b.avgWon)[0];
    return pk ? {html:`<div class="cp-h">Seasonality (all years)</div><ul><li>Strongest month: <b>${pk.label}</b> (${cpM(pk.avgWon)} won on average)</li><li>Weakest month: <b>${lo.label}</b> (${cpM(lo.avgWon)})</li><li>Strongest quarter: <b>${pq.label}</b> (${cpM(pq.avgWon)})</li></ul>`, acts:[cpAct('go_analytics')]} : null;
  }},
  {re:/\b(countr(y|ies)|where (do|are) (our )?(clients?|proposals?)|abroad|ksa|uae)\b/i, run:()=>{
    const rows = countryRows(String(CURRENT_YEAR()), false).slice(0,5);
    return {html:`<div class="cp-h">Proposals sent in ${CURRENT_YEAR()} by country</div><ul>${rows.map(r=>`<li><b>${esc(r.country)}:</b> ${r.deals} sent, ${r.won} won${r.vol==null?'':` (${r.vol}% by number)`}</li>`).join('')}</ul>`, acts:[cpAct('go_analytics')]};
  }},
  {re:/\b(busiest|workload|who.?s (free|busy)|capacity|team load|who (has|is working))\b/i, run:()=>{
    const rows = state.team.map(t=>({t, n:teamLoad(t.name)})).sort((a,b)=>b.n-a.n).slice(0,5);
    return {html:`<div class="cp-h">Current workload (active proposals)</div><ul>${rows.map(r=>`<li><b>${esc(r.t.name)}</b> — ${r.n}</li>`).join('')}</ul>`, acts:[cpAct('go_team')]};
  }},
  {re:/\b(who changed|recent changes?|last changes?|latest (changes?|activity)|what changed|activity log|changed recently)\b/i, run:()=>{
    const rows = state.activity.slice(0,6);
    return {html:`<div class="cp-h">Latest changes</div><ul>${rows.map(a=>`<li>${a.text.replace(/<(?!\/?b>)[^>]*>/g,'')} <span style="color:var(--text-3)">— ${esc(a.user||'no name')}, ${new Date(a.ts).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}</span></li>`).join('')}</ul>`, acts:[cpAct('go_audit')]};
  }},
  {re:/\b(retainers?|manual inputs?)\b.*\b(have|how many|list|show|what)\b|\bwhat (retainers?|manual)\b/i, run:()=>{
    const list = currentYearManualInputs();
    return list.length ? {html:`<div class="cp-h">Manual inputs touching ${CURRENT_YEAR()}</div><ul>${list.map(m=>`<li><b>${esc(m.desc||(m.kind==='retainer'?'Retainer':'Manual entry'))}</b> (${esc(m.serviceLine)}) — counts ${cpM(manualAmount(m,CURRENT_YEAR()))}${m.kind==='retainer'?` · ${cpM(m.monthly)}/month, ${monthName(m.start)}–${monthName(m.end)}`:''}</li>`).join('')}</ul>`, acts:[cpAct('manual_input')]} : {html:`No manual inputs for ${CURRENT_YEAR()} yet.`, acts:[cpAct('manual_input')]};
  }},
  {re:/\b(who owns|owner of|who.?s (on|handling|leading)|status of|where is|tell me about|find|look up|details (of|for)|what.?s the (fee|stage|status))\b/i, run:(q)=>{
    const hits = cpFindOpps(q); if(!hits.length) return null;
    return {html:`<div class="cp-h">${hits.length} match${hits.length===1?'':'es'}</div><ul>${hits.slice(0,4).map(o=>`<li><b>${esc(o.name)}</b> — ${esc(o.client||'—')} · ${esc(stageLabel(o.stage))} · ${fmtOppValue(o)} · owner ${esc(o.owner||'—')} · ${oppYear(o)||'—'}${isPhased(o)?' · ⇄ fee split':''}</li>`).join('')}</ul>${hits.length>4?`<div class="cp-note">…and ${hits.length-4} more — try the search bar for the full list.</div>`:''}`, acts:hits.slice(0,3).map(o=>cpAct('open_opp', o.id, 'Open '+(o.name.length>26?o.name.slice(0,26)+'…':o.name)))};
  }},
];

/* ---------- action requests ("take me to…", "add a …") ---------- */
const CP_GO = [
  [/executive|dashboard|home|overview page/,'go_dashboard'],[/pipeline/,'go_pipeline'],[/prepar|submit page/,'go_prep'],[/librar/,'go_library'],[/caliber|team|talent/,'go_team'],
  [/histor/,'go_historical'],[/contact/,'go_contacts'],[/forecast/,'go_forecast'],[/initiativ/,'go_initiatives'],[/analytic|performance/,'go_analytics'],[/report/,'go_reports'],[/setting/,'go_settings'],[/data manage|import|export page/,'go_datamgmt'],[/audit/,'go_audit']
];
function cpTryAction(q){
  const s = q.toLowerCase();
  const go = s.match(/^(please )?(go to|open|show me|take me to|navigate to|switch to|bring up|jump to)\s+(the\s+)?(.+)$/);
  if(go){
    const yr = go[4].match(/\b(20\d\d)\b/);
    if(yr && /year|20\d\d/.test(go[4]) && availableYears().includes(Number(yr[1]))) return {html:`Switching to <b>${yr[1]}</b>.`, auto:cpAct('go_year', Number(yr[1]))};
    for(const [re,key] of CP_GO) if(re.test(go[4])) return {html:`Opening <b>${CP_VIEW_NAMES[key.slice(3)]}</b>.`, auto:cpAct(key)};
  }
  const rules = [
    [/^(please )?(add|create|log|new|enter|start)\b.*\b(proposal|opportunity|bid)\b.*\b(prepar|draft)/,'new_prep'],
    [/^(please )?(add|create|log|new|enter)\b.*\b(proposal|opportunity|bid|pursuit)\b/,'new_proposal'],
    [/^(please )?(add|create|new)\b.*\bcontact\b/,'new_contact'],[/^(please )?(add|create|new|start)\b.*\binitiative\b/,'new_initiative'],
    [/^(please )?(add|create|new)\b.*\b(team member|member|talent|person)\b/,'new_member'],
    [/^(please )?(add|create|new|enter)\b.*\b(manual|retainer)\b/,'manual_input'],
    [/^(please )?(start|begin|open|close)\b.*\b(new year|next year|2027|year)\b/,'start_year'],
    [/^(please )?(export|download|back ?up)\b.*\b(data|everything|workspace)\b/,'export_data'],
    [/^(please )?(change|edit|set|update)\b.*\btarget\b/,'set_target'],
    [/^(please )?(switch|change)\b.*\b(user|role|name)\b/,'switch_user'],
    [/^(please )?(take|give) (me )?(on )?(a |the )?(tour|walk ?through)|^(show me around|guide me)/,'tour'],
  ];
  for(const [re,key] of rules) if(re.test(s)) return {html: key==='tour' ? 'Great — let’s walk through the app.' : `Sure — here you go.`, auto:cpAct(key)};
  return null;
}

/* ---------- guided tour ---------- */
const CP_TOUR = [
  {v:'dashboard', t:'Executive Center', x:'Your year at a glance: won vs. target, hit rate (volume and value), and the Consulting / Pulse split. Click any target row to see which deals add up to it.'},
  {v:'pipeline', t:'Opportunity Pipeline', x:'Every proposal for the year, newest first. Add one with <b>New Proposal</b>, change its stage in the row, and click a row for fees, splits and phasing.'},
  {v:'prep', t:'Proposals to Prepare & Submit', x:'Draft proposals you’re still writing. <b>Submit →</b> moves one into the pipeline and the library, with an optional PDF.'},
  {v:'library', t:'Proposal Library', x:'The institutional memory: every proposal by year, with fees you can edit and PDFs you can download.'},
  {v:'team', t:'BD Calibers', x:'Your team and their workload. Add or remove people here.'},
  {v:'forecast', t:'Pipeline Forecast', x:'Open proposals by quarter, plain and weighted — plus the planner that suggests next year’s target.'},
  {v:'analytics', t:'Performance & Analytics', x:'Hit rate, departments, seasonality and countries. Hover anything for the numbers behind it.'},
  {v:'reports', t:'Reports Center', x:'Create a 1-pager, QBR, half-year review, operating plan or full-year analysis — preview, edit, export to PDF or PowerPoint.'},
  {v:'datamgmt', t:'Data Management', x:'Import a year from Excel, export a backup, and find every saved report.'},
  {v:'audit', t:'Audit Trail', x:'Who changed what and when — your name from the sign-in is recorded on every change.'},
];
function copilotTour(i){
  const s = CP_TOUR[i]; if(!s) { cpPush('bot', `That’s the tour! 🎉 You can ask me anything at any time — try <i>“how do I add a proposal?”</i> or <i>“how are we doing this year?”</i>.`); return; }
  setView(s.v);
  const acts = []; if(i<CP_TOUR.length-1) acts.push({key:'tour_next', arg:i+1, label:`Next: ${CP_TOUR[i+1].t} →`}); else acts.push({key:'tour_next', arg:i+1, label:'Finish'});
  cpPush('bot', `<div class="cp-h">${i+1} of ${CP_TOUR.length} — ${s.t}</div>${s.x}`, acts);
}

/* ---------- answering ---------- */
function cpStrip(html){ return String(html).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim(); }
function cpKbMatch(q){
  const stop = ['how','the','and','can','what','does','for','you','are','this','that','with','from','have','get','use','where','when','why','which','about','need','want','please','help','tell','show','make','do','did','its','our','your','any','all','who','whom','whose','would','should','could','might','some','just','will','was','were','been','being','than','then','them','they','there','their','into','also','very','more','most','much','many','like','know','one','two','tell'];
  const tk = searchTokens(q).filter(t=>t.length>2 && !stop.includes(t));
  if(!tk.length) return null;
  const docs = CP_KB.map(e=>({e, title:e.t.toLowerCase(), kw:e.kw.toLowerCase().split(/\s+/), body:cpStrip(e.a).toLowerCase()}));
  const N = docs.length, df = {};
  tk.forEach(t=>{ df[t] = docs.filter(d=>d.title.includes(t) || d.kw.some(k=>k===t) || d.body.includes(t)).length || 1; });
  const defn = /^(what('s| is| are| does)|define|meaning of|difference)/i.test(q.trim());
  let best = null, bestScore = 0;
  docs.forEach(d=>{
    let sc = 0;
    tk.forEach(t=>{ const w = Math.log(1 + N/df[t]);
      if(d.title.includes(t)) sc += 3*w;
      if(d.kw.some(k=>k===t || (t.length>3 && k.startsWith(t.slice(0,4))))) sc += 2.5*w; else if(d.kw.some(k=>k.includes(t))) sc += 1*w;
      if(d.body.includes(t)) sc += 0.6*w; });
    if(defn && d.e.id==='glossary' && tk.some(t=>d.body.includes(t))) sc += 4;
    if(sc>bestScore){ bestScore = sc; best = d; }
  });
  if(!best) return null;
  const covered = tk.filter(t=>best.title.includes(t) || best.kw.some(k=>k===t || (t.length>3 && k.startsWith(t.slice(0,4)))) || best.body.includes(t)).length;
  if(covered/tk.length < 0.6) return null;                 // most of the words must relate to the guide entry
  return bestScore>=CP_KB_MIN ? {entry:best.e, score:bestScore} : null;
}
const CP_KB_MIN = 5;
function cpSmalltalk(q){
  const s = q.toLowerCase().trim();
  if(/^(hi|hello|hey|good (morning|afternoon|evening)|yo|salam|hola)\b/.test(s)) return `Hi ${esc((state.currentUser||'there').split(' ')[0])}! What would you like to do or understand?`;
  if(/^(thanks|thank you|thx|great|perfect|cool|awesome|nice)\b/.test(s)) return 'Happy to help! Ask me anything else any time.';
  if(/^(who are you|what are you|what can you do|what do you do)\b/.test(s)) return `I’m <b>Copilot</b>, the built-in helper for this workspace. I can <b>explain how to do anything</b> in the app, <b>answer questions about your numbers</b> (progress, hit rate, pending proposals, owners, seasonality…), <b>take you to the right page or open the right form</b>, and <b>walk you through the app</b>. ${copilotAIReady()?'AI mode is on, so I can also take open-ended questions.':'For open-ended questions, an AI model can be connected in Settings.'}`;
  return null;
}
async function copilotRespond(q){
  const small = cpSmalltalk(q); if(small) return {html:small};
  const act = cpTryAction(q);
  if(act) return act;
  const looksHow = /^(how|what|why|where|when|can|could|does|do|is|are|explain|help|which|should|tell)\b/i.test(q.trim());
  const isHowTo = /^(how (do|can|should|would|could) (i|we|you)|how to|steps to|walk me through|where (do|can) i|can i|could i|is there a way|what.?s the (way|process))\b/i.test(q.trim());
  const kb0 = cpKbMatch(q);
  if(isHowTo && kb0) return {html:kb0.entry.a, acts:(kb0.entry.acts||[]).map(k=>cpAct(k)), edit:!!kb0.entry.edit};
  for(const it of CP_INTENTS){ if(it.skip && it.skip.test(q)) continue; if(it.re.test(q)){ const r = it.run(q); if(r) return r; } }
  const kb = kb0;
  if(kb && (kb.score>=12 || (!copilotAIReady() && (looksHow || kb.score>=CP_KB_MIN+1)))){
    const acts = (kb.entry.acts||[]).map(k=>cpAct(k));
    return {html:kb.entry.a, acts, edit:!!kb.entry.edit};
  }
  const hits = cpFindOpps(q);
  if(hits.length && hits.length<=40 && searchTokens(q).length<=4){
    return {html:`<div class="cp-h">I found ${hits.length} proposal${hits.length===1?'':'s'} matching “${esc(q)}”</div><ul>${hits.slice(0,4).map(o=>`<li><b>${esc(o.name)}</b> — ${esc(o.client||'—')} · ${esc(stageLabel(o.stage))} · ${fmtOppValue(o)} · ${oppYear(o)||'—'}</li>`).join('')}</ul>`, acts:hits.slice(0,3).map(o=>cpAct('open_opp', o.id, 'Open '+(o.name.length>26?o.name.slice(0,26)+'…':o.name)))};
  }
  if(copilotAIReady()){
    const ai = await copilotAskAI(q);
    if(ai) return {html:ai.html, ai:true, acts:kb?(kb.entry.acts||[]).map(k=>cpAct(k)):[]};
  }
  if(kb){ return {html:`This is the closest thing I know:<div style="margin-top:8px;">${kb.entry.a}</div>`, acts:(kb.entry.acts||[]).map(k=>cpAct(k))}; }
  const pg = CP_PAGES[state.view];
  return {html:`I’m not sure I understood that one. I can help with <b>how to do things</b> (“how do I add a proposal?”), <b>your numbers</b> (“how are we doing this year?”, “what’s pending?”, “who owns Keystone?”) and <b>getting around</b> (“take me to analytics”).${copilotAIReady()?'':'<div class="cp-note">For open-ended questions, connect an AI model in Settings → Copilot AI.</div>'}`, acts:[cpAct('tour'), cpAct('ai_settings')].filter(a=>CP_ACTIONS[a.key]||a.key==='ai_settings')};
}
CP_ACTIONS.ai_settings = {label:'AI settings', run:()=>setView('settings')};

/* ---------- optional AI (Claude) ---------- */
function copilotInClaude(){ try{ return /claude|anthropic/i.test(location.hostname||''); }catch(e){ return false; } }
function copilotHosted(){ return !!(window.claude && typeof window.claude.use==='function') && BDOS_STORE.mode!=='artifact'; }
function copilotAIReady(){ return !!state.copilotKey || !!state.copilotSample || (copilotInClaude() && state.copilotKeyless!==false); }
function copilotContext(q){
  const n = cpYearNumbers();
  const snap = {
    user: state.currentUser||'', role: canEdit()?'editor':'viewer', page: CP_VIEW_NAMES[state.view]||state.view, activeYear: n.y,
    yearProgress: {won:n.won, target:n.target, pendingProposals:n.open.length, pipelineValue:totalPipelineValue(), weightedPipeline:n.weighted, volumeHitRate:n.hs.vol, valueHitRate:n.hs.val, proposalsSent:n.hs.sent},
    hitRateByYear: hitRateByYear().map(y=>({year:y.year, volume:y.vol, value:y.val, sent:y.sent, won:y.won})),
    departments: deptWonByYear(n.y), targets: currentYearTargets(), availableYears: availableYears(),
    needsOwner: prepQueue().slice(0,5).map(o=>o.name), team: state.team.map(t=>t.name)
  };
  const hits = cpFindOpps(q).slice(0,6).map(o=>({name:o.name, client:o.client, sector:o.sector, stage:stageLabel(o.stage), fee:Number(o.value)||0, owner:o.owner, year:oppYear(o), country:o.country}));
  return JSON.stringify({snapshot:snap, matchingProposals:hits});
}
function cpMd(t){
  let s = esc(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
  const lines = s.split('\n'); let out='', list=null;
  lines.forEach(l=>{ const b = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/); const ord = /^\s*\d+[.)]/.test(l);
    if(b){ const tag = ord?'ol':'ul'; if(list!==tag){ if(list) out+=`</${list}>`; out+=`<${tag}>`; list=tag; } out+=`<li>${b[1]}</li>`; }
    else { if(list){ out+=`</${list}>`; list=null; } out += l.trim()?`<div style="margin:4px 0;">${l}</div>`:''; } });
  if(list) out+=`</${list}>`; return out;
}
async function copilotSampleAnswer(q, system, hist){
  const convo = hist.map(m=>`${m.role==='user'?'User':'Copilot'}: ${m.content}`).join('\n');
  const prompt = `${system}\n\n${convo?('Conversation so far:\n'+convo+'\n\n'):''}Workspace data:\n${copilotContext(q)}\n\nQuestion: ${q}\n\nAnswer now.`;
  try{ const r = await state.copilotSample(prompt, {cache:false, modelTier:'quick'}); const text = ((r&&r.text)||'').trim(); return text ? {html:cpMd(text)} : null; }
  catch(e){ const c = e && e.code;
    if(c==='not_granted'){ state.copilotSample = null; renderCopilot(); return {html:'<div class="cp-note">AI answers are switched off for this page. I can still help with how-to questions and your numbers.</div>'}; }
    if(c==='rate_limited') return {html:'<div class="cp-note">Too many AI requests at once — try again in a moment.</div>'};
    return null; }
}
async function copilotAskAI(q){
  const guide = CP_KB.map(e=>`- ${e.t}: ${cpStrip(e.a).slice(0,380)}`).join('\n');
  const system = `You are Copilot, the built-in assistant inside BDOS — The Board Consulting's Business Development Operating System. Help people use the app and understand their numbers.\nRules: be concise and practical; for how-to answers give short numbered steps that name the exact tab and button; use ONLY the workspace snapshot for numbers and say so if something isn't in it (and point to the tab where it can be found); you cannot change data yourself — tell the user which button to press; keep answers under about 160 words.\n\nApp guide:\n${guide}\n\nTabs: ${Object.values(CP_VIEW_NAMES).join(', ')}.\nHit rate = commissioned proposals ÷ all proposals sent (volume = by number, value = by £). Commissioned = won.`;
  const hist = state.copilot.messages.filter(m=>!m.pending && (m.role==='user' || m.ai)).slice(-6).map(m=>({role:m.role==='user'?'user':'assistant', content:cpStrip(m.html)}));
  const msgs = hist.concat([{role:'user', content:`Workspace data:\n${copilotContext(q)}\n\nQuestion: ${q}`}]);
  if(!state.copilotKey && state.copilotSample) return copilotSampleAnswer(q, system, hist);
  const headers = {'Content-Type':'application/json'};
  let model = 'claude-sonnet-4-6';
  if(state.copilotKey){ headers['x-api-key']=state.copilotKey; headers['anthropic-version']='2023-06-01'; headers['anthropic-dangerous-direct-browser-access']='true'; model = state.copilotModel || 'claude-sonnet-5-5'; }
  try{
    const ctl = new AbortController(); const to = setTimeout(()=>ctl.abort(), 30000);
    const res = await fetch('https://api.anthropic.com/v1/messages', {method:'POST', headers, signal:ctl.signal, body:JSON.stringify({model, max_tokens:700, system, messages:msgs})});
    clearTimeout(to);
    if(!res.ok){ if(!state.copilotKey){ state.copilotKeyless = false; } return state.copilotKey ? {html:`<div class="cp-note">The AI service answered with an error (${res.status}). Check your key and model in Settings → Copilot AI.</div>`} : null; }
    const data = await res.json();
    const text = (data.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n').trim();
    if(!text) return null;
    if(!state.copilotKey) state.copilotKeyless = true;
    return {html:cpMd(text)};
  }catch(e){
    if(!state.copilotKey) state.copilotKeyless = false;
    return state.copilotKey ? {html:`<div class="cp-note">I couldn’t reach the AI service just now (${esc(e.name==='AbortError'?'timed out':'network error')}). Here’s what I can do without it — ask about your numbers or how to do something.</div>`} : null;
  }
}

/* ---------- panel ---------- */
state.copilot = {open:false, messages:[], busy:false};
function cpPush(role, html, acts, extra){ state.copilot.messages.push(Object.assign({role, html, acts:acts||[]}, extra||{})); if(state.copilot.messages.length>60) state.copilot.messages.shift(); renderCopilot(); }
function cpGreeting(){
  const pg = CP_PAGES[state.view] || {name:'this page', tips:[]};
  const first = (state.currentUser||'').split(' ')[0];
  return `<div class="cp-h">Hi${first?' '+esc(first):''} — I’m Copilot ✦</div>I can explain how to do anything here, answer questions about your numbers, and take you to the right place.<div style="margin-top:8px;"><b>On ${esc(pg.name)}:</b></div><ul>${pg.tips.map(t=>`<li>${t}</li>`).join('')}</ul>`;
}
function openCopilot(){
  state.copilot.open = true;
  if(!state.copilot.messages.length) state.copilot.messages.push({role:'bot', html:cpGreeting(), acts:[cpAct('tour')]});
  renderCopilot();
  try{ saveKey('bdos:copilotSeen', true); }catch(e){}
  const b = document.getElementById('copilot-btn'); if(b) b.classList.remove('pulse');
  setTimeout(()=>{ const i = document.getElementById('cp-input'); if(i) i.focus(); }, 60);
}
function closeCopilot(){ state.copilot.open = false; renderCopilot(); }
function toggleCopilot(){ state.copilot.open ? closeCopilot() : openCopilot(); }
function resetCopilot(){ state.copilot.messages = [{role:'bot', html:cpGreeting(), acts:[cpAct('tour')]}]; renderCopilot(); }
function renderCopilot(){
  const root = document.getElementById('copilot-root'); if(!root) return;
  const keep = (document.getElementById('cp-input')||{}).value || '';
  const c = state.copilot, pg = CP_PAGES[state.view] || {chips:[]};
  const chips = (c.messages.length<=2 ? ['I’m new — show me around'].concat(pg.chips||[]).concat(['How are we doing this year?']) : (pg.chips||[]).slice(0,3)).filter((x,i,a)=>a.indexOf(x)===i).slice(0,5);
  const msgs = c.messages.map((m,i)=> m.pending ? `<div class="cp-msg bot cp-typing"><span></span><span></span><span></span></div>` :
    `<div class="cp-msg ${m.role==='user'?'user':'bot'}">${m.role==='user'?esc(m.html):m.html}${(m.acts&&m.acts.length)?`<div class="cp-acts">${m.acts.map((a,j)=>`<span class="cp-act ${(CP_ACTIONS[a.key]&&CP_ACTIONS[a.key].edit)?'edit':''}" onclick="copilotAct(${i},${j})">${esc(a.label)}</span>`).join('')}</div>`:''}</div>`).join('');
  root.innerHTML = `<div id="copilot-panel" class="${c.open?'open':''}">
    <div class="cp-head"><span style="font-size:20px;color:var(--brass-bright);">✦</span><div style="flex:1;"><div class="cp-title">Copilot</div><div class="cp-sub">${copilotAIReady()?'Guide · live numbers · AI answers':'Guide · live numbers · navigation'}</div></div>
      <div class="cp-hbtn" onclick="resetCopilot()" title="Start over">↺</div><div class="cp-hbtn" onclick="cpGoAISettings()" title="AI settings">⚙</div><div class="cp-hbtn" onclick="closeCopilot()" title="Close">✕</div></div>
    <div id="cp-msgs">${msgs}</div>
    <div class="cp-chips">${chips.map(t=>`<span class="cp-chip" onclick="copilotAsk(this.dataset.q)" data-q="${esc(t)}">${esc(t)}</span>`).join('')}</div>
    <div class="cp-input"><input id="cp-input" placeholder="Ask anything — “how do I…”, “who owns…”, “take me to…”" autocomplete="off" onkeydown="if(event.key==='Enter') copilotSend()"><button class="cp-send" id="cp-send" onclick="copilotSend()" ${c.busy?'disabled':''}>Send</button></div>
  </div>`;
  const box = document.getElementById('cp-msgs'); if(box) box.scrollTop = box.scrollHeight;
  const inp = document.getElementById('cp-input'); if(inp && keep) inp.value = keep;
}
function cpGoAISettings(){ setView('settings'); }
function copilotSend(){ const el = document.getElementById('cp-input'); if(!el) return; const v = el.value.trim(); if(!v) return; el.value=''; copilotAsk(v); }
async function copilotAsk(q){
  const c = state.copilot; if(c.busy) return;
  const text = String(q||'').replace('I’m new — show me around','take me on a tour').trim(); if(!text) return;
  c.messages.push({role:'user', html:String(q).trim(), acts:[]}); c.busy = true;
  c.messages.push({role:'bot', pending:true, html:'', acts:[]}); renderCopilot();
  let r;
  try{ r = await copilotRespond(text); }catch(e){ r = {html:`Sorry — something went wrong while I was working that out. Try rephrasing, or ask me something else.`}; }
  c.messages = c.messages.filter(m=>!m.pending);
  const acts = (r.acts||[]).slice();
  if(r.edit && !canEdit()) acts.unshift(cpAct('switch_user'));
  c.messages.push({role:'bot', html:r.html, acts, ai:!!r.ai});
  c.busy = false; renderCopilot();
  if(r.auto){ setTimeout(()=>cpRun(r.auto), 80); }
  setTimeout(()=>{ const i = document.getElementById('cp-input'); if(i) i.focus(); }, 40);
}
function initCopilot(){
  if(window.claude && typeof window.claude.use==='function'){
    window.claude.use('sample').then(s=>{ if(s){ state.copilotSample = s; renderCopilot(); } }).catch(()=>{});
  }
  if(!document.getElementById('copilot-root')){ const d = document.createElement('div'); d.id='copilot-root'; document.body.appendChild(d); }
  renderCopilot();
  if(!state.copilotSeen){ const b = document.getElementById('copilot-btn'); if(b) b.classList.add('pulse'); }
}

/* ---------- settings panel for the optional AI mode ---------- */
function copilotSettingsHTML(){
  if(copilotHosted()){
    return `<div class="panel" style="max-width:640px;">
      <div class="panel-head"><div><div class="panel-title">Copilot AI</div><div class="panel-title-sm">${state.copilotSample?'AI answers are on':'Built-in help only'}</div></div></div>
      <div style="font-size:13px;color:var(--text-2);line-height:1.6;">${state.copilotSample?'Open-ended questions are answered by Claude on <b>your own Claude account</b>. You’ll be asked once to allow it; each answer uses a little of your Claude usage. Your question and a short summary of this workspace’s numbers are sent to write the answer.':'AI answers aren’t available in this view. Copilot still answers how-to questions and questions about your numbers from the built-in guide.'}</div>
    </div>`;
  }
  const on = !!state.copilotKey;
  return `<div class="panel" style="max-width:640px;">
    <div class="panel-head"><div><div class="panel-title">Copilot AI (optional)</div><div class="panel-title-sm">${on?'AI answers are on':'Built-in help only'}</div></div></div>
    <div style="font-size:13px;color:var(--text-2);line-height:1.6;margin-bottom:12px;">Out of the box, Copilot answers from this app’s own guide and your live numbers — no setup, works offline. To also let it take <b>open-ended questions</b>, add an Anthropic API key. Your question and a short summary of this workspace’s numbers are then sent to Anthropic to write the answer.</div>
    <div class="field-row">
      <div class="field" style="flex:2;"><label>API key</label><input type="password" id="cp-key" placeholder="${on?'••••••••  (saved on this device)':'sk-ant-…'}" autocomplete="off"></div>
      <div class="field"><label>Model</label><input type="text" id="cp-model" value="${esc(state.copilotModel||'claude-sonnet-5-5')}"></div>
    </div>
    <div style="display:flex;gap:8px;">
      <button class="btn btn-primary btn-sm" onclick="saveCopilotKey()">Save</button>
      ${on?`<button class="btn btn-ghost btn-sm" onclick="removeCopilotKey()">Remove key</button>`:''}
    </div>
    <div class="section-note" style="margin:12px 0 0 0;">The key is stored only in this browser on this device — not in the shared file. Anyone using this browser profile could use it, so use a key with a spending limit.</div>
  </div>`;
}
function saveCopilotKey(){
  const k = (document.getElementById('cp-key').value||'').trim(), m = (document.getElementById('cp-model').value||'').trim() || 'claude-sonnet-5-5';
  state.copilotModel = m; saveKey('bdos:copilotModel', m);
  if(k){ state.copilotKey = k; saveKey('bdos:copilotKey', k); }
  showToast(k ? 'Copilot AI turned on' : 'Model saved'); renderCopilot(); render();
}
function removeCopilotKey(){ state.copilotKey = ''; saveKey('bdos:copilotKey', ''); showToast('AI key removed'); renderCopilot(); render(); }
