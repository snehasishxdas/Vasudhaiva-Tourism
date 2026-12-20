/* =====================================================================
   Vasudhaiva Tourism - Admin Panel App
   Full website control. All changes go live instantly via the DB.
   ===================================================================== */

const API = window.location.origin;

// ---------- Elements ----------
const loginScreen = document.getElementById('loginScreen');
const adminApp = document.getElementById('adminApp');
const adminLoginForm = document.getElementById('adminLoginForm');
const loginPassword = document.getElementById('loginPassword');
const loginError = document.getElementById('loginError');
const loginBtn = document.getElementById('loginBtn');
const logoutBtn = document.getElementById('logoutBtn');
const sectionPageSelect = document.getElementById('sectionPageSelect');

// ---------- Auth ----------
async function login(password) {
  const res = await fetch(`${API}/admin/api/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) throw new Error(data.error || 'Invalid password');
  return true;
}

async function logout() {
  try {
    await fetch(`${API}/admin/api/logout`, { method: 'POST' });
  } catch (error) {
    console.error('Unable to revoke the admin session:', error);
  } finally {
    adminApp.classList.add('hide');
    loginScreen.classList.remove('hide');
    loginPassword.value = '';
  }
}

async function api(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !(opts.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(`${API}${path}`, { ...opts, headers });
  let data;
  try { data = await res.json(); } catch (e) { data = {}; }
  if (res.status === 401) { logout(); throw new Error('Session expired'); }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// ---------- Boot ----------
async function boot() {
  try {
    // quick verify: fetch stats to validate token
    await api('/admin/api/stats');
    showApp();
  } catch (e) {
    showLogin();
    if (e.message !== 'Session expired') {
      loginError.textContent = `Unable to load the admin panel: ${e.message}`;
      loginError.style.display = 'block';
    }
  }
}

function showLogin() {
  loginScreen.classList.remove('hide');
  adminApp.classList.add('hide');
}
function showApp() {
  loginScreen.classList.add('hide');
  adminApp.classList.remove('hide');
  showSection('dashboard');
  loadStats();
}

if (adminLoginForm) {
  adminLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginBtn.disabled = true;
    loginBtn.textContent = 'Verifying...';
    loginError.style.display = 'none';
    try {
      await login(loginPassword.value);
      showApp();
      loadStats();
    } catch (err) {
      loginError.style.display = 'block';
      loginError.textContent = err.message;
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = 'Unlock Admin';
    }
  });
}
if (logoutBtn) logoutBtn.addEventListener('click', logout);
if (sectionPageSelect) sectionPageSelect.addEventListener('change', loadSections);

// ---------- Section navigation ----------
const navItems = document.querySelectorAll('.nav-item');
navItems.forEach(item => {
  item.addEventListener('click', event => {
    event.preventDefault();
    showSection(item.dataset.section);
  });
});

function showSection(name) {
  // hide all views
  document.querySelectorAll('.admin-view').forEach(v => v.classList.add('hide'));
  // highlight nav
  navItems.forEach(n => n.classList.toggle('active', n.getAttribute('data-section') === name));
  document.getElementById('adminPageTitle').textContent = sectionTitle(name);
  document.getElementById('adminPageSub').textContent = sectionSub(name);
  const view = document.getElementById('view-' + name);
  if (view) view.classList.remove('hide');
  // load data for section
  switch (name) {
    case 'dashboard': loadStats(); break;
    case 'settings': loadSettings(); break;
    case 'pages': loadPages(); break;
    case 'sections': loadPageSelect(); break;
    case 'media': loadMedia(); break;
    case 'navbar': loadNavbar(); break;
    case 'contacts': loadContacts(); break;
  }
}
function sectionTitle(n) {
  const t = { dashboard:'Dashboard', settings:'Site Settings', pages:'Pages', sections:'Sections', media:'Media Library', navbar:'Navbar Menu', contacts:'Contact Messages' };
  return t[n] || n;
}
function sectionSub(n) {
  const t = { dashboard:'Full control over your Vasudhaiva Tourism website.', settings:'Edit site-wide values.', pages:'Manage every webpage.', sections:'Content blocks within each page.', media:'All website images.', navbar:'Menu items shown in the website header.', contacts:'All contact form submissions.' };
  return t[n] || '';
}

// ---------- Stats ----------
async function loadStats() {
  try {
    const data = await api('/admin/api/stats');
    const s = data.stats || {};
    document.getElementById('statPages').textContent = s.pages || 0;
    document.getElementById('statSections').textContent = s.sections || 0;
    document.getElementById('statMedia').textContent = s.media || 0;
    document.getElementById('statContacts').textContent = s.unsolved_contacts || 0;
    document.getElementById('stats').style.display = 'grid';
  } catch (e) { toast(e.message, true); }
}

// ---------- Settings ----------
async function loadSettings() {
  try {
    const data = await api('/admin/api/settings');
    const list = document.getElementById('settingsList');
    list.innerHTML = '';
    for (const s of data.settings) {
      list.innerHTML += settingsRowHTML(s);
    }
    // wire save buttons
    list.querySelectorAll('.btn.save-setting').forEach(btn => {
      btn.addEventListener('click', () => {
        const row = btn.closest('.setting-row');
        const key = row.dataset.key;
        const input = row.querySelector('.setting-input');
        saveSetting(key, input.value);
      });
    });
    list.querySelectorAll('.logo-upload-input').forEach(input => {
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        const row = input.closest('.setting-row');
        const settingInput = row.querySelector('.setting-input');
        const formData = new FormData();
        formData.append('file', file);
        formData.append('alt_text', 'Vasudhaiva Tourism logo');
        try {
          const result = await api('/admin/api/media', { method: 'POST', body: formData });
          if (!result.media || typeof result.media.url !== 'string') {
            throw new Error('Logo upload did not return a media URL.');
          }
          await api('/admin/api/settings/logo_url', {
            method: 'PUT',
            body: JSON.stringify({ setting_value: result.media.url }),
          });
          settingInput.value = result.media.url;
          toast('Logo updated and published');
        } catch (error) {
          toast(error.message, true);
        } finally {
          input.value = '';
        }
      });
    });
  } catch (e) { toast(e.message, true); }
}
function settingsRowHTML(s) {
  const isLogo = s.setting_key === 'logo_url';
  const logoDefaults = ['/assets/logo.svg', '/frontend/assets/logo.svg'];
  const settingValue = isLogo && logoDefaults.includes(s.setting_value)
    ? '/assets/vasudhaiva-logo.png'
    : s.setting_value || '';
  return `
    <div class="setting-row" data-key="${escapeHtml(s.setting_key)}">
      <div class="setting-key">${escapeHtml(s.setting_key)}<small>${escapeHtml(s.setting_key)}</small></div>
      <input type="text" class="setting-input" value="${escapeHtml(settingValue)}">
      ${isLogo ? '<label class="btn btn-outline btn-sm logo-upload">Upload logo<input type="file" class="logo-upload-input" accept="image/jpeg,image/png,image/webp,image/gif" hidden></label>' : ''}
      <button class="btn save-setting btn-sm btn-primary">Save</button>
    </div>
  `;
}
async function saveSetting(key, value) {
  try {
    await api(`/admin/api/settings/${encodeURIComponent(key)}`, {
      method: 'PUT', body: JSON.stringify({ setting_value: value }),
    });
    // refresh navbar if site_name/logo changed
    if (key === 'site_name' || key === 'logo_url') {
      // signal frontend is automatic on next page load (API served)
    }
    toast('Setting saved & live');
  } catch (e) { toast(e.message, true); }
}

// ---------- Pages ----------
async function loadPages() {
  try {
    const data = await api('/admin/api/pages');
    const wrap = document.getElementById('pagesTable');
    if (!data.pages || data.pages.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><span class="emoji">📄</span><p>No pages yet. Add your first page.</p></div>';
      return;
    }
    let html = `<table><thead><tr>
      <th class="t-px">#</th><th>Slug</th><th>Title</th><th>Navbar</th><th>Visible</th><th>Order</th><th class="t-actions">Actions</th>
    </tr></thead><tbody>`;
    data.pages.forEach((p, i) => {
      html += `<tr>
        <td class="t-px">${i+1}</td>
        <td><code style="font-size:0.8rem;color:#475569;">${escapeHtml(p.slug)}</code></td>
        <td>${escapeHtml(p.title)}</td>
        <td><span class="t-badge ${p.is_navbar?'t-badge-true':'t-badge-false'}">${p.is_navbar ? 'Yes' : 'No'}</span></td>
        <td><span class="t-badge ${p.is_visible?'t-badge-true':'t-badge-false'}">${p.is_visible ? 'Yes' : 'No'}</span></td>
        <td>${p.navbar_order}</td>
        <td class="t-actions">
          <button class="btn-icon edit" title="Edit" data-edit-page="${p.id}">✎</button>
          <button class="btn-icon del" title="Delete" data-delete-page="${p.id}">🗑</button>
        </td>
      </tr>`;
    });
    html += '</tbody></table>';
    wrap.innerHTML = html;
    wrap.querySelectorAll('[data-edit-page]').forEach(button => {
      button.addEventListener('click', () => openPageModal(data.pages.find(page => page.id === Number(button.dataset.editPage))));
    });
    wrap.querySelectorAll('[data-delete-page]').forEach(button => {
      button.addEventListener('click', () => deletePage(button.dataset.deletePage));
    });
  } catch (e) { toast(e.message, true); }
}

async function openPageModal(page = null) {
  const isEdit = !!page;
  const content = `
    <div class="modal-header"><h3>${isEdit ? 'Edit Page' : 'Add Page'}</h3></div>
    <div class="modal-body">
      <div class="form-group">
        <label>Slug (URL, e.g. about)</label>
        <input type="text" id="pmSlug" value="${escapeHtml(page ? page.slug : '')}" placeholder="home">
      </div>
      <div class="form-group">
        <label>Page Title</label>
        <input type="text" id="pmTitle" value="${escapeHtml(page ? page.title : '')}" placeholder="About Us">
      </div>
      <div class="row">
        <div class="form-group full">
          <label style="display:flex;align-items:center;gap:6px;">
            <input type="checkbox" id="pmNavbar" ${(page ? page.is_navbar : true)?'checked':''}> Show in navbar
          </label>
          <div class="modal-hint">Appears in the website header menu.</div>
        </div>
      </div>
      <div class="row">
        <div class="form-group">
          <label>Navbar Order</label>
          <input type="number" id="pmOrder" value="${escapeHtml(page ? page.navbar_order : 0)}" min="0">
        </div>
        <div class="form-group">
          <label style="display:flex;align-items:center;gap:6px;">
            <input type="checkbox" id="pmVisible" ${(page&&page.is_visible)!==false?'checked':''}> Visible
          </label>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" id="genericClose">Cancel</button>
      <button class="btn btn-primary" id="pmSave">${isEdit ? 'Update Page' : 'Create Page'}</button>
    </div>
  `;
  openGenericModal(content, async () => {
    const slug = document.getElementById('pmSlug').value;
    const title = document.getElementById('pmTitle').value;
    const isNavbar = document.getElementById('pmNavbar').checked;
    const order = parseInt(document.getElementById('pmOrder').value || '0', 10);
    const visible = document.getElementById('pmVisible').checked;
    if (!slug || !title) {
      toast('Slug and title are required', true);
      return false;
    }
    try {
      if (isEdit) {
        await api(`/admin/api/pages/${page.id}`, { method: 'PUT', body: JSON.stringify({ slug, title, is_navbar: isNavbar, navbar_order: order, is_visible: visible }) });
      } else {
        await api('/admin/api/pages', { method: 'POST', body: JSON.stringify({ slug, title, is_navbar: isNavbar, navbar_order: order, is_visible: visible }) });
      }
      await loadPages();
      toast(isEdit ? 'Page updated & live' : 'Page created & live');
      return true;
    } catch (e) {
      toast(e.message, true);
      return false;
    }
  });
}

async function deletePage(id) {
  if (!confirm('Delete this page? Its sections will also be removed.')) return;
  try {
    await api(`/admin/api/pages/${id}`, { method: 'DELETE' });
    loadPages();
    toast('Page deleted & live');
  } catch (e) { toast(e.message, true); }
}

// ---------- Page select for sections ----------
async function loadPageSelect() {
  try {
    const data = await api('/admin/api/pages');
    const sel = document.getElementById('sectionPageSelect');
    sel.innerHTML = data.pages.map(p => `<option value="${p.id}">${escapeHtml(p.title)}</option>`).join('');
    await loadSections();
  } catch (e) { toast(e.message, true); }
}

// ---------- Sections ----------
async function loadSections() {
  try {
    const pageId = document.getElementById('sectionPageSelect').value;
    if (!pageId) return;
    const data = await api('/admin/api/sections?page_id=' + encodeURIComponent(pageId));
    const wrap = document.getElementById('sectionsTable');
    if (!data.sections || data.sections.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><span class="emoji">🧱</span><p>No sections yet. Add your first section.</p></div>';
      return;
    }
    let html = `<table><thead><tr>
      <th class="t-px">#</th><th>Type</th><th>Title</th><th>Content / Media</th><th>Visible</th><th>Order</th><th class="t-actions">Actions</th>
    </tr></thead><tbody>`;
    data.sections.forEach((s, i) => {
      const preview = (s.media_url || s.content || '').length > 40 ? (s.media_url || s.content || '').slice(0,40)+'…' : (s.media_url || s.content || '—');
      html += `<tr>
        <td class="t-px">${i+1}</td>
        <td><span class="t-badge" style="background:#eef2ff;color:#4338ca;">${escapeHtml(s.section_type)}</span></td>
        <td>${escapeHtml(s.title || '—')}</td>
        <td title="${escapeHtml(s.media_url || s.content || '')}"><code style="font-size:0.78rem;color:#475569;">${escapeHtml(preview)}</code></td>
        <td><span class="t-badge ${s.is_visible?'t-badge-true':'t-badge-false'}">${s.is_visible ? 'Yes' : 'No'}</span></td>
        <td>${s.sort_order}</td>
        <td class="t-actions">
          <button class="btn-icon edit" title="Edit" data-edit-section="${s.id}">✎</button>
          <button class="btn-icon del" title="Delete" data-delete-section="${s.id}">🗑</button>
        </td>
      </tr>`;
    });
    html += '</tbody></table>';
    wrap.innerHTML = html;
    wrap.querySelectorAll('[data-edit-section]').forEach(button => {
      button.addEventListener('click', () => openSectionModal(data.sections.find(section => section.id === Number(button.dataset.editSection))));
    });
    wrap.querySelectorAll('[data-delete-section]').forEach(button => {
      button.addEventListener('click', () => deleteSection(button.dataset.deleteSection));
    });
  } catch (e) { toast(e.message, true); }
}

async function openSectionModal(sec = null) {
  const isEdit = !!sec;
  const pageId = document.getElementById('sectionPageSelect').value;
  if (!pageId) return toast('Select a page first', true);
  let mediaOptions = [];
  try {
    const data = await api('/admin/api/media');
    mediaOptions = data.media || [];
  } catch (error) {
    toast(error.message, true);
  }
  const mediaChoices = mediaOptions.length
    ? mediaOptions.map(media => `<option value="${escapeHtml(media.url)}">${escapeHtml(media.filename || media.url)}</option>`).join('')
    : '<option value="">No uploaded images</option>';
  const types = ['hero','gallery','story','why','features','stats','process','reviews','contact','cta','text','image'];
  const typeChips = types.map(t => `<div class="type-chip ${(sec&&sec.section_type===t)||(!sec&&t==='text')?'selected':''}" data-type="${t}">${escapeHtml(t)}</div>`).join('');
  const contentHtml = `<textarea id="smContent" rows="10" class="full" placeholder="Write copy or edit the structured JSON records">${escapeHtml(sec && sec.section_type!=='image' ? sec.content : '')}</textarea>`;
  const content = `
    <div class="modal-header"><h3>${isEdit ? 'Edit Section' : 'Add Section'}</h3></div>
    <div class="modal-body">
      <div class="form-group">
        <label>Page</label>
        <select id="smPage" disabled>${Array.from(document.getElementById('sectionPageSelect').options).map(o=>`<option value="${o.value}" ${o.selected?'selected':''}>${escapeHtml(o.text)}</option>`).join('')}</select>
      </div>
      <div class="form-group"><label>Section Type</label><div class="section-type" id="typeChips">${typeChips}</div></div>
      <input type="hidden" id="smType" value="${escapeHtml(sec ? sec.section_type : 'text')}">
      <div class="form-group"><label>Section Title</label><input type="text" id="smTitle" value="${escapeHtml(sec ? sec.title : '')}" placeholder="e.g. Our Destinations"></div>
      <div class="form-group">
        <label for="smContent">Content</label>
        ${contentHtml}
        <div class="modal-hint">Use plain text for story copy. Gallery JSON records support title, text, image, category, badge, altitude, coordinates, duration, price and details. Reviews use author, initials, trip, text, category and rating. Features, stats and process sections use JSON records with title and text. Changes are saved to the database and appear on the website.</div>
      </div>
      <div class="form-group" id="mediaUrlGroup" style="${sec&&['hero','image','story','why','cta'].includes(sec.section_type)?'':'display:none'}">
        <label>Image URL</label>
        <input type="text" id="smMediaUrl" value="${escapeHtml(sec ? sec.media_url : '')}" placeholder="/uploads/xxx.jpg">
        <select id="smMediaSelect" aria-label="Choose an uploaded image">
          <option value="">Choose from Media Library</option>${mediaChoices}
        </select>
      </div>
      <div class="row">
        <div class="form-group"><label>Sort Order</label><input type="number" id="smOrder" value="${escapeHtml(sec ? sec.sort_order : 0)}" min="0"></div>
        <div class="form-group"><label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="smVisible" ${(sec&&sec.is_visible)!==false?'checked':''}> Visible</label></div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" id="genericClose">Cancel</button>
      <button class="btn btn-primary" id="smSave">${isEdit ? 'Update Section' : 'Create Section'}</button>
    </div>
  `;
  openGenericModal(content, async () => {
    const type = document.getElementById('smType').value;
    const title = document.getElementById('smTitle').value;
    const contentVal = document.getElementById('smContent').value;
    const order = parseInt(document.getElementById('smOrder').value || '0', 10);
    const visible = document.getElementById('smVisible').checked;
    const mediaUrl = document.getElementById('smMediaUrl') ? document.getElementById('smMediaUrl').value : '';
    if (!title) {
      toast('Title is required', true);
      return false;
    }
    try {
      const body = { page_id: parseInt(pageId,10), section_type: type, title, content: contentVal, media_url: mediaUrl, is_visible: visible, sort_order: order };
      if (isEdit) {
        await api(`/admin/api/sections/${sec.id}`, { method: 'PUT', body: JSON.stringify(body) });
      } else {
        await api('/admin/api/sections', { method: 'POST', body: JSON.stringify(body) });
      }
      await loadSections();
      toast(isEdit ? 'Section updated & live' : 'Section created & live');
      return true;
    } catch (e) {
      toast(e.message, true);
      return false;
    }
  }, () => {
    // type chip selection
    document.querySelectorAll('.type-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.type-chip').forEach(c => c.classList.remove('selected'));
        chip.classList.add('selected');
        document.getElementById('smType').value = chip.getAttribute('data-type');
        const hasImage = ['hero', 'image', 'story', 'why', 'cta'].includes(chip.getAttribute('data-type'));
        document.getElementById('mediaUrlGroup').style.display = hasImage ? '' : 'none';
      });
    });
    document.getElementById('smMediaSelect').addEventListener('change', event => {
      if (event.target.value) document.getElementById('smMediaUrl').value = event.target.value;
    });
  });
}

async function deleteSection(id) {
  if (!confirm('Delete this section?')) return;
  try {
    await api(`/admin/api/sections/${id}`, { method: 'DELETE' });
    loadSections();
    toast('Section deleted & live');
  } catch (e) { toast(e.message, true); }
}

// ---------- Media ----------
async function loadMedia() {
  try {
    const data = await api('/admin/api/media');
    const grid = document.getElementById('mediaGrid');
    if (!data.media || data.media.length === 0) {
      grid.innerHTML = '<div class="empty-state"><span class="emoji">🖼️</span><p>No media uploaded yet.</p></div>';
      return;
    }
    grid.innerHTML = data.media.map(m => `
      <div class="media-item">
        <div class="media-img" style="background-image:url('${escapeHtml(m.url)}')"></div>
        <div class="media-url"><code>${escapeHtml(m.url)}</code><button class="btn btn-outline btn-sm" type="button" data-copy-media="${escapeHtml(m.url)}">Copy URL</button></div>
        <footer>
          <div class="media-name">${escapeHtml(m.filename || m.url)}</div>
          <div class="media-actions">
            <button class="btn-icon del" title="Delete" onclick="deleteMedia(${m.id})">🗑</button>
          </div>
        </footer>
      </div>
    `).join('');
    grid.querySelectorAll('[data-copy-media]').forEach(button => {
      button.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(button.dataset.copyMedia);
          toast('Image URL copied');
        } catch (e) {
          toast('Could not access the clipboard. Copy the URL shown above.', true);
        }
      });
    });
  } catch (e) { toast(e.message, true); }
}

async function openMediaModal() {
  const content = `
    <div class="modal-header"><h3>Upload Image</h3></div>
    <div class="modal-body">
      <div class="form-group">
        <label>Image file</label>
        <input type="file" id="mFile" accept="image/jpeg,image/png,image/webp,image/gif" required>
      </div>
      <div class="form-group">
        <label>Alt text</label>
        <input type="text" id="mAlt" placeholder="Description of the image">
      </div>
      <div class="img-preview" id="mPreview"><p>Select an image to preview</p></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" id="genericClose">Cancel</button>
      <button class="btn btn-primary" id="mSave">Upload Image</button>
    </div>
  `;
  openGenericModal(content, async () => {
    const file = document.getElementById('mFile').files[0];
    if (!file) {
      toast('Choose an image', true);
      return false;
    }
    const form = new FormData();
    form.append('file', file);
    form.append('alt_text', document.getElementById('mAlt').value || '');
    try {
      await api('/admin/api/media', { method: 'POST', body: form });
      await loadMedia();
      toast('Image uploaded & live');
      return true;
    } catch (e) {
      toast(e.message, true);
      return false;
    }
  }, () => {
    const input = document.getElementById('mFile');
    const preview = document.getElementById('mPreview');
    input.addEventListener('change', () => {
      const f = input.files[0];
      if (f) {
        preview.innerHTML = `<img src="${URL.createObjectURL(f)}" alt="preview">`;
        preview.querySelectorAll('p').forEach(p=>p.style.display='none');
      }
    });
  });
}

async function deleteMedia(id) {
  if (!confirm('Delete this image? Sections using it may break.')) return;
  try {
    await api(`/admin/api/media/${id}`, { method: 'DELETE' });
    loadMedia();
    toast('Image deleted & live');
  } catch (e) { toast(e.message, true); }
}

// ---------- Navbar ----------
async function loadNavbar() {
  try {
    const data = await api('/admin/api/navbar');
    const wrap = document.getElementById('navbarTable');
    if (!data.items || data.items.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><span class="emoji">🧭</span><p>No navbar items yet.</p></div>';
      return;
    }
    let html = `<table><thead><tr>
      <th class="t-px">#</th><th>Label</th><th>URL</th><th>Visible</th><th>Order</th><th class="t-actions">Actions</th>
    </tr></thead><tbody>`;
    data.items.forEach((it, i) => {
      html += `<tr>
        <td class="t-px">${i+1}</td>
        <td>${escapeHtml(it.label)}</td>
        <td><code style="font-size:0.8rem;color:#475569;">${escapeHtml(it.url || '#')}</code></td>
        <td><span class="t-badge ${it.is_visible?'t-badge-true':'t-badge-false'}">${it.is_visible ? 'Yes' : 'No'}</span></td>
        <td>${it.sort_order}</td>
        <td class="t-actions">
          <button class="btn-icon edit" title="Edit" data-edit-navbar="${it.id}">✎</button>
          <button class="btn-icon del" title="Delete" data-delete-navbar="${it.id}">🗑</button>
        </td>
      </tr>`;
    });
    html += '</tbody></table>';
    wrap.innerHTML = html;
    wrap.querySelectorAll('[data-edit-navbar]').forEach(button => {
      button.addEventListener('click', () => openNavbarModal(data.items.find(item => item.id === Number(button.dataset.editNavbar))));
    });
    wrap.querySelectorAll('[data-delete-navbar]').forEach(button => {
      button.addEventListener('click', () => deleteNavbar(button.dataset.deleteNavbar));
    });
  } catch (e) { toast(e.message, true); }
}

async function openNavbarModal(it = null) {
  const isEdit = !!it;
  const content = `
    <div class="modal-header"><h3>${isEdit ? 'Edit Menu Item' : 'Add Menu Item'}</h3></div>
    <div class="modal-body">
      <div class="form-group">
        <label>Label (displayed in navbar)</label>
        <input type="text" id="nmLabel" value="${escapeHtml(it ? it.label : '')}" placeholder="Home">
      </div>
      <div class="form-group">
        <label>URL or Page</label>
        <input type="text" id="nmUrl" value="${escapeHtml(it ? it.url : '')}" placeholder="/ or /about">
      </div>
      <div class="row">
        <div class="form-group"><label style="display:flex;align-items:center;gap:6px;"><input type="checkbox" id="nmVisible" ${(it&&it.is_visible)!==false?'checked':''}> Visible</label></div>
        <div class="form-group"><label>Order</label><input type="number" id="nmOrder" value="${escapeHtml(it ? it.sort_order : 0)}" min="0"></div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-outline" id="genericClose">Cancel</button>
      <button class="btn btn-primary" id="nmSave">${isEdit ? 'Update Item' : 'Create Item'}</button>
    </div>
  `;
  openGenericModal(content, async () => {
    const label = document.getElementById('nmLabel').value;
    const url = document.getElementById('nmUrl').value;
    const visible = document.getElementById('nmVisible').checked;
    const order = parseInt(document.getElementById('nmOrder').value || '0', 10);
    if (!label) {
      toast('Label is required', true);
      return false;
    }
    try {
      if (isEdit) {
        await api(`/admin/api/navbar/${it.id}`, { method: 'PUT', body: JSON.stringify({ label, url, is_visible: visible, sort_order: order }) });
      } else {
        await api('/admin/api/navbar', { method: 'POST', body: JSON.stringify({ label, url, is_visible: visible, sort_order: order }) });
      }
      await loadNavbar();
      toast(isEdit ? 'Navbar updated & live' : 'Navbar item added & live');
      return true;
    } catch (e) {
      toast(e.message, true);
      return false;
    }
  });
}

async function deleteNavbar(id) {
  if (!confirm('Remove this navbar item?')) return;
  try {
    await api(`/admin/api/navbar/${id}`, { method: 'DELETE' });
    loadNavbar();
    toast('Navbar item deleted & live');
  } catch (e) { toast(e.message, true); }
}

// ---------- Contacts ----------
async function loadContacts() {
  try {
    const data = await api('/admin/api/contacts');
    const wrap = document.getElementById('contactsTable');
    if (!data.contacts || data.contacts.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><span class="emoji">✉️</span><p>No contact messages yet.</p></div>';
      return;
    }
    let html = `<table><thead><tr>
      <th class="t-px">#</th><th>Name</th><th>Email</th><th>Message</th><th>Status</th><th>Received</th><th class="t-actions">Action</th>
    </tr></thead><tbody>`;
    data.contacts.forEach((c, i) => {
      const solved = c.status === 'solved';
      html += `<tr>
        <td class="t-px">${i+1}</td>
        <td>${escapeHtml(c.name)}</td>
        <td><a href="mailto:${escapeHtml(c.email)}" style="color:var(--primary);font-size:0.88rem;">${escapeHtml(c.email)}</a></td>
        <td><code style="font-size:0.82rem;color:#475569;max-width:260px;display:block;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(c.message || '')}</code></td>
        <td>
          <select class="status-select" data-id="${c.id}" style="padding:4px 8px;border-radius:6px;border:1px solid var(--border);background:${solved?'#dcfce7':'#fff'};color:${solved?'#059669':'#0f172a'};">
            <option value="unsolved" ${!solved?'selected':''}>Unsolved</option>
            <option value="solved" ${solved?'selected':''}>Solved</option>
          </select>
        </td>
        <td style="font-size:0.82rem;color:#64748b;">${new Date(c.created_at).toLocaleString()}</td>
        <td class="t-actions"></td>
      </tr>`;
    });
    html += '</tbody></table>';
    wrap.innerHTML = html;
    wrap.querySelectorAll('.status-select').forEach(sel => {
      sel.addEventListener('change', () => {
        updateContactStatus(sel.getAttribute('data-id'), sel.value);
      });
    });
  } catch (e) { toast(e.message, true); }
}

async function updateContactStatus(id, status) {
  try {
    await api(`/admin/api/contacts/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    toast('Status updated & live');
  } catch (e) {
    toast(e.message, true);
    await loadContacts();
  }
}

