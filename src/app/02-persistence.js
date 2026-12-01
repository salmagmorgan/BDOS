/* ---------- Persistence ---------- */
async function loadKey(key, fallback){
  try{
    const res = await BDOS_STORE.get(key);
    if(res && res.value) return JSON.parse(res.value);
    return fallback;
  }catch(e){
    // With a server, only "this key doesn't exist yet" means "use the default". Any other
    // failure must stop the load: treating it as empty could seed over real data.
    if(BDOS_STORE.mode==='server' && e && e.message!=='not found') throw e;
    return fallback;
  }
}
async function saveKey(key, value, attempt){
  attempt = attempt || 1;
  try{
    await BDOS_STORE.set(key, JSON.stringify(value));
    return true;
  }catch(e){
    console.error('storage error', key, e);
    if(attempt < 3){
      await new Promise(r=>setTimeout(r, 400*attempt));
      return saveKey(key, value, attempt+1);
    }
    if(typeof showToast==='function'){
      showToast(`Couldn't save ${key.replace('bdos:','')} — changes may not persist on reload`);
    }
    return false;
  }
}
// The seed (the tracker as it stood when BDOS was set up) is loaded into an empty workspace once.
// It never overwrites data people have entered: the original artifact replaced everyone's
// opportunities and proposals whenever this number went up.
const DATA_VERSION = 10;
// Version 10: 2026 as in the TBC proposal tracker of 1 December 2026 (Proposal_Tracking.xlsx).
// A workspace set up from an older version is brought in line once, the first time an editor or
// owner opens it (see applyBundledTracker). New workspaces start from it directly.
const TRACKER_UPDATE = {version:10, year:2026, source:'Proposal_Tracking.xlsx (1 December 2026)'};

// Official achieved revenue by department for closed years (from the totals at the foot of each year's sheet).
// 2024: Consulting 11.95M + CMI 10.59M (CMI is folded into Consulting), Pulse 15.22M. 2025: Consulting 52.6M, Pulse 34.8M.
const YEAR_ACTUALS_SEED = {
  2024:{consulting:22540000, pulse:15220000},
  2025:{consulting:52600000, pulse:34800000}
};
function officialActuals(year){
  const a = state.yearActuals && state.yearActuals[year];
  if(!a) return null;
  return {consulting:a.consulting||0, pulse:a.pulse||0, total:(a.consulting||0)+(a.pulse||0)};
}
async function loadAll(){
  state.opportunities = await loadKey('bdos:opportunities', []);
  state.proposals = await loadKey('bdos:proposals', []);
  state.team = await loadKey('bdos:team', []);
  state.activity = await loadKey('bdos:activity', []);
  state.yearTargets = await loadKey('bdos:yearTargets', {2026:{total:125000000, consulting:80000000, pulse:45000000}});
  state.activeYear = await loadKey('bdos:activeYear', 2026);
  state.manualInputs = await loadKey('bdos:manualInputs', []);
  state.prepItems = await loadKey('bdos:prepItems', []);
  state.contacts = await loadKey('bdos:contacts', []);
  state.initiatives = await loadKey('bdos:initiatives', []);
  state.meetings = await loadKey('bdos:meetings', []);
  state.dashboardPrefs = await loadKey('bdos:dashboardPrefs', {showCompanyTarget:false});
  state.reports = await loadKey('bdos:reports', []);
  state.draftReport = null;
  state.highPotentialThreshold = await loadKey('bdos:highPotentialThreshold', 1000000);
  state.yearActuals = await loadKey('bdos:yearActuals', YEAR_ACTUALS_SEED);
  const storedVersion = await loadKey('bdos:dataVersion', 0);
  const isEmpty = state.opportunities.length===0 && state.proposals.length===0 && state.team.length===0;

  if(isEmpty && !storedVersion){
    state.opportunities = SEED_OPPORTUNITIES.slice();
    state.proposals = SEED_PROPOSALS.slice();
    state.team = SEED_TEAM.slice();
    backfillTeamTiers();
    state.yearActuals = Object.assign({}, YEAR_ACTUALS_SEED, state.yearActuals||{});
    await saveKey('bdos:opportunities', state.opportunities);
    await saveKey('bdos:proposals', state.proposals);
    await saveKey('bdos:team', state.team);
    await saveKey('bdos:yearActuals', state.yearActuals);
    await saveKey('bdos:dataVersion', DATA_VERSION);
    state.activity = [{id:uid('act'), ts:Date.now(), type:'create', text:'Workspace set up from the BD tracker — <b>'+SEED_OPPORTUNITIES.length+'</b> opportunities loaded (2024–2026).'}].concat(state.activity||[]).slice(0,1000);
    await saveKey('bdos:activity', state.activity);
  } else {
    await backfillTeamRoster();
    await backfillOppCountries();
    if(storedVersion < TRACKER_UPDATE.version) await applyBundledTracker();
  }
}
/**
 * Brings an existing workspace's year in line with the tracker data bundled with this version
 * (the seed), using the same rules as Data Management → Update from the proposal tracker:
 * tracker fields are updated, new proposals are added with the seed's own ids (so two people
 * opening BDOS at once add the same records, never duplicates), nothing is removed, and notes,
 * phasing, attachments and links stay. It needs someone who can save, so a viewer leaves it for
 * the next editor or owner.
 */
