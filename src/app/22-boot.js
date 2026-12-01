/* ===================== BOOT ===================== */
async function boot(){
  const root = document.getElementById('view-root');
  root.innerHTML = `<div class="empty" style="padding-top:120px;"><div class="empty-sub">Loading workspace…</div></div>`;
  await BDOS_STORE.init();
  if(BDOS_STORE.mode==='unconfigured'){
    renderNav();
    root.innerHTML = `<div class="empty" style="padding-top:100px;max-width:640px;margin:0 auto;"><div class="empty-title">BDOS is not set up on this server yet</div><div class="empty-sub" style="line-height:1.7;">${esc(BDOS_STORE.error||'')}<br><br>Whoever manages the Vercel project needs to: add <b>BDOS_SETUP_PASSWORD</b> under Settings → Environment Variables, connect a <b>Neon</b> database under Storage, then redeploy. Nothing has been saved in the meantime.</div></div>`;
    const st = document.getElementById('sync-text'); if(st) st.textContent = 'Not connected';
    return;
  }
  if(BDOS_STORE.mode==='server' && location.hash.startsWith('#invite=')){
    root.innerHTML = '';
    renderNav();
    openInviteModal(decodeURIComponent(location.hash.slice('#invite='.length)));
    return;
  }
  if(BDOS_STORE.mode==='server' && !BDOS_STORE.session){
    root.innerHTML = '';
    renderNav();
    openLoginModal();
    return;
  }
  try{
    await loadAll();
  }catch(e){
    console.error('load failed', e);
    root.innerHTML = `<div class="empty" style="padding-top:120px;"><div class="empty-title">Couldn’t load the workspace</div><div class="empty-sub">${esc(e.message||String(e))}. Refresh the page to try again.</div></div>`;
    return;
  }
  { const st = document.getElementById('sync-text'); if(st) st.textContent = (BDOS_STORE.mode==='artifact'||BDOS_STORE.mode==='server') ? 'Synced to team workspace' : BDOS_STORE.mode==='browser' ? 'Saved in this browser' : 'Not saved — storage is blocked'; }
  _undoSnap = undoTake();
  state.lastUser = await loadKey('bdos:lastUser', '');
  state.lastRole = await loadKey('bdos:lastRole', 'editor');
  state.copilotSeen = await loadKey('bdos:copilotSeen', false);
  installViewerGuards();
  applyRoute(location.hash);
  if(BDOS_STORE.mode==='server'){
    const sess = BDOS_STORE.session;
    state.currentUser = sess.name; state.role = sess.role; state.identityRequired = false;
    saveKey('bdos:lastUser', sess.name);
    render();
    initCopilot();
    bdosStartSync();
  } else {
    render();
    initCopilot();
    openWelcomeModal(false);
  }
}
boot();
