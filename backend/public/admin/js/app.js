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
const SOCIAL_LINK_ORDER = ['instagram', 'facebook', 'whatsapp', 'email', 'phone'];
const SOCIAL_LINK_LABELS = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  whatsapp: 'WhatsApp',
  email: 'Email',
  phone: 'Phone',
};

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

const adminThemeToggle = document.getElementById('adminThemeToggle');
function updateAdminThemeBtn() {
  const isLight = document.documentElement.getAttribute('data-theme') === 'light';
  if (adminThemeToggle) {
    adminThemeToggle.textContent = isLight ? '🌙 Dark Theme' : '☀ Light Theme';
  }
}
if (adminThemeToggle) {
  updateAdminThemeBtn();
  adminThemeToggle.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('vt_theme', next); } catch {}
    updateAdminThemeBtn();
  });
}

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
    case 'destinations': loadDestinations(); break;
    case 'team': loadTeam(); break;
    case 'media': loadMedia(); break;
    case 'navbar': loadNavbar(); break;
    case 'contacts': loadContacts(); break;
    case 'reviews': loadReviews(); break;
  }
}
function sectionTitle(n) {
  const t = { dashboard:'Dashboard', settings:'Site Settings', pages:'Pages', sections:'Sections', destinations:'Destinations', team:'Team Members', media:'Media Library', navbar:'Navbar Menu', contacts:'Contact Messages', reviews:'Traveller Reviews' };
  return t[n] || n;
}
function sectionSub(n) {
  const t = { dashboard:'Full control over your Vasudhaiva Tourism Pvt. Ltd. website.', settings:'Edit site-wide values, contact details, social links and the departure season.', pages:'Manage every webpage.', sections:'Content blocks within each page.', destinations:'Manage rich destination package cards, day-wise plans, inclusions, exclusions & itineraries.', team:'Add, edit, reorder, or remove detailed team profiles displayed on the /team page.', media:'Browse and edit website images, grouped by the page and section using them.', navbar:'Menu items shown in the website header.', contacts:'All contact form submissions.', reviews:'Moderate traveller reviews before they appear publicly.' };
  return t[n] || '';
}

// ---------- Stats ----------
async function loadStats() {
  try {
    const data = await api('/admin/api/stats');
    const s = data.stats || {};
    document.getElementById('statPages').textContent = s.pages || 0;
    document.getElementById('statSections').textContent = s.sections || 0;
    const statTeam = document.getElementById('statTeam');
    if (statTeam) statTeam.textContent = s.team || 0;
    const statDest = document.getElementById('statDestinations');
    if (statDest) statDest.textContent = s.destinations || 0;
    document.getElementById('statMedia').textContent = s.media || 0;
    document.getElementById('statContacts').textContent = s.unsolved_contacts || 0;
    document.getElementById('statReviews').textContent = s.pending_reviews || 0;
    const smtpBadge = document.getElementById('smtpBadge');
    if (smtpBadge) {
      smtpBadge.textContent = s.smtp_active ? '● SMTP Active' : '○ SMTP Offline';
    }
    document.getElementById('stats').hidden = false;
  } catch (e) { toast(e.message, true); }
}