async function applyBundledTracker(){
  const T = window.bdosTracker;
  const session = BDOS_STORE.session;
  if(!T || (BDOS_STORE.mode==='server' && (!session || session.role==='viewer'))) return;
  const y = TRACKER_UPDATE.year;
  const records = SEED_OPPORTUNITIES.filter(o=>oppYear(o)===y)
    .map(o=>Object.assign({}, o, {_propId:(SEED_PROPOSALS.find(p=>p.opportunityId===o.id)||{}).id}));
  const plan = T.planTrackerSync(state.opportunities, records, y);
  if(plan.changes.length || plan.adds.length){
    const res = T.applyTrackerSync({opportunities: state.opportunities, proposals: state.proposals}, plan, {newId: uid, sourceName: TRACKER_UPDATE.source});
    state.opportunities = res.opportunities;
    state.proposals = res.proposals;
    await saveKey('bdos:opportunities', state.opportunities);
    await saveKey('bdos:proposals', state.proposals);
    const who = (session && session.name) || state.lastUser || '';
    state.activity = [{id:uid('act'), ts:Date.now(), type:'update', user:who,
      text:`<b>${y}</b> brought in line with the proposal tracker (${esc(TRACKER_UPDATE.source)}): ${plan.changes.length} updated, ${plan.adds.length} added`}].concat(state.activity||[]).slice(0,1000);
    await saveKey('bdos:activity', state.activity);
  }
  await saveKey('bdos:dataVersion', TRACKER_UPDATE.version);
}
function backfillTeamTiers(){
  let changed = false;
  state.team.forEach(t=>{
    if(!t.tier){ t.tier = CORE_TEAM.includes(t.name) ? 'core' : 'supporting'; changed = true; }
  });
  return changed;
}
// Work emails known when BDOS was set up, filled in for people who don't have one yet.
const KNOWN_TEAM_EMAILS = {'Mostafa Serag':'m.serag@theboardconsulting.com', 'Youssef Ottuzbir':'y.otuzbir@theboardconsulting.com'};
const DEPARTED_TEAM_NAMES = ['Noran Azzam']; // people removed from the roster after leaving the org — historical work stays attributed to them, they just no longer appear as a caliber
async function backfillTeamRoster(){
  // Only tidies the roster (people who left, missing tiers). It used to re-add every seed member
  // on each load, which brought back anyone an editor had removed.
  const beforeDeparted = state.team.length;
  state.team = state.team.filter(t=>!DEPARTED_TEAM_NAMES.includes(t.name));
  const departedRemoved = state.team.length !== beforeDeparted;
  const tiersChanged = backfillTeamTiers();
  let emailsAdded = false;
  // Fill in known addresses, and correct the one that was first set up wrongly for Mostafa.
  state.team.forEach(t=>{
    const known = KNOWN_TEAM_EMAILS[t.name];
    if(known && (!t.email || t.email==='mostafa.serag@theboardconsulting.com')){ t.email = known; emailsAdded = true; }
  });
  if(tiersChanged || departedRemoved || emailsAdded){
    await saveKey('bdos:team', state.team);
  }
}
async function backfillOppCountries(){
  const countryPattern = /Country:\s*([A-Za-z .]+?)\./;
  let changed = false;
  state.opportunities.forEach(o=>{
    if(!o.country || !o.country.trim()){
      const m = countryPattern.exec(o.notes||'');
      o.country = m ? m[1].trim() : 'EGY';
      changed = true;
    }
  });
  if(changed){
    await saveKey('bdos:opportunities', state.opportunities);
  }
}
