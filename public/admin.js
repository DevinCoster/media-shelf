/* ── Constants ───────────────────────────────────────────── */
const TOKEN_KEY = 'mediaShelfToken';
const CATEGORIES = ['Movies', 'TV Shows', 'Books', 'Video Games', 'Music'];
const CAT_COLORS = {
  'Movies':      '#e50914',
  'TV Shows':    '#e87816',
  'Books':       '#2176ae',
  'Video Games': '#46d369',
  'Music':       '#a855f7',
};

/* ── State ───────────────────────────────────────────────── */
let adminToken = sessionStorage.getItem(TOKEN_KEY);
let allMedia = [];
let editingId = null;
let currentCoverUrl = '';

/* ── Utilities ───────────────────────────────────────────── */
function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function apiHeaders() {
  return { 'Content-Type': 'application/json', 'x-admin-token': adminToken };
}

/* ── DOM refs ────────────────────────────────────────────── */
const loginScreen  = document.getElementById('login-screen');
const adminPanel   = document.getElementById('admin-panel');
const loginForm    = document.getElementById('login-form');
const loginError   = document.getElementById('login-error');
const loginBtn     = document.getElementById('login-btn');
const mediaList    = document.getElementById('media-list');
const statsBar     = document.getElementById('stats-bar');
const adminSearch  = document.getElementById('admin-search');
const adminFilter  = document.getElementById('admin-filter');
const formOverlay  = document.getElementById('form-overlay');
const formHeading  = document.getElementById('form-heading');
const mediaForm    = document.getElementById('media-form');
const editIdInput  = document.getElementById('edit-id');
const formError    = document.getElementById('form-error');
const saveBtn      = document.getElementById('btn-save');

// Form fields
const fTitle      = document.getElementById('f-title');
const fCategory   = document.getElementById('f-category');
const fCreator    = document.getElementById('f-creator');
const fYear       = document.getElementById('f-year');
const fRating     = document.getElementById('f-rating');
const fSlider     = document.getElementById('f-rating-slider');
const ratingDisp  = document.getElementById('rating-display');
const fThoughts   = document.getElementById('f-thoughts');
const fCoverUrl   = document.getElementById('f-cover-url');
const fCoverFile  = document.getElementById('f-cover-file');
const previewWrap = document.getElementById('cover-preview-wrap');
const previewImg  = document.getElementById('cover-preview');
const urlSection  = document.getElementById('cover-url-section');
const uploadSec   = document.getElementById('cover-upload-section');
const uploadArea  = document.getElementById('upload-area');
const uploadProg  = document.getElementById('upload-progress');
const progressFill= document.getElementById('progress-fill');
const uploadStatus= document.getElementById('upload-status');

/* ── Auth ────────────────────────────────────────────────── */
if (adminToken) showAdmin();

loginForm.addEventListener('submit', async e => {
  e.preventDefault();
  const password = document.getElementById('password').value;
  loginBtn.disabled = true;
  loginBtn.textContent = 'Signing in…';

  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    if (!res.ok) {
      showLoginError('Wrong password. Try again.');
      return;
    }
    const { token } = await res.json();
    adminToken = token;
    sessionStorage.setItem(TOKEN_KEY, token);
    showAdmin();
  } catch {
    showLoginError('Connection error. Is the server running?');
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = 'Sign In';
  }
});

function showLoginError(msg) {
  loginError.textContent = msg;
  loginError.classList.remove('hidden');
}

function showAdmin() {
  loginScreen.classList.add('hidden');
  adminPanel.classList.remove('hidden');
  loadMedia();
}

document.getElementById('btn-logout').addEventListener('click', () => {
  sessionStorage.removeItem(TOKEN_KEY);
  adminToken = null;
  adminPanel.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  document.getElementById('password').value = '';
});

