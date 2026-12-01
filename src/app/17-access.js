/* ===================== ADMINISTRATION: TEAM ACCESS (owners) ===================== */
// Owners add people by work email, choose Owner / Editor / Viewer, send them an invite link,
// reset a forgotten password (a new link), or remove access. Changes apply immediately.
function isOwner(){ return BDOS_STORE.mode==='server' && !!BDOS_STORE.session && BDOS_STORE.session.role==='owner'; }

async function loadAccessUsers(){
  state.accessLoading = true;
  const r = await BDOS_STORE.api('GET', 'api/users').catch(()=>({status:0, data:{}}));
  state.accessLoading = false;
  if(r.status===200){ state.accessUsers = r.data.users; state.accessDomains = r.data.domains||[]; state.accessError = ''; }
  else state.accessError = r.data.error || 'Could not load the access list.';
  if(state.view==='access') render();
}

function renderAccess(){
  if(BDOS_STORE.mode!=='server') return `<div class="panel" style="max-width:760px;">
    <div class="panel-title">Team Access is off in this copy</div>
    <div style="font-size:13px;color:var(--text-2);line-height:1.7;margin-top:8px;">
      This copy of BDOS is running without its server, so data stays in this browser and everyone picks their own name and role (the sidebar says <b>Saved in this browser</b>). Personal sign-in and access control switch on when BDOS runs on its server with the database:
      <ol style="margin:10px 0 0 18px;padding:0;">
        <li>In the Vercel project, Settings → Environment Variables: add <b>BDOS_SETUP_PASSWORD</b>.</li>
        <li>Storage → Create Database → <b>Neon</b>, connected to Production.</li>
        <li>Redeploy, open the site, and sign in with your work email. Mostafa and Youssef are owners; the first time, BDOS asks them for the setup password.</li>
        <li>Then Team Access appears here, for owners only: add people as Owner, Editor or Viewer.</li>
      </ol>
    </div>
  </div>`;
  if(!isOwner()) return emptyState('team','Only owners manage access','Ask an owner (for example Mostafa or Youssef) if you need different access.', null, null);
  if(!state.accessUsers && !state.accessLoading) loadAccessUsers();
  if(!state.accessUsers) return `<div class="empty" style="padding-top:80px;"><div class="empty-sub">${state.accessError ? esc(state.accessError) : 'Loading…'}</div></div>`;
  const me = (BDOS_STORE.session.email||'').toLowerCase();
  const domains = state.accessDomains||[];
  const roleSelect = u => u.protectedOwner
    ? `<span class="pill" ${tipAttr('Owner set by the administrator', [], 'Listed in BDOS_OWNER_EMAILS. Always an owner and cannot be removed here, so the workspace can never be locked out.')}>Owner · fixed</span>`
    : `<select class="select" onchange="changeAccessRole('${esc(u.email)}', this.value)" ${u.email===me?'disabled':''}>
        ${['owner','editor','viewer'].map(r=>`<option value="${r}" ${u.role===r?'selected':''}>${bdosRoleLabel(r)}</option>`).join('')}
      </select>`;
  const status = u => {
    const c = u.status==='active' ? 'var(--teal)' : u.status==='invited' ? 'var(--brass-bright)' : 'var(--amber)';
    const label = {active:'Active', invited:'Invite sent', 'invite expired':'Invite expired', 'not set up':'Not set up yet'}[u.status] || u.status;
    return `<span style="color:${c};font-weight:600;">${label}</span>`;
  };
  return `
  <div class="panel">
    <div class="panel-head"><div><div class="panel-title">Add a person</div><div class="panel-title-sm">They get an invite link to choose their own password. Links last 7 days.</div></div></div>
    <form class="field-row" style="align-items:flex-end;" onsubmit="event.preventDefault(); addAccessUser();">
      <div class="field" style="flex:1.2;"><label for="acc-name">Name</label><input type="text" id="acc-name" placeholder="Full name" required></div>
      <div class="field" style="flex:1.6;"><label for="acc-email">Work email</label><input type="email" id="acc-email" placeholder="${domains.length?'name@'+esc(domains[0]):'name@company.com'}" required></div>
      <div class="field" style="flex:.8;"><label for="acc-role">Access</label><select class="input" id="acc-role">
        <option value="editor">Editor</option><option value="viewer">Viewer</option><option value="owner">Owner</option>
      </select></div>
      <div class="field" style="flex:0 0 auto;"><button class="btn btn-primary" type="submit">${ICONS.plus} Add</button></div>
    </form>
    <div class="section-note" style="margin:4px 0 0 0;">Owner: everything, plus this page. Editor: add and change data. Viewer: look, search and export, but change nothing.${domains.length?` Only ${domains.map(d=>'@'+esc(d)).join(', ')} addresses can be added.`:''}</div>
  </div>
  <div class="panel" style="padding:0;">
    <table>
      <thead><tr><th>Person</th><th>Access</th><th>Status</th><th>Last sign-in</th><th></th></tr></thead>
      <tbody>
        ${state.accessUsers.map(u=>`<tr>
          <td><b>${esc(u.name||'—')}</b>${u.email===me?' <span style="color:var(--text-3);font-size:11px;">(you)</span>':''}<div style="color:var(--text-3);font-size:11px;">${esc(u.email)}</div></td>
          <td>${roleSelect(u)}</td>
          <td>${status(u)}</td>
          <td style="color:var(--text-3);font-size:12px;">${u.lastLoginAt?fmtDate(u.lastLoginAt.slice(0,10)):'—'}</td>
          <td style="text-align:right;white-space:nowrap;">
            ${u.status!=='not set up'?`<button class="btn btn-ghost btn-sm" onclick="resetAccessUser('${esc(u.email)}')">${u.status==='active'?'Reset password':'New invite link'}</button>`:''}
            ${!u.protectedOwner && u.email!==me?`<button class="btn btn-danger btn-sm" onclick="removeAccessUser('${esc(u.email)}')">Remove</button>`:''}
          </td>
        </tr>`).join('')}
      </tbody>
    </table>
  </div>`;
}