// ---------- Generic modal ----------
const genericOverlay = document.getElementById('genericModal');
const genericContent = document.getElementById('genericModalContent');
const genericCloseBtn = document.getElementById('genericModalClose');

function openGenericModal(html, onSave, onShow) {
  genericContent.innerHTML = html;
  genericOverlay.classList.remove('hide');
  if (onShow) onShow();
  document.getElementById('genericClose').onclick = closeGenericModal;
  genericCloseBtn.onclick = closeGenericModal;
  genericOverlay.onclick = event => {
    if (event.target === genericOverlay) closeGenericModal();
  };
  const saveButton = genericContent.querySelector('#smSave, #pmSave, #nmSave, #mSave, #save-btn') ||
    genericContent.querySelector('.btn-primary:last-of-type');
  if (!saveButton) return;
  saveButton.onclick = async () => {
    if (saveButton.disabled) return;
    saveButton.disabled = true;
    try {
      if (await onSave() !== false) closeGenericModal();
    } catch (error) {
      toast(error.message, true);
    } finally {
      saveButton.disabled = false;
    }
  };
}
function closeGenericModal() {
  genericOverlay.classList.add('hide');
}

// ---------- Toast ----------
let toastTimer;
function toast(msg, isError = false) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    Object.assign(el.style, {
      position:'fixed', bottom:'24px', left:'50%', transform:'translateX(-50%)',
      padding:'10px 18px', borderRadius:'10px', color:'#fff', fontSize:'0.9rem',
      fontWeight:'700', zIndex:'9999', boxShadow:'0 8px 24px -6px rgba(2,6,23,0.25)',
      pointerEvents:'none', opacity:'0', transition:'opacity .2s'
    });
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.style.background = isError ? '#dc2626' : '#059669';
  el.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.opacity = '0'; }, 2500);
}

// ---------- Helpers ----------
function escapeHtml(str) {
  if (str == null) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}

// ---------- Boot ----------
boot();