/* ── Load & Render List ──────────────────────────────────── */
async function loadMedia() {
  try {
    const res = await fetch('/api/media');
    allMedia = await res.json();
    renderStats();
    renderList();
  } catch {
    mediaList.innerHTML = '<p class="no-items">Failed to load media.</p>';
  }
}

function renderStats() {
  const total = allMedia.length;
  let html = `<div class="stat-chip"><span class="stat-label">Total</span><span class="stat-count">${total}</span></div>`;
  CATEGORIES.forEach(cat => {
    const count = allMedia.filter(i => i.category === cat).length;
    if (count === 0) return;
    html += `
      <div class="stat-chip">
        <span class="stat-dot" style="background:${CAT_COLORS[cat]}"></span>
        <span class="stat-label">${esc(cat)}</span>
        <span class="stat-count">${count}</span>
      </div>`;
  });
  statsBar.innerHTML = html;
}

function getFilteredAdmin() {
  const q = adminSearch.value.trim().toLowerCase();
  const cat = adminFilter.value;
  return allMedia.filter(item => {
    const matchCat = cat === 'All' || item.category === cat;
    const matchQ = !q ||
      item.title.toLowerCase().includes(q) ||
      (item.creator || '').toLowerCase().includes(q);
    return matchCat && matchQ;
  });
}

function renderList() {
  const items = getFilteredAdmin();
  if (items.length === 0) {
    mediaList.innerHTML = '<p class="no-items">No items found.</p>';
    return;
  }

  mediaList.innerHTML = '';
  const frag = document.createDocumentFragment();

  items.forEach(item => {
    const div = document.createElement('div');
    div.className = 'list-item';
    div.dataset.id = item.id;
    div.dataset.title = item.title;

    const thumbHtml = item.cover_url
      ? `<div class="list-thumb"><img src="${esc(item.cover_url)}" alt="" onerror="this.parentElement.outerHTML='<div class=list-thumb-empty>?</div>'"/></div>`
      : `<div class="list-thumb-empty">?</div>`;

    const metaParts = [`<span class="list-cat-dot" style="background:${CAT_COLORS[item.category] || '#555'}"></span>`, esc(item.category)];
    if (item.creator) metaParts.push(esc(item.creator));
    if (item.year) metaParts.push(String(item.year));

    div.innerHTML = `
      ${thumbHtml}
      <div class="list-info">
        <div class="list-title">${esc(item.title)}</div>
        <div class="list-meta">
          ${metaParts.join(' · ')}
          ${item.rating != null ? `<span class="list-rating">· ${item.rating}/10</span>` : ''}
        </div>
      </div>
      <div class="list-actions">
        <button class="btn-edit" data-action="edit">Edit</button>
        <button class="btn-delete" data-action="delete">Delete</button>
      </div>
    `;
    frag.appendChild(div);
  });

  mediaList.appendChild(frag);
}

// Event delegation for list actions
mediaList.addEventListener('click', e => {
  const action = e.target.closest('[data-action]')?.dataset.action;
  const row = e.target.closest('.list-item');
  if (!action || !row) return;
  const id = parseInt(row.dataset.id, 10);
  if (action === 'edit') openEditForm(id);
  if (action === 'delete') confirmDelete(id, row.dataset.title);
});

adminSearch.addEventListener('input', renderList);
adminFilter.addEventListener('change', renderList);

/* ── Form Open/Close ─────────────────────────────────────── */
document.getElementById('btn-add-new').addEventListener('click', () => openAddForm());

function openAddForm() {
  editingId = null;
  currentCoverUrl = '';
  formHeading.textContent = 'Add Media';
  mediaForm.reset();
  fSlider.value = 0;
  ratingDisp.textContent = '';
  clearCoverPreview();
  resetLookup();
  formError.classList.add('hidden');
  showFormOverlay();
}

