/* ---------- Platform adapter ---------- */
// Runs four ways:
//   server   – served by `npm start`: data is shared with the team through the BDOS server,
//              people sign in, and roles are enforced by the server.
//   artifact – inside Claude's artifact preview (window.storage, shared).
//   browser  – any static host or a plain file: data stays in this browser.
//   memory   – storage blocked: nothing survives a reload.
// Keys in BDOS_LOCAL_KEYS describe this device (who last signed in here, etc.) and always stay
// in this browser, never in the shared workspace.
const BDOS_LOCAL_KEYS = new Set(['bdos:lastUser','bdos:lastRole','bdos:copilotSeen']);
const BDOS_STORE = (function(){
  let ls = null; try{ const t='__bdos_t'; window.localStorage.setItem(t,'1'); window.localStorage.removeItem(t); ls = window.localStorage; }catch(e){ ls = null; }
  const mem = {}, P = 'bdos-art:';
  const local = {
    async get(key){ const v = ls ? ls.getItem(P+key) : mem[key]; if(v==null) throw new Error('not found'); return {key, value:v}; },
    async set(key, value){ if(ls) ls.setItem(P+key, value); else mem[key] = value; return {key, value}; },
    async delete(key){ if(ls) ls.removeItem(P+key); else delete mem[key]; return {key, deleted:true}; },
    async list(prefix){ const keys = []; if(ls){ for(let i=0;i<ls.length;i++){ const k = ls.key(i); if(k && k.startsWith(P+prefix)) keys.push(k.slice(P.length)); } } else Object.keys(mem).forEach(k=>{ if(k.startsWith(prefix)) keys.push(k); }); return {keys}; }
  };

  const S = {
    mode: window.storage ? 'artifact' : (ls ? 'browser' : 'memory'),
    session: null,          // {name, role, copilot} when signed in to a BDOS server
    base: {},               // key -> {rev, value} as last seen on the server
    queues: {},             // key -> promise of the write in flight, so writes to one key go in order
    inflight: 0,

    async init(){
      if(S.mode==='artifact') return;
      try{
        const r = await fetch('api/session', {credentials:'same-origin', cache:'no-store'});
        const isJson = (r.headers.get('content-type')||'').includes('application/json');
        if(!isJson) return;                                    // a static host: no BDOS server here
        if(r.status!==200) return;
        const d = await r.json();
        if(typeof d.signedIn!=='boolean') return;
        S.mode = 'server';
        S.session = d.signedIn ? d : null;
      }catch(e){ /* offline or no server: stay in browser mode */ }
    },

    async api(method, path, body){
      const opts = {method, credentials:'same-origin', cache:'no-store', headers:{'X-BDOS':'1'}};
      if(body!==undefined){ opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
      const r = await fetch(path, opts);
      let data = null; try{ data = await r.json(); }catch(e){}
      if(r.status===401){ bdosSessionExpired(); }
      return {status:r.status, data:data||{}};
    },

    async get(key){
      if(S.mode==='artifact') return window.storage.get(key, true);
      if(S.mode!=='server' || BDOS_LOCAL_KEYS.has(key)) return local.get(key);
      const r = await S.api('GET', 'api/kv/'+encodeURIComponent(key));
      if(r.status!==200) throw new Error(r.data.error || ('HTTP '+r.status));
      S.base[key] = {rev:r.data.rev, value:r.data.value};
      if(r.data.value==null) throw new Error('not found');
      return {key, value:r.data.value};
    },

    set(key, value){
      if(S.mode==='artifact') return window.storage.set(key, value, true);
      if(S.mode!=='server' || BDOS_LOCAL_KEYS.has(key)) return local.set(key, value);
      const prev = S.queues[key] || Promise.resolve();
      const job = prev.catch(()=>{}).then(()=>S.put(key, value));
      S.queues[key] = job;
      job.finally(()=>{ if(S.queues[key]===job) delete S.queues[key]; }).catch(()=>{});
      return job;
    },

    async put(key, value){
      S.inflight++;
      try{
        // Attachments are written once and never edited, so they skip the revision check.
        const checked = !key.startsWith('bdos:file:');
        let mine = value;
        for(let attempt=0; attempt<5; attempt++){
          const base = S.base[key];
          const r = await S.api('PUT', 'api/kv/'+encodeURIComponent(key), {value:mine, baseRev: checked ? (base ? base.rev : 0) : null});
          if(r.status===200){
            S.base[key] = {rev:r.data.rev, value:mine};
            if(mine!==value) bdosApplyRemote(key, mine);
            return {key, value:mine};
          }
          if(r.status===409){
            // Someone saved this in the meantime: merge their version with ours and try again.
            const parse = v=>{ try{ return v==null ? null : JSON.parse(v); }catch(e){ return null; } };
            const merged = window.bdosMerge3(parse(base && base.value), parse(mine), parse(r.data.value));
            S.base[key] = {rev:r.data.rev, value:r.data.value};
            mine = JSON.stringify(merged);
            continue;
          }
          if(r.status===403) throw Object.assign(new Error('Viewers cannot change data'), {code:'forbidden'});
          throw new Error(r.data.error || ('HTTP '+r.status));
        }
        throw new Error('Too many simultaneous changes — try again');
      } finally { S.inflight--; }
    },

    async delete(key){
      if(S.mode==='artifact') return window.storage.delete(key, true);
      if(S.mode!=='server' || BDOS_LOCAL_KEYS.has(key)) return local.delete(key);
      const r = await S.api('DELETE', 'api/kv/'+encodeURIComponent(key));
      if(r.status!==200) throw new Error(r.data.error || ('HTTP '+r.status));
      delete S.base[key];
      return {key, deleted:true};
    },

    async list(prefix){
      if(S.mode==='artifact') return window.storage.list(prefix, true);
      if(S.mode!=='server') return local.list(prefix);
      const r = await S.api('GET', 'api/kv?prefix='+encodeURIComponent(prefix||''));
      if(r.status!==200) throw new Error(r.data.error || ('HTTP '+r.status));
      return {keys:r.data.keys||[]};
    },

    /** Fetch keys other people changed since we last looked. Returns the keys that changed. */
    async pull(){
      if(S.mode!=='server' || !S.session) return [];
      const r = await S.api('GET', 'api/revs');
      if(r.status!==200) return [];
      const changed = [];
      for(const [key, rev] of Object.entries(r.data)){
        if(S.queues[key]) continue;                              // our own write is on its way
        const known = S.base[key];
        if(known && known.rev>=rev) continue;
        if(!known && !BDOS_SYNCED_FIELDS.includes(key.slice(5))) continue;
        const g = await S.api('GET', 'api/kv/'+encodeURIComponent(key));
        if(g.status!==200 || g.data.value==null || S.queues[key]) continue;
        S.base[key] = {rev:g.data.rev, value:g.data.value};
        if(bdosApplyRemote(key, g.data.value)) changed.push(key);
      }
      return changed;
    }
  };
  return S;
})();

// The parts of `state` that live in the shared workspace, each saved under 'bdos:'+name.
const BDOS_SYNCED_FIELDS = ['opportunities','proposals','team','activity','yearTargets','activeYear','manualInputs','prepItems','contacts','initiatives','reports','highPotentialThreshold','yearActuals'];
let _bdosRemotePending = false;
function bdosApplyRemote(key, value){
  const field = key.slice(5);
  if(!BDOS_SYNCED_FIELDS.includes(field)) return false;
  let v; try{ v = JSON.parse(value); }catch(e){ return false; }
  state[field] = v;
  _bdosRemotePending = true;
  return true;
}
// Re-render with other people's changes, unless the person is in the middle of something.
function bdosRefreshIfIdle(){
  if(!_bdosRemotePending) return;
  const busy = document.getElementById('modal-root').innerHTML.trim()!=='' ||
    ['reportEditor','customPreview'].includes(state.view) ||
    (document.activeElement && document.activeElement.closest && document.activeElement.closest('#view-root, #topbar') && /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName));
  if(busy) return;
  _bdosRemotePending = false;
  _undoSnap = undoTake();     // don't attribute other people's changes to this person's next action
  render();
}
function bdosStartSync(){
  if(BDOS_STORE.mode!=='server') return;
  const tick = async()=>{
    try{ await BDOS_STORE.pull(); }catch(e){ console.warn('sync failed', e); }
    bdosRefreshIfIdle();
  };
  setInterval(tick, 15000);
  document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') tick(); });
}
let _bdosExpiredShown = false;
function bdosSessionExpired(){
  if(_bdosExpiredShown || !BDOS_STORE.session) return;
  _bdosExpiredShown = true;
  BDOS_STORE.session = null;
  openLoginModal('Your session has ended. Sign in again to keep working — changes you made before this message were saved.');
}