// ---------- Settings ----------
async function loadSettings() {
  try {
    const data = await api('/admin/api/settings');
    const list = document.getElementById('settingsList');
    const orderSetting = data.settings.find(setting => setting.setting_key === 'social_links_order');
    list.innerHTML = socialLinksOrderHTML(orderSetting?.setting_value || '');
    for (const s of data.settings) {
      if (['social_email_url', 'social_phone_url', 'social_links_order'].includes(s.setting_key)) continue;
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
    const socialOrderRow = list.querySelector('.social-link-order-row');
    if (socialOrderRow) bindSocialLinkOrder(socialOrderRow);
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
function normalizeSocialLinkOrder(value) {
  const parsed = String(value || '').split(',').map(item => item.trim());
  const unique = parsed.filter((item, index) =>
    SOCIAL_LINK_ORDER.includes(item) && parsed.indexOf(item) === index
  );
  return [...unique, ...SOCIAL_LINK_ORDER.filter(item => !unique.includes(item))];
}
function socialLinksOrderHTML(value) {
  const order = normalizeSocialLinkOrder(value);
  return `
    <div class="setting-row social-link-order-row" data-key="social_links_order">
      <div class="setting-key">Social icon order<small>Use the arrows to choose the order shown on Home and Contact.</small></div>
      <div class="social-order-list">${socialOrderItemsHTML(order)}</div>
      <input type="hidden" class="setting-input" value="${order.join(',')}">
      <button class="btn save-setting btn-sm btn-primary">Save order</button>
    </div>
  `;
}
function socialOrderItemsHTML(order) {
  return order.map((item, index) => `
    <div class="social-order-item">
      <span>${SOCIAL_LINK_LABELS[item]}</span>
      <div>
        <button type="button" class="btn-icon social-order-move" data-index="${index}" data-direction="up" aria-label="Move ${SOCIAL_LINK_LABELS[item]} up" ${index === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="btn-icon social-order-move" data-index="${index}" data-direction="down" aria-label="Move ${SOCIAL_LINK_LABELS[item]} down" ${index === order.length - 1 ? 'disabled' : ''}>↓</button>
      </div>
    </div>
  `).join('');
}
function bindSocialLinkOrder(row) {
  row.querySelectorAll('.social-order-move').forEach(button => {
    button.addEventListener('click', () => {
      const input = row.querySelector('.setting-input');
      const order = normalizeSocialLinkOrder(input.value);
      const index = Number(button.dataset.index);
      const target = button.dataset.direction === 'up' ? index - 1 : index + 1;
      if (target < 0 || target >= order.length) return;
      [order[index], order[target]] = [order[target], order[index]];
      input.value = order.join(',');
      row.querySelector('.social-order-list').innerHTML = socialOrderItemsHTML(order);
      bindSocialLinkOrder(row);
    });
  });
}
function settingsRowHTML(s) {
  const settingLabels = {
    contact_phone: 'Call button number',
    contact_phone_2: 'Additional phone number 2',
    contact_phone_3: 'Additional phone number 3',
    social_instagram_url: 'Instagram link',
    social_facebook_url: 'Facebook link',
    social_whatsapp_url: 'WhatsApp button link',
    departure_season: 'Departure season',
    contact_email: 'Email button recipient',
    address: 'Business address',
  };
  const settingHints = {
    contact_phone: 'Used by call buttons. Include country code, for example +91 8584071770.',
    contact_email: 'Used by the email buttons and displayed contact details.',
    social_instagram_url: 'Use an official instagram.com profile URL.',
    social_facebook_url: 'Use an official facebook.com page URL.',
    social_whatsapp_url: 'Use a wa.me link with the full country code, e.g. https://wa.me/919432110710.',
    departure_season: 'Shown in the departure callout on the site.',
  };
  const isLogo = s.setting_key === 'logo_url';
  const logoDefaults = ['/assets/logo.svg', '/frontend/assets/logo.svg'];
  const settingValue = isLogo && logoDefaults.includes(s.setting_value)
    ? '/assets/vasudhaiva-logo.png'
    : s.setting_value || '';
  return `
    <div class="setting-row" data-key="${escapeHtml(s.setting_key)}">
      <div class="setting-key">${escapeHtml(settingLabels[s.setting_key] || s.setting_key)}<small>${escapeHtml(settingHints[s.setting_key] || s.setting_key)}</small></div>
      <input type="text" class="setting-input" aria-label="${escapeHtml(settingLabels[s.setting_key] || s.setting_key)}" placeholder="${s.setting_key === 'departure_season' ? '2027 season' : s.setting_key === 'contact_phone' ? '+91 8584071770' : s.setting_key === 'contact_email' ? 'info@vasudhaivatourism.com' : s.setting_key.includes('social_') ? 'Paste the full link here' : ''}" value="${escapeHtml(settingValue)}">
      ${isLogo ? '<label class="btn btn-outline btn-sm logo-upload">Upload logo<input type="file" class="logo-upload-input" accept=".jpg,.jpeg,.png,image/jpeg,image/png" hidden></label>' : ''}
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
      <th class="t-px">#</th><th>Slug</th><th>Title</th><th>Navbar</th><th>Visible</th><th class="t-actions">Actions</th>
    </tr></thead><tbody>`;
    data.pages.forEach((p, i) => {
      html += `<tr>
        <td class="t-px">${i+1}</td>
        <td><code style="font-size:0.8rem;color:#475569;">${escapeHtml(p.slug)}</code></td>
        <td>${escapeHtml(p.title)}</td>
        <td><span class="t-badge ${p.is_navbar?'t-badge-true':'t-badge-false'}">${p.is_navbar ? 'Yes' : 'No'}</span></td>
        <td><span class="t-badge ${p.is_visible?'t-badge-true':'t-badge-false'}">${p.is_visible ? 'Yes' : 'No'}</span></td>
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
          <label style="display:flex;align-items:center;gap:6px;">
            <input type="checkbox" id="pmVisible" ${(page&&page.is_visible)!==false?'checked':''}> Visible
          </label>
        </div>
      </div>
      <input type="hidden" id="pmOrder" value="${escapeHtml(page ? page.navbar_order : 0)}">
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
      <th class="t-px">#</th><th>Type</th><th>Title</th><th>Content / Media</th><th>Visible</th><th>Position</th><th>Move</th><th class="t-actions">Actions</th>
    </tr></thead><tbody>`;
    data.sections.forEach((s, i) => {
      const preview = (s.media_url || s.content || '').length > 40 ? (s.media_url || s.content || '').slice(0,40)+'…' : (s.media_url || s.content || '—');
      html += `<tr>
        <td class="t-px">${i+1}</td>
        <td><span class="t-badge" style="background:#eef2ff;color:#4338ca;">${escapeHtml(s.section_type)}</span></td>
        <td>${escapeHtml(s.title || '—')}</td>
        <td title="${escapeHtml(s.media_url || s.content || '')}"><code style="font-size:0.78rem;color:#475569;">${escapeHtml(preview)}</code></td>
        <td><span class="t-badge ${s.is_visible?'t-badge-true':'t-badge-false'}">${s.is_visible ? 'Yes' : 'No'}</span></td>
        <td>${i + 1}</td>
        <td>
          <button class="btn-icon" type="button" title="Move up" aria-label="Move section up" data-move-section="${s.id}" data-direction="up" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn-icon" type="button" title="Move down" aria-label="Move section down" data-move-section="${s.id}" data-direction="down" ${i === data.sections.length - 1 ? 'disabled' : ''}>↓</button>
        </td>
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
    wrap.querySelectorAll('[data-move-section]').forEach(button => {
      button.addEventListener('click', () => moveSection(button.dataset.moveSection, button.dataset.direction));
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
    ? mediaOptions.map(media => `<option value="${escapeHtml(media.url)}">${escapeHtml([media.page_title, media.section_title, media.filename].filter(Boolean).join(' · ') || media.url)}</option>`).join('')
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
        <div class="modal-hint">Use plain text for story copy. Gallery JSON records support title, text, image, category, badge, altitude, coordinates, duration, price and details. Customer reviews are submitted on the Reviews page and managed in Traveller Reviews. Features, stats and process sections use JSON records with title and text. Changes are saved to the database and appear on the website.</div>
      </div>
      <div class="form-group" id="mediaUrlGroup" style="${sec&&['hero','image','story','why','cta'].includes(sec.section_type)?'':'display:none'}">
        <label>Image URL</label>
        <input type="text" id="smMediaUrl" value="${escapeHtml(sec ? sec.media_url : '')}" placeholder="/uploads/xxx.jpg">
        <select id="smMediaSelect" aria-label="Choose an uploaded image">
          <option value="">Choose from Media Library</option>${mediaChoices}
        </select>
      </div>
      <div class="row">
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
    const visible = document.getElementById('smVisible').checked;
    const mediaUrl = document.getElementById('smMediaUrl') ? document.getElementById('smMediaUrl').value : '';
    if (!title) {
      toast('Title is required', true);
      return false;
    }
    try {
      const body = { page_id: parseInt(pageId,10), section_type: type, title, content: contentVal, media_url: mediaUrl, is_visible: visible };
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

async function moveSection(id, direction) {
  try {
    await api(`/admin/api/sections/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ direction }),
    });
    await loadSections();
    toast('Section order saved & live');
  } catch (e) { toast(e.message, true); }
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
      grid.innerHTML = '<div class="empty-state"><span class="emoji">🖼️</span><p>No website images are indexed yet.</p></div>';
      return;
    }
    grid.innerHTML = data.media.map(m => `
      <div class="media-item">
        <div class="media-img"><img src="${escapeHtml(m.url)}" alt="${escapeHtml(m.alt_text || m.filename || '')}" loading="lazy"></div>
        <div class="media-url"><code>${escapeHtml(m.url)}</code><button class="btn btn-outline btn-sm" type="button" data-copy-media="${escapeHtml(m.url)}">Copy URL</button></div>
        <footer>
          <div class="media-name" title="${escapeHtml([m.page_title, m.section_title].filter(Boolean).join(' · '))}">
            ${escapeHtml(m.filename || m.url)}
            <small>${escapeHtml([m.page_title, m.section_title].filter(Boolean).join(' · ') || 'Unassigned')}</small>
          </div>
          <div class="media-actions">
            <button class="btn-icon edit" title="Edit image details" data-edit-media="${m.id}">✎</button>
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
    grid.querySelectorAll('[data-edit-media]').forEach(button => {
      button.addEventListener('click', () => openMediaEdit(data.media.find(media => media.id === Number(button.dataset.editMedia))));
    });
  } catch (e) { toast(e.message, true); }
}

async function openMediaModal() {
  let pages = [];
  try {
    pages = (await api('/admin/api/pages')).pages || [];
  } catch (error) {
    toast(error.message, true);
    return;
  }
  const content = `
    <div class="modal-header"><h3>Upload Image</h3></div>
    <div class="modal-body">
      <div class="form-group">
        <label>Image file</label>
        <input type="file" id="mFile" accept=".jpg,.jpeg,.png,image/jpeg,image/png" required>
      </div>
      <div class="form-group">
        <label>Alt text</label>
        <input type="text" id="mAlt" placeholder="Description of the image">
      </div>
      <div class="row">
        <div class="form-group">
          <label for="mPage">Page (optional)</label>
          <select id="mPage"><option value="">Not assigned</option>${pages.map(page => `<option value="${escapeHtml(page.id)}" data-slug="${escapeHtml(page.slug)}">${escapeHtml(page.title)}</option>`).join('')}</select>
        </div>
        <div class="form-group">
          <label for="mSection">Section (optional)</label>
          <select id="mSection"><option value="">Choose a page first</option></select>
        </div>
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
    const pageSelect = document.getElementById('mPage');
    const selectedPage = pageSelect.options[pageSelect.selectedIndex];
    if (selectedPage && selectedPage.dataset.slug) form.append('page_slug', selectedPage.dataset.slug);
    const sectionId = document.getElementById('mSection').value;
    if (sectionId) form.append('section_id', sectionId);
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
    document.getElementById('mPage').addEventListener('change', event => {
      void loadMediaSectionOptions(event.target.value);
    });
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

async function loadMediaSectionOptions(pageId) {
  const select = document.getElementById('mSection');
  if (!select) return;
  if (!pageId) {
    select.innerHTML = '<option value="">Not assigned</option>';
    return;
  }
  try {
    const data = await api(`/admin/api/sections?page_id=${encodeURIComponent(pageId)}`);
    select.innerHTML = '<option value="">Not assigned</option>' +
      (data.sections || []).map(section => `<option value="${section.id}">${escapeHtml(section.title || section.section_type)}</option>`).join('');
  } catch (error) {
    toast(error.message, true);
  }
}

function openMediaEdit(media) {
  if (!media) return;
  const content = `
    <div class="modal-header"><h3>Edit Image Details</h3></div>
    <div class="modal-body">
      <div class="form-group"><label for="mediaFilename">Filename / label</label><input id="mediaFilename" maxlength="255" value="${escapeHtml(media.filename || '')}" required></div>
      <div class="form-group"><label for="mediaAltText">Alt text</label><input id="mediaAltText" maxlength="255" value="${escapeHtml(media.alt_text || '')}"></div>
      <div class="form-group"><label for="mediaFile">Replace image (JPG, JPEG or PNG)</label><input id="mediaFile" type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png"></div>
      <div class="img-preview" id="mediaEditPreview"><img src="${escapeHtml(media.url)}" alt="${escapeHtml(media.alt_text || media.filename || '')}" style="display:block"></div>
      <div class="modal-hint">To use a different picture in a page, choose its URL from Media Library in that page's section editor.</div>
    </div>
    <div class="modal-footer"><button class="btn btn-outline" id="genericClose">Cancel</button><button class="btn btn-primary" id="mediaEditSave">Save details</button></div>`;
  openGenericModal(content, async () => {
    try {
      const form = new FormData();
      form.append('filename', document.getElementById('mediaFilename').value);
      form.append('alt_text', document.getElementById('mediaAltText').value);
      const file = document.getElementById('mediaFile').files[0];
      if (file) form.append('file', file);
      await api(`/admin/api/media/${media.id}`, {
        method: 'PUT',
        body: form,
      });
      await loadMedia();
      toast(file ? 'Image replaced & live' : 'Image details saved');
      return true;
    } catch (error) {
      toast(error.message, true);
      return false;
    }
  }, () => {
    const input = document.getElementById('mediaFile');
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return;
      const preview = document.getElementById('mediaEditPreview');
      preview.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="Image preview" style="display:block">`;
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
      <th class="t-px">#</th><th>Label</th><th>URL</th><th>Visible</th><th class="t-actions">Actions</th>
    </tr></thead><tbody>`;
    data.items.forEach((it, i) => {
      html += `<tr>
        <td class="t-px">${i+1}</td>
        <td>${escapeHtml(it.label)}</td>
        <td><code style="font-size:0.8rem;color:#475569;">${escapeHtml(it.url || '#')}</code></td>
        <td><span class="t-badge ${it.is_visible?'t-badge-true':'t-badge-false'}">${it.is_visible ? 'Yes' : 'No'}</span></td>
        <td class="t-actions">
          <button class="btn-icon reorder" title="Move ${escapeHtml(it.label)} up" aria-label="Move ${escapeHtml(it.label)} up" data-move-navbar="${it.id}" data-direction="up" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn-icon reorder" title="Move ${escapeHtml(it.label)} down" aria-label="Move ${escapeHtml(it.label)} down" data-move-navbar="${it.id}" data-direction="down" ${i === data.items.length - 1 ? 'disabled' : ''}>↓</button>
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
    wrap.querySelectorAll('[data-move-navbar]').forEach(button => {
      button.addEventListener('click', () => moveNavbarItem(button.dataset.moveNavbar, button.dataset.direction));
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
    if (!label) {
      toast('Label is required', true);
      return false;
    }
    try {
      if (isEdit) {
        await api(`/admin/api/navbar/${it.id}`, { method: 'PUT', body: JSON.stringify({ label, url, is_visible: visible }) });
      } else {
        await api('/admin/api/navbar', { method: 'POST', body: JSON.stringify({ label, url, is_visible: visible }) });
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

async function moveNavbarItem(id, direction) {
  try {
    await api(`/admin/api/navbar/${id}/move`, { method: 'POST', body: JSON.stringify({ direction }) });
    await loadNavbar();
    toast('Navbar order updated & live');
  } catch (error) {
    toast(error.message, true);
  }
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
let currentContacts = [];
async function loadContacts() {
  try {
    const data = await api('/admin/api/contacts');
    currentContacts = data.contacts || [];
    const wrap = document.getElementById('contactsTable');
    if (!currentContacts.length) {
      wrap.innerHTML = '<div class="empty-state"><span class="emoji">✉️</span><p>No contact messages yet.</p></div>';
      return;
    }
    const labelMap = {
      unread: 'Unread',
      unsolved: 'Unread',
      seen: 'Unsolved (Seen)',
      solved: 'Solved',
    };
    let html = `<table><thead><tr>
      <th class="t-px">#</th><th>Name</th><th>Email / Phone</th><th>Message</th><th>Status</th><th>Received</th><th class="t-actions">Actions</th>
    </tr></thead><tbody>`;
    currentContacts.forEach((c, i) => {
      const normalizedStatus = c.status === 'unsolved' ? 'unread' : (c.status || 'unread');
      html += `<tr>
        <td class="t-px">${i+1}</td>
        <td><strong>${escapeHtml(c.name)}</strong>${c.replied_at ? `<small style="display:block;color:#54d6a0;font-size:10px;margin-top:3px;">Replied</small>` : ''}</td>
        <td>
          <a href="mailto:${escapeHtml(c.email)}" style="color:var(--primary);font-size:0.86rem;">${escapeHtml(c.email)}</a>
          ${c.phone ? `<small style="display:block;color:#8d9aac;font-size:11px;margin-top:2px;">${escapeHtml(c.phone)}</small>` : ''}
        </td>
        <td><code style="font-size:0.8rem;max-width:250px;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(c.message || '')}</code></td>
        <td>
          <span class="c-status-badge c-status-${normalizedStatus}">${labelMap[normalizedStatus] || 'Unread'}</span>
          <select class="status-select" data-id="${c.id}" style="display:block;margin-top:4px;">
            <option value="unread" ${normalizedStatus === 'unread' ? 'selected' : ''}>Unread</option>
            <option value="seen" ${normalizedStatus === 'seen' ? 'selected' : ''}>Unsolved (Seen)</option>
            <option value="solved" ${normalizedStatus === 'solved' ? 'selected' : ''}>Solved</option>
          </select>
        </td>
        <td style="font-size:0.8rem;color:#9da9b8;white-space:nowrap;">${new Date(c.created_at).toLocaleString()}</td>
        <td class="t-actions">
          <button class="btn-icon reply" title="View &amp; Reply via Email" aria-label="View and reply" data-reply-contact="${c.id}">↩</button>
          <button class="btn-icon del" title="Delete contact message" aria-label="Delete contact message" data-delete-contact="${c.id}">🗑</button>
        </td>
      </tr>`;
    });
    html += '</tbody></table>';
    wrap.innerHTML = html;
    wrap.querySelectorAll('.status-select').forEach(sel => {
      sel.addEventListener('change', () => {
        updateContactStatus(sel.getAttribute('data-id'), sel.value);
      });
    });
    wrap.querySelectorAll('[data-reply-contact]').forEach(button => {
      button.addEventListener('click', () => openContactReplyModal(Number(button.dataset.replyContact)));
    });
    wrap.querySelectorAll('[data-delete-contact]').forEach(button => {
      button.addEventListener('click', () => deleteContact(button.dataset.deleteContact));
    });
  } catch (e) { toast(e.message, true); }
}

async function openContactReplyModal(id) {
  const c = currentContacts.find(item => item.id === id);
  if (!c) return;
  // Automatically mark unread enquiries as seen ("Unsolved (Seen)") when opened
  if (c.status === 'unread' || c.status === 'unsolved' || !c.status) {
    try {
      await api(`/admin/api/contacts/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'seen' }) });
      c.status = 'seen';
      loadContacts();
      loadStats();
    } catch {}
  }
  const defaultSubject = c.reply_subject || `Re: Your Travel Enquiry — Vasudhaiva Tourism Pvt. Ltd.`;
  const html = `
    <div class="modal-header">
      <h3>Enquiry from ${escapeHtml(c.name)}</h3>
      <button type="button" id="genericClose" class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="contact-detail-meta">
        <span><strong>Email:</strong> ${escapeHtml(c.email)}</span>
        ${c.phone ? `<span><strong>Phone:</strong> ${escapeHtml(c.phone)}</span>` : ''}
        <span><strong>Received:</strong> ${new Date(c.created_at).toLocaleString()}</span>
      </div>
      <div class="contact-detail-box">${escapeHtml(c.message || '')}</div>
      ${c.reply_message ? `<div class="reply-history-box"><strong>Previous Reply (${c.replied_at ? new Date(c.replied_at).toLocaleString() : ''}):</strong>\n${escapeHtml(c.reply_message)}</div>` : ''}
      <div class="form-group">
        <label for="replySubject">Email Subject</label>
        <input type="text" id="replySubject" maxlength="200" value="${escapeHtml(defaultSubject)}" required>
      </div>
      <div class="form-group">
        <label for="replyBody">Reply Message (sent from tourismvasudhaiva@gmail.com)</label>
        <textarea id="replyBody" rows="6" maxlength="10000" placeholder="Write your personalized reply to ${escapeHtml(c.name)}..." required></textarea>
      </div>
      <div class="form-group">
        <label class="checkbox-inline"><input type="checkbox" id="replyMarkSolved" checked> Mark this enquiry as <strong>Solved</strong> after sending</label>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-outline" onclick="closeGenericModal()">Close</button>
      <button type="button" class="btn btn-primary" id="save-btn">Send Email Reply ↗</button>
    </div>
  `;
  openGenericModal(html, async () => {
    const subject = document.getElementById('replySubject').value.trim();
    const message = document.getElementById('replyBody').value.trim();
    const markSolved = document.getElementById('replyMarkSolved').checked;
    if (!subject || !message) {
      toast('Enter both subject and reply message.', true);
      return false;
    }
    const saveBtn = document.getElementById('save-btn');
    if (saveBtn) saveBtn.textContent = 'Sending...';
    await api(`/admin/api/contacts/${c.id}/reply`, {
      method: 'POST',
      body: JSON.stringify({ subject, message, mark_solved: markSolved }),
    });
    await loadContacts();
    await loadStats();
    toast(`Reply emailed to ${c.email}`);
  });
}

async function updateContactStatus(id, status) {
  try {
    await api(`/admin/api/contacts/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    await loadContacts();
    await loadStats();
    toast('Status updated & notified');
  } catch (e) {
    toast(e.message, true);
    await loadContacts();
  }
}

async function deleteContact(id) {
  if (!confirm('Permanently delete this contact message from the database?')) return;
  try {
    await api(`/admin/api/contacts/${id}`, { method: 'DELETE' });
    await loadContacts();
    await loadStats();
    toast('Contact message deleted');
  } catch (error) {
    toast(error.message, true);
  }
}

// ---------- Destinations (rich package manager) ----------
let currentDestinations = [];
async function loadDestinations() {
  try {
    const data = await api('/admin/api/destinations');
    currentDestinations = data.destinations || [];
    const grid = document.getElementById('destinationsGrid');
    if (!grid) return;
    if (!currentDestinations.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><span class="emoji">🏔️</span><p>No destination packages yet.</p></div>';
      return;
    }
    grid.innerHTML = currentDestinations.map((d, index) => `
      <article class="team-admin-card">
        <div class="team-admin-photo" style="aspect-ratio:16/10;">
          <img src="${escapeHtml(d.hero_image || '')}" alt="${escapeHtml(d.name)}">
        </div>
        <div class="team-admin-info">
          <strong>${escapeHtml(d.name)}</strong>
          <span>${escapeHtml(d.region)} · ${escapeHtml(d.duration || 'Custom')}</span>
          <span style="font-family:monospace;font-size:11px;">${escapeHtml(d.code || '')} · ${escapeHtml(d.price_display || 'On Request')}</span>
          <div class="team-admin-meta">
            <span class="t-badge t-badge-${d.is_visible ? 'true' : 'false'}">${d.is_visible ? 'Live' : 'Hidden'}</span>
            ${d.is_featured_home ? '<span class="t-badge t-badge-true">Home</span>' : ''}
            <a href="/destination/${encodeURIComponent(d.slug)}" target="_blank" style="font-size:11px;color:var(--primary);font-weight:700;">Preview ↗</a>
          </div>
        </div>
        <footer class="team-admin-footer">
          <div class="team-admin-actions">
            <button type="button" class="btn-icon reorder" title="Move up" ${index === 0 ? 'disabled' : ''} onclick="moveDestination(${d.id}, 'up')">↑</button>
            <button type="button" class="btn-icon reorder" title="Move down" ${index === currentDestinations.length - 1 ? 'disabled' : ''} onclick="moveDestination(${d.id}, 'down')">↓</button>
          </div>
          <div class="team-admin-actions">
            <button type="button" class="btn-icon edit" title="Edit package" onclick="openDestinationModal(${d.id})">✎</button>
            <button type="button" class="btn-icon del" title="Delete package" onclick="deleteDestination(${d.id})">🗑</button>
          </div>
        </footer>
      </article>
    `).join('');
  } catch (e) { toast(e.message, true); }
}

function openDestinationModal(destId = null) {
  const d = destId ? currentDestinations.find(item => item.id === destId) : null;
  const isEdit = Boolean(d);
  const highlightsText = (Array.isArray(d?.highlights) ? d.highlights : ['Comfortable stays', 'Private transfers', 'Guided sightseeing', 'Responsible pacing']).join('\n');
  const inclusionsText = (Array.isArray(d?.inclusions) ? d.inclusions : ['Daily breakfast and welcome drink on arrival', 'Comfortable stays as per plan', 'Private transfers and sightseeing', 'Continuous on-ground assistance']).join('\n');
  const exclusionsText = (Array.isArray(d?.exclusions) ? d.exclusions : ['Airfare / train tickets', 'Unspecified lunches and dinners', 'Personal expenses and camera fees', 'Applicable GST']).join('\n');
  const glanceJson = JSON.stringify(Array.isArray(d?.glance_rows) && d.glance_rows.length ? d.glance_rows : [
    { day: 'Day 1', plan: 'Arrival Pickup + Local Orientation + Evening Leisure', stay: 'Main Hub' },
    { day: 'Day 2', plan: 'Signature Sightseeing & Village Walk', stay: 'Main Hub' },
    { day: 'Day 3', plan: 'Departure Drop', stay: '—' },
  ], null, 2);
  const itineraryJson = JSON.stringify(Array.isArray(d?.itinerary) && d.itinerary.length ? d.itinerary : [
    { day: 'DAY 01', title: 'Arrival & Local Welcome', description: 'Meet our local host on arrival, settle in, and explore at an unhurried pace.', stay: 'Main Hub', meals: 'Welcome drink' },
  ], null, 2);
  const galleryJson = JSON.stringify(Array.isArray(d?.gallery_images) ? d.gallery_images : [], null, 2);

  const html = `
    <div class="modal-header">
      <h3>${isEdit ? `Edit Destination: ${escapeHtml(d.name)}` : 'Add Destination Package'}</h3>
      <button type="button" id="genericClose" class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group"><label>Destination Name *</label><input id="dmName" value="${escapeHtml(d?.name || '')}" placeholder="e.g. Kashmir Valley Serenity"></div>
      <div class="form-group"><label>URL Slug *</label><input id="dmSlug" value="${escapeHtml(d?.slug || '')}" placeholder="e.g. kashmir"></div>
      <div class="form-group"><label>Package Code</label><input id="dmCode" value="${escapeHtml(d?.code || 'VT-IND-01')}"></div>
      <div class="form-group"><label>Region</label><input id="dmRegion" value="${escapeHtml(d?.region || 'North Himalaya')}" placeholder="North Himalaya / Trans-Himalaya / East & North-East / Islands"></div>
      <div class="form-group"><label>Duration</label><input id="dmDuration" value="${escapeHtml(d?.duration || '4 Nights 5 Days')}"></div>
      <div class="form-group"><label>Night Stays Pill</label><input id="dmNights" value="${escapeHtml(d?.nights_summary || '')}" placeholder="e.g. 2N Port Blair · 2N Havelock"></div>
      <div class="form-group"><label>Trip Type Badge</label><input id="dmType" value="${escapeHtml(d?.trip_type || 'Responsible Journey')}"></div>
      <div class="form-group"><label>Starting Price Display</label><input id="dmPrice" value="${escapeHtml(d?.price_display || 'On Request')}" placeholder="e.g. ₹14,500 or On Request"></div>
      <div class="form-group"><label>Price Note</label><input id="dmPriceNote" value="${escapeHtml(d?.price_note || 'Varies by travel date & season')}"></div>
      <div class="form-group"><label>Short Overview Description</label><textarea id="dmDesc" rows="3">${escapeHtml(d?.short_description || '')}</textarea></div>
      <div class="form-group">
        <label>Hero Image Upload (JPG/JPEG/PNG) or URL</label>
        <input type="file" id="dmHeroFile" accept=".jpg,.jpeg,.png,image/jpeg,image/png">
        <input id="dmHeroUrl" style="margin-top:6px;" value="${escapeHtml(d?.hero_image || '')}" placeholder="https://...">
      </div>
      <div class="form-group"><label>Highlights (one per line)</label><textarea id="dmHighlights" rows="3">${escapeHtml(highlightsText)}</textarea></div>
      <div class="form-group"><label>Package Includes (one per line)</label><textarea id="dmInclusions" rows="4">${escapeHtml(inclusionsText)}</textarea></div>
      <div class="form-group"><label>Package Excludes (one per line)</label><textarea id="dmExclusions" rows="4">${escapeHtml(exclusionsText)}</textarea></div>
      <div class="form-group"><label>Trip at a Glance Table (JSON array)</label><textarea id="dmGlance" rows="5" style="font-family:monospace;font-size:12px;">${escapeHtml(glanceJson)}</textarea></div>
      <div class="form-group"><label>Detailed Itinerary Accordion (JSON array)</label><textarea id="dmItinerary" rows="6" style="font-family:monospace;font-size:12px;">${escapeHtml(itineraryJson)}</textarea></div>
      <div class="form-group"><label>Carousel Gallery Images (JSON array of {caption, image})</label><textarea id="dmGallery" rows="4" style="font-family:monospace;font-size:12px;">${escapeHtml(galleryJson)}</textarea></div>
      <div class="form-group"><label class="checkbox-inline"><input type="checkbox" id="dmFeatured" ${d?.is_featured_home ? 'checked' : ''}> Feature on Home page</label></div>
      <div class="form-group"><label>Visibility</label><select id="dmVisible"><option value="true" ${!d || d.is_visible ? 'selected' : ''}>Live</option><option value="false" ${d && !d.is_visible ? 'selected' : ''}>Hidden</option></select></div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-outline" onclick="closeGenericModal()">Cancel</button>
      <button type="button" class="btn btn-primary" id="save-btn">${isEdit ? 'Save Destination' : 'Add Destination'}</button>
    </div>
  `;
  openGenericModal(html, async () => {
    const name = document.getElementById('dmName').value.trim();
    if (!name) { toast('Enter a destination name.', true); return false; }
    const lines = id => document.getElementById(id).value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    let glance, itinerary, gallery;
    try {
      glance = JSON.parse(document.getElementById('dmGlance').value || '[]');
      itinerary = JSON.parse(document.getElementById('dmItinerary').value || '[]');
      gallery = JSON.parse(document.getElementById('dmGallery').value || '[]');
    } catch {
      toast('Invalid JSON in Trip at a Glance, Itinerary, or Gallery field.', true);
      return false;
    }
    const fd = new FormData();
    fd.append('name', name);
    fd.append('slug', document.getElementById('dmSlug').value.trim() || name);
    fd.append('code', document.getElementById('dmCode').value.trim());
    fd.append('region', document.getElementById('dmRegion').value.trim());
    fd.append('duration', document.getElementById('dmDuration').value.trim());
    fd.append('nights_summary', document.getElementById('dmNights').value.trim());
    fd.append('trip_type', document.getElementById('dmType').value.trim());
    fd.append('price_display', document.getElementById('dmPrice').value.trim());
    fd.append('price_note', document.getElementById('dmPriceNote').value.trim());
    fd.append('short_description', document.getElementById('dmDesc').value.trim());
    fd.append('hero_image', document.getElementById('dmHeroUrl').value.trim());
    fd.append('highlights', JSON.stringify(lines('dmHighlights')));
    fd.append('inclusions', JSON.stringify(lines('dmInclusions')));
    fd.append('exclusions', JSON.stringify(lines('dmExclusions')));
    fd.append('glance_rows', JSON.stringify(glance));
    fd.append('itinerary', JSON.stringify(itinerary));
    fd.append('gallery_images', JSON.stringify(gallery));
    fd.append('is_featured_home', String(document.getElementById('dmFeatured').checked));
    fd.append('is_visible', document.getElementById('dmVisible').value);
    const file = document.getElementById('dmHeroFile').files[0];
    if (file) fd.append('hero_file', file);
    if (isEdit) {
      await api(`/admin/api/destinations/${d.id}`, { method: 'PUT', body: fd });
      toast('Destination updated and live');
    } else {
      await api('/admin/api/destinations', { method: 'POST', body: fd });
      toast('Destination added and live');
    }
    await loadDestinations();
    await loadStats();
  });
}

async function moveDestination(id, direction) {
  try {
    await api(`/admin/api/destinations/${id}/move`, { method: 'POST', body: JSON.stringify({ direction }) });
    await loadDestinations();
    toast('Destination order updated');
  } catch (e) { toast(e.message, true); }
}

async function deleteDestination(id) {
  if (!confirm('Delete this destination package permanently?')) return;
  try {
    await api(`/admin/api/destinations/${id}`, { method: 'DELETE' });
    await loadDestinations();
    await loadStats();
    toast('Destination deleted');
  } catch (e) { toast(e.message, true); }
}

// ---------- Team Members ----------
let currentTeamMembers = [];
const TEAM_DEFAULT_TEMPLATE = {
  tagline: 'Dedicated expedition specialist & custodian of responsible travel',
  bio: 'Passionate about guiding travellers beyond the obvious postcards toward quiet valleys, living village heritage, and undisturbed nature across India. Always ready to listen, plan thoughtfully, and travel as one family.',
  experience: '5+ years crafting soulful journeys',
  specialities: 'Kashmir, Ladakh, Himachal Pradesh, Sikkim',
  languages: 'English, Hindi, Bengali',
  quote: 'The destination is only a moment — the road is everything.',
  phone: '+91 8584071770',
  whatsapp_url: 'https://api.whatsapp.com/send/?phone=919432110710&text=Hello%2C+I%27d+like+to+talk+to+a+guide.&type=phone_number&app_absent=0',
  email: 'info@vasudhaivatourism.com',
};

async function loadTeam() {
  try {
    const data = await api('/admin/api/team');
    currentTeamMembers = data.members || [];
    const grid = document.getElementById('teamGrid');
    if (!grid) return;
    if (!currentTeamMembers.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><span class="emoji">👥</span><p>No team members yet. Click “+ Add Team Member” to add one.</p></div>';
      return;
    }
    grid.innerHTML = currentTeamMembers.map((member, index) => `
      <article class="team-admin-card">
        <div class="team-admin-photo">
          <img src="${escapeHtml(member.photo_url)}" alt="${escapeHtml(member.name)}">
        </div>
        <div class="team-admin-info">
          <strong>${escapeHtml(member.name)}</strong>
          <span>${escapeHtml(member.position)}</span>
          ${member.experience ? `<small class="muted">${escapeHtml(member.experience)}</small>` : ''}
          <div class="team-admin-meta">
            <span class="t-badge t-badge-${member.is_visible ? 'true' : 'false'}">${member.is_visible ? 'Visible' : 'Hidden'}</span>
            <small class="muted">#${index + 1}</small>
          </div>
        </div>
        <footer class="team-admin-footer">
          <div class="team-admin-actions">
            <button type="button" class="btn-icon reorder" title="Move up" ${index === 0 ? 'disabled' : ''} onclick="moveTeamMember(${member.id}, 'up')">↑</button>
            <button type="button" class="btn-icon reorder" title="Move down" ${index === currentTeamMembers.length - 1 ? 'disabled' : ''} onclick="moveTeamMember(${member.id}, 'down')">↓</button>
          </div>
          <div class="team-admin-actions">
            <button type="button" class="btn-icon edit" title="Edit member" onclick="openTeamModal(${member.id})">✎</button>
            <button type="button" class="btn-icon del" title="Delete member" onclick="deleteTeamMember(${member.id})">🗑</button>
          </div>
        </footer>
      </article>
    `).join('');
  } catch (error) {
    toast(error.message, true);
  }
}

function openTeamModal(memberId = null) {
  const member = memberId ? currentTeamMembers.find(item => item.id === memberId) : null;
  const isEdit = Boolean(member);
  const v = member || TEAM_DEFAULT_TEMPLATE;
  const previewHtml = member?.photo_url
    ? `<img src="${escapeHtml(member.photo_url)}" alt="${escapeHtml(member.name)}">`
    : 'No photo selected';
  const html = `
    <div class="modal-header">
      <h3>${isEdit ? 'Edit Team Member' : 'Add Team Member (Pre-filled Template)'}</h3>
      <button type="button" id="genericClose" class="modal-close">&times;</button>
    </div>
    <div class="modal-body">
      <div class="form-group">
        <label for="tmName">Full Name *</label>
        <input type="text" id="tmName" maxlength="120" value="${escapeHtml(member?.name || '')}" placeholder="e.g. Arjun Chatterjee" required>
      </div>
      <div class="form-group">
        <label for="tmPosition">Position / Role *</label>
        <input type="text" id="tmPosition" maxlength="160" value="${escapeHtml(member?.position || '')}" placeholder="e.g. Expedition Guide & Route Specialist" required>
      </div>
      <div class="form-group">
        <label for="tmTagline">Short Tagline / Subtitle</label>
        <input type="text" id="tmTagline" maxlength="200" value="${escapeHtml(v.tagline || '')}">
      </div>
      <div class="form-group">
        <label for="tmBio">Detailed Bio / About</label>
        <textarea id="tmBio" rows="4" maxlength="4000">${escapeHtml(v.bio || '')}</textarea>
      </div>
      <div class="form-group">
        <label for="tmExperience">Experience Badge</label>
        <input type="text" id="tmExperience" maxlength="120" value="${escapeHtml(v.experience || '')}">
      </div>
      <div class="form-group">
        <label for="tmSpecialities">Specialities / Regions (comma-separated)</label>
        <input type="text" id="tmSpecialities" maxlength="500" value="${escapeHtml(v.specialities || '')}">
      </div>
      <div class="form-group">
        <label for="tmLanguages">Languages Spoken</label>
        <input type="text" id="tmLanguages" maxlength="160" value="${escapeHtml(v.languages || '')}">
      </div>
      <div class="form-group">
        <label for="tmQuote">Personal Travel Quote</label>
        <input type="text" id="tmQuote" maxlength="400" value="${escapeHtml(v.quote || '')}">
      </div>
      <div class="form-group">
        <label for="tmPhone">Direct Call Number</label>
        <input type="text" id="tmPhone" maxlength="60" value="${escapeHtml(v.phone || TEAM_DEFAULT_TEMPLATE.phone)}">
      </div>
      <div class="form-group">
        <label for="tmWhatsapp">Direct WhatsApp Link</label>
        <input type="url" id="tmWhatsapp" maxlength="500" value="${escapeHtml(v.whatsapp_url || TEAM_DEFAULT_TEMPLATE.whatsapp_url)}">
      </div>
      <div class="form-group">
        <label for="tmEmail">Email Address</label>
        <input type="email" id="tmEmail" maxlength="160" value="${escapeHtml(v.email || TEAM_DEFAULT_TEMPLATE.email)}">
      </div>
      <div class="form-group">
        <label for="tmPhoto">Photo (JPG, JPEG, PNG — max 4 MB)</label>
        <input type="file" id="tmPhoto" accept=".jpg,.jpeg,.png,image/jpeg,image/png">
        <div class="team-preview-box" id="tmPreview">${previewHtml}</div>
        <p class="modal-hint">${isEdit ? 'Leave empty to keep the current photo, or choose a new file to replace it.' : 'Upload a portrait photo in JPG, JPEG, or PNG format.'}</p>
      </div>
      <div class="form-group">
        <label for="tmVisible">Display on /team page</label>
        <select id="tmVisible">
          <option value="true" ${!member || member.is_visible ? 'selected' : ''}>Visible</option>
          <option value="false" ${member && !member.is_visible ? 'selected' : ''}>Hidden</option>
        </select>
      </div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-outline" onclick="closeGenericModal()">Cancel</button>
      <button type="button" class="btn btn-primary" id="save-btn">${isEdit ? 'Save Changes' : 'Add Member'}</button>
    </div>
  `;
  openGenericModal(
    html,
    async () => {
      const name = document.getElementById('tmName').value.trim();
      const position = document.getElementById('tmPosition').value.trim();
      const file = document.getElementById('tmPhoto').files[0];
      const isVisible = document.getElementById('tmVisible').value === 'true';
      if (!name || !position) {
        toast('Enter both a name and a position.', true);
        return false;
      }
      if (!isEdit && !file) {
        toast('Please upload a JPG, JPEG, or PNG photo.', true);
        return false;
      }
      const formData = new FormData();
      formData.append('name', name);
      formData.append('position', position);
      formData.append('tagline', document.getElementById('tmTagline').value.trim());
      formData.append('bio', document.getElementById('tmBio').value.trim());
      formData.append('experience', document.getElementById('tmExperience').value.trim());
      formData.append('specialities', document.getElementById('tmSpecialities').value.trim());
      formData.append('languages', document.getElementById('tmLanguages').value.trim());
      formData.append('quote', document.getElementById('tmQuote').value.trim());
      formData.append('phone', document.getElementById('tmPhone').value.trim());
      formData.append('whatsapp_url', document.getElementById('tmWhatsapp').value.trim());
      formData.append('email', document.getElementById('tmEmail').value.trim());
      formData.append('is_visible', String(isVisible));
      if (file) formData.append('photo', file);
      if (isEdit) {
        await api(`/admin/api/team/${member.id}`, { method: 'PUT', body: formData });
        toast('Team member updated and live');
      } else {
        await api('/admin/api/team', { method: 'POST', body: formData });
        toast('Team member added and live');
      }
      await loadTeam();
      await loadStats();
    },
    () => {
      const fileInput = document.getElementById('tmPhoto');
      const preview = document.getElementById('tmPreview');
      if (fileInput && preview) {
        fileInput.addEventListener('change', () => {
          const file = fileInput.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            preview.innerHTML = `<img src="${reader.result}" alt="Preview">`;
          };
          reader.readAsDataURL(file);
        });
      }
    }
  );
}

async function moveTeamMember(id, direction) {
  try {
    await api(`/admin/api/team/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ direction }),
    });
    await loadTeam();
    toast('Team order updated');
  } catch (error) {
    toast(error.message, true);
  }
}