function openEditForm(id) {
  const item = allMedia.find(i => i.id === id);
  if (!item) return;

  editingId = id;
  currentCoverUrl = item.cover_url || '';
  formHeading.textContent = 'Edit Media';
  mediaForm.reset();
  formError.classList.add('hidden');

  fTitle.value = item.title || '';
  fCategory.value = item.category || '';
  fCreator.value = item.creator || '';
  fYear.value = item.year || '';
  fThoughts.value = item.thoughts || '';

  // Rating
  if (item.rating != null) {
    fRating.value = item.rating;
    fSlider.value = item.rating;
    ratingDisp.textContent = item.rating + '/10';
  } else {
    fRating.value = '';
    fSlider.value = 0;
    ratingDisp.textContent = '';
  }

  // Cover — set to URL mode, populate URL
  document.querySelector('input[name="cover-mode"][value="url"]').checked = true;
  setCoverMode('url');
  fCoverUrl.value = item.cover_url || '';
  if (item.cover_url) showCoverPreview(item.cover_url);
  else clearCoverPreview();

  resetLookup();
  showFormOverlay();
}

function showFormOverlay() {
  formOverlay.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  fTitle.focus();
}

function closeFormOverlay() {
  formOverlay.classList.add('hidden');
  document.body.style.overflow = '';
  currentCoverUrl = '';
}

document.getElementById('form-close').addEventListener('click', closeFormOverlay);
document.getElementById('btn-cancel-form').addEventListener('click', closeFormOverlay);
formOverlay.addEventListener('click', e => { if (e.target === e.currentTarget) closeFormOverlay(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !formOverlay.classList.contains('hidden')) closeFormOverlay(); });

/* ── Cover Art Mode Toggle ───────────────────────────────── */
document.querySelectorAll('input[name="cover-mode"]').forEach(radio => {
  radio.addEventListener('change', () => setCoverMode(radio.value));
});

function setCoverMode(mode) {
  if (mode === 'url') {
    urlSection.classList.remove('hidden');
    uploadSec.classList.add('hidden');
  } else {
    urlSection.classList.add('hidden');
    uploadSec.classList.remove('hidden');
  }
}

// URL input → preview
fCoverUrl.addEventListener('input', () => {
  const url = fCoverUrl.value.trim();
  currentCoverUrl = url;
  if (url) showCoverPreview(url);
  else clearCoverPreview();
});

// File upload
fCoverFile.addEventListener('change', () => {
  if (fCoverFile.files[0]) uploadFile(fCoverFile.files[0]);
});

// Drag & drop
uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('dragover'); });
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
uploadArea.addEventListener('drop', e => {
  e.preventDefault();
  uploadArea.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) uploadFile(file);
});

async function uploadFile(file) {
  uploadProg.classList.remove('hidden');
  progressFill.style.width = '30%';
  uploadStatus.textContent = 'Uploading…';

  const formData = new FormData();
  formData.append('image', file);

  try {
    progressFill.style.width = '70%';
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'x-admin-token': adminToken },
      body: formData
    });
    progressFill.style.width = '100%';

    if (!res.ok) {
      const err = await res.json();
      uploadStatus.textContent = '✕ ' + (err.error || 'Upload failed');
      return;
    }
    const { url } = await res.json();
    currentCoverUrl = url;
    uploadStatus.textContent = '✓ Uploaded';
    showCoverPreview(url);
    setTimeout(() => uploadProg.classList.add('hidden'), 1500);
  } catch {
    uploadStatus.textContent = '✕ Upload failed';
  }
}

function showCoverPreview(url) {
  previewImg.src = url;
  previewWrap.classList.remove('hidden');
}

function clearCoverPreview() {
  previewImg.src = '';
  previewWrap.classList.add('hidden');
  currentCoverUrl = '';
}

document.getElementById('btn-remove-cover').addEventListener('click', () => {
  fCoverUrl.value = '';
  fCoverFile.value = '';
  clearCoverPreview();
});

/* ── Rating Slider ───────────────────────────────────────── */
let ratingHasValue = false;