/* ---------- Sign-in (server mode) ---------- */
function openLoginModal(message){
  state.identityRequired = true;
  const last = (function(){ try{ return JSON.parse(localStorage.getItem('bdos-art:bdos:lastUser')||'""'); }catch(e){ return ''; } })();
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay">
    <div class="modal" style="width:480px;">
      <div class="modal-head"><div class="modal-title">Sign in to the TBC Business Development OS</div></div>
      <form class="modal-body" onsubmit="event.preventDefault(); submitLogin();">
        ${message?`<div style="font-size:13px;color:var(--amber);line-height:1.6;margin-bottom:14px;">${esc(message)}</div>`:''}
        <div class="field"><label for="login-name">Your name</label><input type="text" id="login-name" autocomplete="name" value="${esc(last)}" placeholder="e.g. Zeina Zafer" required></div>
        <div class="field"><label for="login-password">Team password</label><input type="password" id="login-password" autocomplete="current-password" required></div>
        <div style="font-size:12px;color:var(--text-3);line-height:1.6;">Your administrator gives editors and viewers different passwords. Every change is recorded under your name.</div>
        <div id="login-error" role="alert" style="color:var(--amber);font-size:13px;margin-top:10px;min-height:18px;"></div>
        <div class="modal-foot" style="padding:0;margin-top:8px;"><button class="btn btn-primary" id="login-btn" type="submit">Sign in</button></div>
      </form>
    </div>
  </div>`;
  setTimeout(()=>{ const el = document.getElementById(last ? 'login-password' : 'login-name'); if(el) el.focus(); }, 60);
}
async function submitLogin(){
  const name = (document.getElementById('login-name').value||'').trim();
  const password = document.getElementById('login-password').value||'';
  const err = document.getElementById('login-error'), btn = document.getElementById('login-btn');
  if(!name){ err.textContent = 'Please enter your name.'; return; }
  btn.disabled = true; err.textContent = '';
  try{
    const r = await fetch('api/login', {method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json','X-BDOS':'1'}, body:JSON.stringify({name, password})});
    const d = await r.json().catch(()=>({}));
    if(r.status!==200){ err.textContent = d.error || 'Sign-in failed.'; btn.disabled = false; return; }
    try{ localStorage.setItem('bdos-art:bdos:lastUser', JSON.stringify(d.name)); }catch(e){}
    location.reload();
  }catch(e){ err.textContent = 'Could not reach the server. Check your connection.'; btn.disabled = false; }
}
function openAccountModal(){
  const s = BDOS_STORE.session || {};
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:440px;">
      <div class="modal-head"><div class="modal-title">Signed in</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body" style="font-size:13px;color:var(--text-2);line-height:1.7;">
        You are signed in as <b style="color:var(--text-1);">${esc(s.name||'')}</b> with <b style="color:var(--text-1);">${s.role==='viewer'?'view-only':'editor'}</b> access.
        ${s.role==='viewer'?'<br>To make changes, sign out and sign in again with the editor password.':''}
      </div>
      <div class="modal-foot"><button class="btn btn-ghost" onclick="closeModal()">Close</button><button class="btn btn-primary" onclick="signOut()">Sign out</button></div>
    </div>
  </div>`;
}
async function signOut(){
  try{ await fetch('api/logout', {method:'POST', credentials:'same-origin', headers:{'X-BDOS':'1'}}); }catch(e){}
  location.reload();
}
function bdosDataUrlToBlob(u){
  const m = /^data:([^;,]*)(;base64)?,([\s\S]*)$/.exec(u||''); if(!m) return null;
  const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]); const bytes = new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], {type:m[1]||'application/octet-stream'});
}
// hand a generated file to the viewer: through the hosted page's `downloads` capability when there is one, otherwise a normal download link
async function bdosSaveFile(filename, data){
  try{
    if(window.claude && typeof window.claude.use==='function'){
      const dl = await window.claude.use('downloads');
      if(dl){
        try{ await dl.save({filename, data}); return true; }
        catch(e){ const c = e && e.code;
          if(c==='declined') return false;
          if(c==='host_unavailable'){ showToast('This device can’t save files — open the page in a browser on a computer.'); return false; }
          if(c==='rejected_extension'){ showToast('That file type can’t be saved from here.'); return false; } }
      }
    }
  }catch(e){}
  const blob = data instanceof Blob ? data : new Blob([data]);
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 4000);
  return true;
}
async function bdosWritePptx(pptx, fileName){
  const blob = await pptx.write({outputType:'blob'});
  return bdosSaveFile(/\.pptx$/i.test(fileName) ? fileName : fileName+'.pptx', blob);
}
