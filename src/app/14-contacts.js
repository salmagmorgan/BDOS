/* ===================== CONTACTS ===================== */
function contactIndustries(){
  const set = new Set();
  state.contacts.forEach(c=>{ if(c.industry) set.add(c.industry); });
  return Array.from(set).sort();
}
function filteredContacts(){
  let list = state.contacts.slice();
  const f = state.contactFilters;
  if(f.industry!=='All') list = list.filter(c=>c.industry===f.industry);
  if(hasSearch()) list = list.filter(c=>searchMatches(hayOf(c)));
  return list.sort((a,b)=>(a.name||'').localeCompare(b.name||''));
}
function setContactFilter(k,v){ state.contactFilters[k]=v; render(); }
function renderContacts(){
  if(!state.contacts.length){
    return emptyState('contacts','No contacts on record yet','Build a shared address book of clients and industry contacts — name, title, company, industry, email, and phone — so the whole BD team can find the right person fast.', 'openContactModal()', 'Add Contact');
  }
  const list = filteredContacts();
  const industries = contactIndustries();

  const filterBar = `
  <div class="filter-bar">
    <select class="select" onchange="setContactFilter('industry',this.value)">
      <option value="All">All Industries</option>
      ${industries.map(i=>`<option ${state.contactFilters.industry===i?'selected':''}>${esc(i)}</option>`).join('')}
    </select>
    <div style="margin-left:auto;font-size:12px;color:var(--text-3);">${list.length} of ${state.contacts.length} contacts</div>
    <button class="btn btn-primary btn-sm" onclick="openContactModal()">${ICONS.plus} Add Contact</button>
  </div>`;

  const body = `<div class="panel" style="padding:0;">
    <table>
      <thead><tr><th>Name</th><th>Title</th><th>Company</th><th>Industry</th><th>Email</th><th>Phone</th></tr></thead>
      <tbody>
        ${list.length ? list.map(c=>`
        <tr class="row" onclick="openContactModal('${c.id}')">
          <td><span class="avatar" style="width:26px;height:26px;font-size:10px;margin-right:9px;">${initials(c.name||'?')}</span><b>${esc(c.name||'—')}</b></td>
          <td>${esc(c.title||'—')}</td>
          <td>${esc(c.company||'—')}</td>
          <td>${c.industry?`<span class="pill pill-neutral">${esc(c.industry)}</span>`:'—'}</td>
          <td>${c.email?`<a href="mailto:${esc(c.email)}" onclick="event.stopPropagation()" style="color:var(--brass-bright);">${esc(c.email)}</a>`:'—'}</td>
          <td style="font-family:var(--font-mono)">${esc(c.phone||'—')}</td>
        </tr>`).join('') : `<tr><td colspan="6" style="padding:0;border:none;">${emptyState('contacts','No matches','Try adjusting filters or search.', null, null)}</td></tr>`}
      </tbody>
    </table>
  </div>`;

  return filterBar + body;
}
function openContactModal(id){
  const editing = id ? state.contacts.find(c=>c.id===id) : null;
  const c = editing || {id:uid('contact'),name:'',title:'',company:'',industry:'',email:'',phone:'',notes:''};
  document.getElementById('modal-root').innerHTML = `
  <div class="modal-overlay" onclick="if(event.target===this) closeModal()">
    <div class="modal">
      <div class="modal-head"><div class="modal-title">${editing?'Edit Contact':'Add Contact'}</div><div class="close-x" onclick="closeModal()">${ICONS.x}</div></div>
      <div class="modal-body">
        <div class="field-row">
          <div class="field"><label>Name</label><input type="text" id="c-name" value="${esc(c.name)}" placeholder="Full name"></div>
          <div class="field"><label>Title</label><input type="text" id="c-title" value="${esc(c.title)}" placeholder="e.g. Chief Marketing Officer"></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Company Name</label><input type="text" id="c-company" value="${esc(c.company)}" placeholder="Company / organization"></div>
          <div class="field"><label>Industry</label><input type="text" id="c-industry" value="${esc(c.industry)}" placeholder="e.g. Real Estate" list="industry-list">
            <datalist id="industry-list">${SECTORS.map(s=>`<option value="${esc(s)}">`).join('')}</datalist>
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label>Email</label><input type="email" id="c-email" value="${esc(c.email)}" placeholder="name@company.com"></div>
          <div class="field"><label>Number</label><input type="text" id="c-phone" value="${esc(c.phone)}" placeholder="+20 1xx xxx xxxx"></div>
        </div>
        <div class="field"><label>Notes</label><textarea id="c-notes" placeholder="Relationship context, how you met, last touchpoint...">${esc(c.notes||'')}</textarea></div>
      </div>
      <div class="modal-foot">
        ${editing?`<button class="btn btn-danger" onclick="deleteContact('${c.id}')">Delete</button>`:''}
        <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" onclick="saveContact('${c.id}', ${editing?'true':'false'})">${editing?'Save Changes':'Add Contact'}</button>
      </div>
    </div>
  </div>`;
}
function saveContact(id, editing){
  const name = document.getElementById('c-name').value.trim();
  if(!name){ showToast('Name is required'); return; }
  const rec = {
    id, name,
    title: document.getElementById('c-title').value.trim(),
    company: document.getElementById('c-company').value.trim(),
    industry: document.getElementById('c-industry').value.trim(),
    email: document.getElementById('c-email').value.trim(),
    phone: document.getElementById('c-phone').value.trim(),
    notes: document.getElementById('c-notes').value.trim(),
  };
  if(editing){
    const idx = state.contacts.findIndex(c=>c.id===id);
    state.contacts[idx] = rec;
    logActivity('update', `<b>${esc(name)}</b>'s contact details were updated`);
  } else {
    state.contacts.unshift(rec);
    logActivity('create', `<b>${esc(name)}</b>${rec.company?` (${esc(rec.company)})`:''} added to Contacts`);
  }
  saveKey('bdos:contacts', state.contacts);
  closeModal(); render();
  showToast(editing?'Contact updated':'Contact added');
}
function deleteContact(id){
  const c = state.contacts.find(x=>x.id===id);
  state.contacts = state.contacts.filter(x=>x.id!==id);
  saveKey('bdos:contacts', state.contacts);
  if(c) logActivity('update', `<b>${esc(c.name)}</b> was removed from Contacts`);
  closeModal(); render();
  showToast('Contact deleted');
}