fSlider.addEventListener('input', () => {
  const v = parseFloat(fSlider.value);
  fRating.value = v;
  ratingDisp.textContent = v + '/10';
  ratingHasValue = true;
});

fRating.addEventListener('input', () => {
  const v = parseFloat(fRating.value);
  if (!isNaN(v) && v >= 0 && v <= 10) {
    fSlider.value = v;
    ratingDisp.textContent = v + '/10';
    ratingHasValue = true;
  } else if (fRating.value === '' || fRating.value === null) {
    fSlider.value = 0;
    ratingDisp.textContent = '';
    ratingHasValue = false;
  }
});

document.getElementById('btn-clear-rating').addEventListener('click', () => {
  fRating.value = '';
  fSlider.value = 0;
  ratingDisp.textContent = '';
  ratingHasValue = false;
});

/* ── Save Form ───────────────────────────────────────────── */
mediaForm.addEventListener('submit', async e => {
  e.preventDefault();
  formError.classList.add('hidden');

  const title = fTitle.value.trim();
  const category = fCategory.value;

  if (!title) return showFormError('Title is required.');
  if (!category) return showFormError('Please select a category.');

  // Determine cover url — from the URL input or uploaded file
  const mode = document.querySelector('input[name="cover-mode"]:checked').value;
  let cover_url = '';
  if (mode === 'url') {
    cover_url = fCoverUrl.value.trim();
  } else {
    cover_url = currentCoverUrl; // set by upload
  }

  const rating = fRating.value !== '' ? parseFloat(fRating.value) : null;
  const year = fYear.value !== '' ? parseInt(fYear.value) : null;

  const payload = {
    title,
    category,
    cover_url: cover_url || null,
    thoughts: fThoughts.value.trim() || null,
    rating,
    creator: fCreator.value.trim() || null,
    year
  };

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving…';

  try {
    const url = editingId ? `/api/media/${editingId}` : '/api/media';
    const method = editingId ? 'PUT' : 'POST';
    const res = await fetch(url, { method, headers: apiHeaders(), body: JSON.stringify(payload) });

    if (!res.ok) {
      const err = await res.json();
      showFormError(err.error || 'Save failed.');
      return;
    }

    closeFormOverlay();
    await loadMedia();
  } catch {
    showFormError('Network error. Please try again.');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save';
  }
});

function showFormError(msg) {
  formError.textContent = msg;
  formError.classList.remove('hidden');
}

/* ── Delete ──────────────────────────────────────────────── */
async function confirmDelete(id, title) {
  if (!confirm(`Delete "${title}"? This cannot be undone.`)) return;

  try {
    const res = await fetch(`/api/media/${id}`, {
      method: 'DELETE',
      headers: { 'x-admin-token': adminToken }
    });
    if (!res.ok) {
      const err = await res.json();
      alert(err.error || 'Delete failed.');
      return;
    }
    await loadMedia();
  } catch {
    alert('Network error.');
  }
}

/* ── Auto-fill Lookup ────────────────────────────────────── */
const lookupInput   = document.getElementById('lookup-input');
const lookupResults = document.getElementById('lookup-results');
const lookupLoading = document.getElementById('lookup-loading');
const lookupHint    = document.getElementById('lookup-hint');

let lookupTimer = null;

function updateLookupState() {
  const cat = fCategory.value;
  if (cat) {
    lookupInput.disabled = false;
    lookupInput.placeholder = `Search ${cat} to auto-fill…`;
    lookupHint.textContent = 'Type to search — click a result to fill in the form';
  } else {
    lookupInput.disabled = true;
    lookupInput.placeholder = 'Search to auto-fill fields…';
    lookupHint.textContent = 'Select a category first to enable search';
  }
}

fCategory.addEventListener('change', () => {
  updateLookupState();
  lookupResults.classList.add('hidden');
  lookupResults.innerHTML = '';
  lookupInput.value = '';
});