async function deleteTeamMember(id) {
  if (!confirm('Delete this team member permanently?')) return;
  try {
    await api(`/admin/api/team/${id}`, { method: 'DELETE' });
    await loadTeam();
    await loadStats();
    toast('Team member deleted');
  } catch (error) {
    toast(error.message, true);
  }
}

// ---------- Traveller reviews ----------
async function loadReviews() {
  try {
    const data = await api('/admin/api/reviews');
    const wrap = document.getElementById('reviewsTable');
    if (!data.reviews || data.reviews.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><span class="emoji">★</span><p>No traveller reviews yet.</p></div>';
      return;
    }
    let html = `<table><thead><tr>
      <th>Name and contact</th><th>Rating</th><th>Place</th><th>Review</th><th>Given</th><th>Display</th><th>Action</th>
    </tr></thead><tbody>`;
    data.reviews.forEach(review => {
      const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
      html += `<tr>
        <td><strong>${escapeHtml(review.name)}</strong><small>${escapeHtml(review.phone)}</small>${review.email ? `<small>${escapeHtml(review.email)}</small>` : ''}</td>
        <td class="admin-review-stars" aria-label="${review.rating} out of 5 stars">${stars}</td>
        <td>${escapeHtml(review.place)}</td>
        <td class="admin-review-comment">${escapeHtml(review.comment)}</td>
        <td>${escapeHtml(review.review_month)} ${escapeHtml(review.review_year)}</td>
        <td><select class="review-visibility" data-id="${review.id}" aria-label="Display review by ${escapeHtml(review.name)}">
          <option value="false" ${!review.is_visible ? 'selected' : ''}>Pending / Hidden</option>
          <option value="true" ${review.is_visible ? 'selected' : ''}>Published</option>
        </select></td>
        <td><button class="btn-icon del" type="button" title="Delete review" data-delete-review="${review.id}">🗑</button></td>
      </tr>`;
    });
    wrap.innerHTML = html + '</tbody></table>';
    wrap.querySelectorAll('.review-visibility').forEach(select => {
      select.addEventListener('change', () => updateReviewVisibility(select.dataset.id, select.value === 'true'));
    });
    wrap.querySelectorAll('[data-delete-review]').forEach(button => {
      button.addEventListener('click', () => deleteReview(button.dataset.deleteReview));
    });
  } catch (error) { toast(error.message, true); }
}

async function updateReviewVisibility(id, isVisible) {
  try {
    await api(`/admin/api/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_visible: isVisible }),
    });
    await loadReviews();
    await loadStats();
    toast(isVisible ? 'Review approved and published' : 'Review hidden');
  } catch (error) {
    toast(error.message, true);
    await loadReviews();
  }
}

async function deleteReview(id) {
  if (!confirm('Delete this traveller review permanently?')) return;
  try {
    await api(`/admin/api/reviews/${id}`, { method: 'DELETE' });
    await loadReviews();
    await loadStats();
    toast('Review deleted');
  } catch (error) { toast(error.message, true); }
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