async function addAccessUser(){
  const v = id=>document.getElementById(id).value.trim();
  const body = {name:v('acc-name'), email:v('acc-email'), role:document.getElementById('acc-role').value};
  const r = await BDOS_STORE.api('POST', 'api/users', body);
  if(r.status!==200){ showToast(r.data.error || 'Could not add them'); return; }
  logActivity('team', `<b>${esc(body.name)}</b> was given ${esc(bdosRoleLabel(body.role))} access`);
  state.accessUsers = null; loadAccessUsers();
  openInviteLinkModal(body.name, r.data.email, r.data.token, r.data.expires, false);
}
async function changeAccessRole(email, role){
  const r = await BDOS_STORE.api('PUT', 'api/users/'+encodeURIComponent(email), {role});
  if(r.status!==200){ showToast(r.data.error || 'Could not change access'); }
  else { showToast(`${email} is now ${bdosRoleLabel(role)}`); logActivity('team', `<b>${esc(email)}</b> now has ${esc(bdosRoleLabel(role))} access`); }
  state.accessUsers = null; loadAccessUsers();
}
async function resetAccessUser(email){
  const u = (state.accessUsers||[]).find(x=>x.email===email) || {};
  if(u.status==='active' && !confirm(`Reset ${u.name||email}'s password? Their current password stops working and they are signed out until they use the new link.`)) return;
  const r = await BDOS_STORE.api('POST', 'api/users/'+encodeURIComponent(email)+'/reset', {});
  if(r.status!==200){ showToast(r.data.error || 'Could not create a new link'); return; }
  state.accessUsers = null; loadAccessUsers();
  openInviteLinkModal(u.name||'', email, r.data.token, r.data.expires, true);
}
async function removeAccessUser(email){
  const u = (state.accessUsers||[]).find(x=>x.email===email) || {};
  if(!confirm(`Remove ${u.name||email}'s access? They are signed out immediately. Their past work stays in the workspace.`)) return;
  const r = await BDOS_STORE.api('DELETE', 'api/users/'+encodeURIComponent(email));
  if(r.status!==200){ showToast(r.data.error || 'Could not remove them'); return; }
  logActivity('team', `<b>${esc(u.name||email)}</b>'s access was removed`);
  state.accessUsers = null; loadAccessUsers();
}