lookupInput.addEventListener('input', () => {
  clearTimeout(lookupTimer);
  const q = lookupInput.value.trim();
  if (!q) {
    lookupResults.classList.add('hidden');
    lookupResults.innerHTML = '';
    lookupLoading.classList.add('hidden');
    return;
  }
  lookupLoading.classList.remove('hidden');
  lookupTimer = setTimeout(() => performLookup(q), 400);
});

async function performLookup(title) {
  const category = fCategory.value;
  if (!category) return;

  try {
    const res = await fetch(`/api/lookup?title=${encodeURIComponent(title)}&category=${encodeURIComponent(category)}`);
    const data = await res.json();
    lookupLoading.classList.add('hidden');
    // Server returns either an array (success) or { no_key, provider, results } (missing API key)
    if (Array.isArray(data)) {
      renderLookupResults(data, category);
    } else if (data.no_key) {
      const providerLinks = { TMDB: 'themoviedb.org/settings/api', RAWG: 'rawg.io/apidocs' };
      const link = providerLinks[data.provider] || data.provider;
      renderLookupResults([], category, `Add ${data.provider}_API_KEY to .env to enable search (free at ${link})`);
    } else {
      renderLookupResults([], category);
    }
  } catch {
    lookupLoading.classList.add('hidden');
  }
}

function renderLookupResults(results, category, overrideMsg) {
  lookupResults.innerHTML = '';

  if (!results || results.length === 0) {
    const noKeyHints = {
      'Movies':      'No results — add TMDB_API_KEY to .env (free at themoviedb.org)',
      'TV Shows':    'No results — add TMDB_API_KEY to .env (free at themoviedb.org)',
      'Video Games': 'No results — add RAWG_API_KEY to .env (free at rawg.io)',
    };
    const msg = overrideMsg || noKeyHints[category] || 'No results found';
    lookupResults.innerHTML = `<div class="lookup-no-results">${msg}</div>`;
    lookupResults.classList.remove('hidden');
    return;
  }

  const frag = document.createDocumentFragment();
  results.forEach(r => {
    const item = document.createElement('div');
    item.className = 'lookup-result';

    const thumbHtml = r.cover_url
      ? `<div class="lookup-result-thumb"><img src="${esc(r.cover_url)}" alt="" loading="lazy" /></div>`
      : `<div class="lookup-result-thumb-empty">?</div>`;

    const metaParts = [];
    if (r.creator) metaParts.push(esc(r.creator));
    if (r.year) metaParts.push(String(r.year));

    item.innerHTML = `
      ${thumbHtml}
      <div class="lookup-result-info">
        <div class="lookup-result-title">${esc(r.title)}</div>
        ${metaParts.length ? `<div class="lookup-result-meta">${metaParts.join(' · ')}</div>` : ''}
      </div>
    `;

    item.addEventListener('click', () => applyLookupResult(r));
    frag.appendChild(item);
  });

  lookupResults.appendChild(frag);
  lookupResults.classList.remove('hidden');
}

function applyLookupResult(r) {
  if (r.title)   fTitle.value   = r.title;
  if (r.creator) fCreator.value = r.creator;
  if (r.year)    fYear.value    = r.year;

  if (r.cover_url) {
    // Switch to URL mode and populate
    document.querySelector('input[name="cover-mode"][value="url"]').checked = true;
    setCoverMode('url');
    fCoverUrl.value = r.cover_url;
    currentCoverUrl = r.cover_url;
    showCoverPreview(r.cover_url);
  }

  lookupResults.classList.add('hidden');
  lookupInput.value = '';
  fTitle.focus();
}

// close dropdown on outside click
document.addEventListener('click', e => {
  if (!e.target.closest('#lookup-bar')) {
    lookupResults.classList.add('hidden');
  }
});

// reset lookup when form opens
function resetLookup() {
  lookupInput.value = '';
  lookupResults.classList.add('hidden');
  lookupResults.innerHTML = '';
  lookupLoading.classList.add('hidden');
  updateLookupState();
}
