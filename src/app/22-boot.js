/* ===================== BOOT ===================== */
async function boot(){
  const root = document.getElementById('view-root');
  root.innerHTML = `<div class="empty" style="padding-top:120px;"><div class="empty-sub">Loading workspace…</div></div>`;
  await loadAll();
  { const st = document.getElementById('sync-text'); if(st) st.textContent = BDOS_STORE.mode==='artifact' ? 'Synced to team workspace' : BDOS_STORE.mode==='browser' ? 'Saved in this browser' : 'Not saved — storage is blocked'; }
  _undoSnap = undoTake();
  state.lastUser = await loadKey('bdos:lastUser', '');
  state.lastRole = await loadKey('bdos:lastRole', 'editor');
  state.copilotKey = await loadKey('bdos:copilotKey', '');
  state.copilotModel = await loadKey('bdos:copilotModel', 'claude-sonnet-5-5');
  state.copilotSeen = await loadKey('bdos:copilotSeen', false);
  installViewerGuards();
  render();
  initCopilot();
  openWelcomeModal(false);
}
boot();