function inviteUrl(token){ return location.origin + location.pathname + '#invite=' + token; }
function openInviteLinkModal(name, email, token, expires, isReset){
  const url = inviteUrl(token);
  state.inviteShare = {
    to:[email], cc:[],
    subject: isReset ? 'Your new BDOS sign-in link' : 'You have access to BDOS, the TBC Business Development OS',
    body: `Hi ${(name||'').split(' ')[0]||'there'},\n\n${isReset ? 'Here is a new link to set your BDOS password:' : 'You now have access to BDOS, our Business Development Operating System. Open this link to choose your password:'}\n\n${url}\n\nThe link works once and expires on ${fmtDate(String(expires).slice(0,10))}. After that, sign in at ${location.origin + location.pathname} with ${email}.\n\n${BDOS_STORE.session.name}`,
  };
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:560px;">
      <div class="modal-head"><div class="modal-title">${isReset?'New sign-in link':'Invite link'} for ${esc(name||email)}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div style="font-size:13px;color:var(--text-2);line-height:1.6;margin-bottom:12px;">Send this link to <b style="color:var(--text-1);">${esc(email)}</b>. It works once and expires on ${fmtDate(String(expires).slice(0,10))}. This is the only time it is shown.</div>
        <div class="field"><input type="text" id="invite-url" value="${esc(url)}" readonly onclick="this.select()"></div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="copyText(document.getElementById('invite-url').value, 'Link copied')">Copy link</button>
        <button class="btn btn-primary" onclick="openShareModal(state.inviteShare)">Send via Outlook</button>
      </div>
    </div>
  </div>`;
}

function copyText(text, done){
  const ok = ()=>showToast(done||'Copied');
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, ()=>fallback());
  else fallback();
  function fallback(){ const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try{ document.execCommand('copy'); ok(); }catch(e){ showToast('Select the text and copy it'); } t.remove(); }
}

/* ---------- Share via Outlook ---------- */
// Opens a ready-written email in Outlook on the web or in the Outlook app (through the computer's
// default mail app). The person reviews it and presses Send; BDOS never sends mail itself.
const MAIL_BODY_LIMIT = 1800;   // longer links are cut off by some mail apps
function outlookLinks(m){
  let body = m.body || '';
  if(body.length > MAIL_BODY_LIMIT) body = body.slice(0, MAIL_BODY_LIMIT - 40).replace(/\n[^\n]*$/, '') + '\n\n… (full list in BDOS)';
  const enc = encodeURIComponent, to = (m.to||[]).filter(Boolean), cc = (m.cc||[]).filter(Boolean);
  const qs = (sep) => [cc.length?`cc=${enc(cc.join(sep))}`:'', `subject=${enc(m.subject||'')}`, `body=${enc(body)}`].filter(Boolean).join('&');
  return {
    web: `https://outlook.office.com/mail/deeplink/compose?to=${enc(to.join(','))}&${qs(',')}`,
    app: `mailto:${to.map(enc).join(',')}?${qs(',')}`,
    body,
  };
}
const splitEmails = s => String(s||'').split(/[,;\s]+/).map(x=>x.trim()).filter(x=>/@/.test(x));
function openShareModal(m){
  state.shareMail = m;
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal" style="width:620px;">
      <div class="modal-head"><div class="modal-title">Share via Outlook</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="field"><label for="mail-to">To</label><input type="text" id="mail-to" value="${esc((m.to||[]).join(', '))}" placeholder="name@theboardconsulting.com"></div>
        <div class="field"><label for="mail-cc">Cc</label><input type="text" id="mail-cc" value="${esc((m.cc||[]).join(', '))}"></div>
        <div class="field"><label for="mail-subject">Subject</label><input type="text" id="mail-subject" value="${esc(m.subject||'')}"></div>
        <div class="field"><label for="mail-body">Message</label><textarea id="mail-body" style="min-height:220px;font-family:var(--font-body);">${esc(m.body||'')}</textarea></div>
        ${m.missing && m.missing.length ? `<div class="section-note" style="margin:0;">No email address on file for ${m.missing.map(esc).join(', ')}. Add it in BD Calibers (edit the person).</div>` : ''}
        <div class="section-note" style="margin:8px 0 0 0;">Outlook opens with this email ready. Check it and press Send there.</div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-ghost" onclick="shareMailCopy()">Copy text</button>
        <button class="btn btn-ghost" onclick="shareMailOpen('app')">Open in Outlook app</button>
        <button class="btn btn-primary" onclick="shareMailOpen('web')">Open in Outlook on the web</button>
      </div>
    </div>
  </div>`;
}
function shareMailRead(){
  const v = id=>document.getElementById(id).value;
  return {to:splitEmails(v('mail-to')), cc:splitEmails(v('mail-cc')), subject:v('mail-subject'), body:v('mail-body')};
}
function shareMailOpen(where){
  const m = shareMailRead();
  if(!m.to.length){ showToast('Add at least one email address in To'); return; }
  const links = outlookLinks(m);
  if(where==='web') window.open(links.web, '_blank', 'noopener');
  else window.location.href = links.app;
  if(links.body.length < (m.body||'').length) showToast('The message was shortened to fit an email link. Use Copy text for the full version.');
  if(state.shareMail && state.shareMail.onSent) state.shareMail.onSent(m);
}
function shareMailCopy(){
  const m = shareMailRead();
  copyText(`To: ${m.to.join(', ')}${m.cc.length?'\nCc: '+m.cc.join(', '):''}\nSubject: ${m.subject}\n\n${m.body}`, 'Email copied. Paste it into Outlook.');
}
