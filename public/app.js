/* ── Config ──────────────────────────────────────────────── */
const CATEGORIES = ['Movies', 'TV Shows', 'Books', 'Video Games', 'Music'];

const CAT_COLORS = {
  'Movies':      '#e50914',
  'TV Shows':    '#e87816',
  'Books':       '#2176ae',
  'Video Games': '#46d369',
  'Music':       '#a855f7',
};

/* ── State ───────────────────────────────────────────────── */
let allMedia = [];
let currentCategory = 'All';
let currentSort = 'created_at:desc';
let searchQuery = '';

/* ── Utilities ───────────────────────────────────────────── */
function esc(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ratingColor(r) {
  if (r >= 8.5) return '#46d369';
  if (r >= 7)   return '#5fba46';
  if (r >= 5)   return '#f2994a';
  if (r >= 3)   return '#e2572b';
  return '#e50914';
}

function starsHtml(rating) {
  const pct = (rating / 10) * 100;
  return `
    <div class="stars-wrap" title="${rating}/10">
      <span class="stars-bg">★★★★★</span>
      <span class="stars-fg" style="width:${pct}%">★★★★★</span>
    </div>`;
}

/* ── Data ────────────────────────────────────────────────── */
async function fetchAll() {
  const res = await fetch('/api/media');
  if (!res.ok) throw new Error('Failed to load media');
  return res.json();
}

/* ── Filtering & Sorting ─────────────────────────────────── */
function sortItems(items) {
  const [field, order] = currentSort.split(':');
  return [...items].sort((a, b) => {
    let va = a[field], vb = b[field];
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    if (typeof va === 'string') { va = va.toLowerCase(); vb = (vb || '').toLowerCase(); }
    if (va < vb) return order === 'asc' ? -1 : 1;
    if (va > vb) return order === 'asc' ? 1 : -1;
    return 0;
  });
}

function matchesSearch(item) {
  if (!searchQuery) return true;
  const q = searchQuery.toLowerCase();
  return (item.title || '').toLowerCase().includes(q) ||
         (item.creator || '').toLowerCase().includes(q);
}

function getFiltered() {
  const items = allMedia
    .filter(i => currentCategory === 'All' || i.category === currentCategory)
    .filter(matchesSearch);
  return sortItems(items);
}

/* ── Count badges on tabs ────────────────────────────────── */
function updateCounts() {
  const total = allMedia.length;
  const el = document.getElementById('count-All');
  if (el) el.textContent = total > 0 ? total : '';

  CATEGORIES.forEach(cat => {
    const count = allMedia.filter(i => i.category === cat).length;
    const badge = document.getElementById(`count-${cat}`);
    if (badge) badge.textContent = count > 0 ? count : '';
  });
}

/* ── Card rendering ──────────────────────────────────────── */
function createCard(item) {
  const card = document.createElement('article');
  card.className = 'media-card';

  const catColor = CAT_COLORS[item.category] || '#666';
  const imgSrc = item.cover_url || '/placeholder.svg';

  let ratingHtml = '';
  if (item.rating != null) {
    const rc = ratingColor(item.rating);
    ratingHtml = `<div class="rating-badge" style="--rate-color:${rc}">${item.rating}</div>`;
  }

  let thoughtsPreview = '';
  if (item.thoughts) {
    thoughtsPreview = `<p class="overlay-thoughts">${esc(item.thoughts)}</p>`;
  }

  let metaLine = '';
  const parts = [];
  if (item.creator) parts.push(esc(item.creator));
  if (item.year) parts.push(item.year);
  if (parts.length) metaLine = `<p class="overlay-meta">${parts.join(' · ')}</p>`;

  card.innerHTML = `
    <img class="card-img" src="${esc(imgSrc)}" alt="${esc(item.title)}" loading="lazy" />
    <div class="cat-badge" style="--cat-color:${catColor}">${esc(item.category)}</div>
    ${ratingHtml}
    <div class="card-footer">
      <p class="card-title">${esc(item.title)}</p>
      ${item.creator ? `<p class="card-creator">${esc(item.creator)}</p>` : ''}
    </div>
    <div class="card-overlay">
      ${thoughtsPreview}
      ${metaLine}
    </div>
  `;

  // Fallback image
  card.querySelector('img').addEventListener('error', function() {
    this.src = '/placeholder.svg';
  });

  card.addEventListener('click', () => openModal(item));
  return card;
}

/* ── Top 5 ───────────────────────────────────────────────── */
function renderTop5() {
  const section = document.getElementById('top5-section');

  // Best-rated item per category (must have a rating)
  const picks = CATEGORIES.map(cat => {
    const rated = allMedia
      .filter(i => i.category === cat && i.rating != null)
      .sort((a, b) => b.rating - a.rating);
    return rated[0] || null;
  }).filter(Boolean);

  if (picks.length === 0) {
    section.classList.add('hidden');
    return;
  }

  section.classList.remove('hidden');
  section.innerHTML = `
    <div class="top5-inner">
      <div class="top5-heading">
        <span class="top5-heading-label">Best of All Time</span>
        <span class="top5-heading-sub">My top pick from each category</span>
      </div>
      <div class="top5-row">
        ${picks.map((item, index) => {
          const color = CAT_COLORS[item.category] || '#666';
          const rc = ratingColor(item.rating);
          const img = item.cover_url || '/placeholder.svg';
          const thoughts = item.thoughts
            ? `<p class="top5-thoughts">${esc(item.thoughts)}</p>`
            : '';
          const pct = (item.rating / 10) * 100;
          return `
            <article class="top5-card" data-id="${item.id}">
              <div class="top5-rank-poster">
                <div class="top5-rank">${index + 1}</div>
                <div class="top5-poster">
                  <img src="${esc(img)}" alt="${esc(item.title)}" loading="lazy" onerror="this.src='/placeholder.svg'" />
                  <div class="top5-rating" style="--rc:${rc}">${item.rating}</div>
                </div>
              </div>
              <div class="top5-info">
                <span class="top5-cat" style="color:${color}">${esc(item.category)}</span>
                <p class="top5-title">${esc(item.title)}</p>
                ${item.creator ? `<p class="top5-creator">${esc(item.creator)}</p>` : ''}
                <div class="top5-stars">
                  <span class="top5-stars-bg">★★★★★</span>
                  <span class="top5-stars-fg" style="width:${pct}%">★★★★★</span>
                </div>
                ${thoughts}
              </div>
            </article>`;
        }).join('')}
      </div>
    </div>
  `;

  section.querySelectorAll('.top5-card').forEach(card => {
    const id = parseInt(card.dataset.id);
    card.addEventListener('click', () => openModal(allMedia.find(i => i.id === id)));
  });
}

/* ── Render grid ─────────────────────────────────────────── */
function renderGrid() {
  const grid = document.getElementById('media-grid');
  const emptyState = document.getElementById('empty-state');

  grid.innerHTML = '';

  if (currentCategory === 'All') {
    grid.className = 'shelf-container';
    const frag = document.createDocumentFragment();
    let hasAny = false;

    CATEGORIES.forEach(cat => {
      const items = sortItems(allMedia.filter(i => i.category === cat && matchesSearch(i)));
      if (items.length === 0) return;
      hasAny = true;

      const section = document.createElement('section');
      section.className = 'shelf-section';

      const heading = document.createElement('div');
      heading.className = 'shelf-heading';
      heading.innerHTML = `
        <span class="shelf-heading-dot" style="background:${CAT_COLORS[cat]}"></span>
        <span class="shelf-heading-name">${cat}</span>
        <span class="shelf-heading-count">${items.length}</span>
        <button class="shelf-see-all" data-cat="${cat}">See all →</button>
      `;
      heading.querySelector('.shelf-see-all').addEventListener('click', () => {
        setCategory(cat);
      });

      const row = document.createElement('div');
      row.className = 'shelf-row';
      items.forEach(item => row.appendChild(createCard(item)));

      section.appendChild(heading);
      section.appendChild(row);
      frag.appendChild(section);
    });

    if (!hasAny) {
      emptyState.classList.remove('hidden');
    } else {
      emptyState.classList.add('hidden');
      grid.appendChild(frag);
    }
  } else {
    grid.className = 'grid-container';
    const items = getFiltered();

    if (items.length === 0) {
      emptyState.classList.remove('hidden');
    } else {
      emptyState.classList.add('hidden');
      const frag = document.createDocumentFragment();
      items.forEach(item => frag.appendChild(createCard(item)));
      grid.appendChild(frag);
    }
  }
}

/* ── Category switching ──────────────────────────────────── */
function setCategory(cat) {
  currentCategory = cat;
  document.querySelectorAll('.tab').forEach(t => {
    t.classList.toggle('active', t.dataset.category === cat);
  });
  renderGrid();
}

/* ── Modal ───────────────────────────────────────────────── */
function openModal(item) {
  const catColor = CAT_COLORS[item.category] || '#666';
  const imgSrc = item.cover_url || '/placeholder.svg';

  let ratingSection = '';
  if (item.rating != null) {
    const rc = ratingColor(item.rating);
    ratingSection = `
      <div class="rating-row">
        <span class="rating-num" style="color:${rc}">${item.rating}<span class="denom">/10</span></span>
        ${starsHtml(item.rating)}
      </div>`;
  }

  let metaParts = [];
  if (item.year) metaParts.push(`<span class="modal-year">${item.year}</span>`);

  let thoughtsSection = '';
  if (item.thoughts) {
    thoughtsSection = `
      <div class="modal-divider"></div>
      <p class="thoughts-label">My Thoughts</p>
      <p class="thoughts-text">${esc(item.thoughts)}</p>`;
  }

  const modal = document.getElementById('modal');
  // set or update the blurred bg
  let bg = modal.querySelector('.modal-bg');
  if (!bg) {
    bg = document.createElement('div');
    bg.className = 'modal-bg';
    modal.prepend(bg);
  }
  bg.style.backgroundImage = `url('${imgSrc}')`;

  document.getElementById('modal-body').innerHTML = `
    <div class="modal-layout">
      <div class="modal-poster">
        <img src="${esc(imgSrc)}" alt="${esc(item.title)}" onerror="this.src='/placeholder.svg'" />
      </div>
      <div class="modal-details">
        <div class="modal-top-meta">
          <span class="modal-cat-badge" style="background:${catColor}">${esc(item.category)}</span>
          ${metaParts.join('')}
        </div>
        <h2 class="modal-title" id="modal-title">${esc(item.title)}</h2>
        ${item.creator ? `<p class="modal-creator">${esc(item.creator)}</p>` : ''}
        ${ratingSection}
        ${thoughtsSection}
      </div>
    </div>
  `;

  document.getElementById('modal-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.body.style.overflow = '';
}

/* ── Init ────────────────────────────────────────────────── */
async function init() {
  const grid = document.getElementById('media-grid');
  grid.innerHTML = '<div class="loading-state">Loading…</div>';

  try {
    allMedia = await fetchAll();
    updateCounts();
    renderTop5();
    renderGrid();
  } catch (e) {
    grid.innerHTML = '<div class="loading-state">Failed to load media. Is the server running?</div>';
  }
}

/* ── Event Listeners ─────────────────────────────────────── */

// Category tabs
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => setCategory(tab.dataset.category));
});

// Sort
document.getElementById('sort-select').addEventListener('change', e => {
  currentSort = e.target.value;
  renderGrid();
});

// Search
document.getElementById('header-search').addEventListener('input', e => {
  searchQuery = e.target.value.trim();
  renderGrid();
});

// Modal close
document.getElementById('modal-close').addEventListener('click', closeModal);
document.getElementById('modal-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
});

init();
