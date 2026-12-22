/**
 * Search Results Page Controller
 * Filters local videos & Shorts by query, chip filters, and modal Sort/Type/Duration filters.
 */

import '../css/search.css';
import { icons } from './icons.js';
import { videos, shorts } from '../data/videos.js';
import { getChannelById } from '../data/channels.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';

const CHIPS = ['All', 'Shorts', 'Unwatched', 'Watched', 'Videos', 'Recently uploaded', 'Live'];

export function mount(outlet, { params }) {
  document.body.classList.add('search-page');
  outlet.innerHTML = `
    <main id="search-main" class="main-content search-main" tabindex="-1">
      <div class="search-container">
        <div id="search-toolbar" class="search-toolbar"></div>
        <div id="search-results" class="search-results"></div>
      </div>
    </main>
    <dialog id="filters-dialog" class="filters-dialog" aria-labelledby="filters-title">
      <div class="filters-header">
        <h2 id="filters-title">Search filters</h2>
        <button id="filters-close" class="icon-btn" type="button" aria-label="Close"></button>
      </div>
      <div id="filters-grid" class="filters-grid"></div>
    </dialog>
  `;

  let query = (params.get('search_query') || params.get('q') || '').trim();
  if (query) document.title = `${query} — YouTube`;
  else document.title = 'Search — YouTube';

  let activeChip = 'All';
  let activeType = 'all';
  let activeSort = 'relevance';
  let activeDuration = 'any';
  let activeUpload = 'any';

  const toolbarEl = outlet.querySelector('#search-toolbar');
  const resultsEl = outlet.querySelector('#search-results');
  const filtersDialog = outlet.querySelector('#filters-dialog');
  const filtersGrid = outlet.querySelector('#filters-grid');
  outlet.querySelector('#filters-close').innerHTML = icons.close;
  outlet.querySelector('#filters-close').addEventListener('click', () => filtersDialog.close());
  filtersDialog.addEventListener('click', (e) => { if (e.target === filtersDialog) filtersDialog.close(); });

function renderFiltersDialog() {
  const cols = [
    {
      title: 'TYPE',
      items: [['Videos', 'video'], ['Shorts', 'short'], ['Channels', 'channel'], ['Playlists', 'playlist'], ['Movies', 'movie']],
      selected: activeType,
      onPick: (val) => { activeType = activeType === val ? 'all' : val; renderResults(); filtersDialog.close(); },
    },
    {
      title: 'DURATION',
      items: [['Under 3 minutes', 'short'], ['3–20 minutes', 'medium'], ['Over 20 minutes', 'long']],
      selected: activeDuration,
      onPick: (val) => { activeDuration = activeDuration === val ? 'any' : val; renderResults(); filtersDialog.close(); },
    },
    {
      title: 'UPLOAD DATE',
      items: [['Today', 'today'], ['This week', 'week'], ['This month', 'month'], ['This year', 'year']],
      selected: activeUpload,
      onPick: (val) => { activeUpload = val; showToast('Upload date filter applied'); filtersDialog.close(); },
    },
    {
      title: 'FEATURES',
      items: [['Live', 'live'], ['4K', '4k'], ['HD', 'hd'], ['Subtitles/CC', 'cc'], ['Creative Commons', 'cc-lic'], ['360°', '360'], ['VR180', 'vr180'], ['3D', '3d'], ['HDR', 'hdr'], ['Location', 'loc'], ['Purchased', 'purchased']],
      selected: '',
      onPick: () => { showToast('Feature filter applied'); filtersDialog.close(); },
    },
    {
      title: 'PRIORITISE',
      items: [['Relevance', 'relevance'], ['Popularity', 'views']],
      selected: activeSort,
      onPick: (val) => { activeSort = val; renderResults(); filtersDialog.close(); },
    },
  ];
  filtersGrid.innerHTML = '';
  cols.forEach((col) => {
    const div = document.createElement('div');
    div.className = 'filter-col';
    div.innerHTML = `<h3>${col.title}</h3><div class="filter-col-list"></div>`;
    const list = div.querySelector('.filter-col-list');
    col.items.forEach(([label, val]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-opt${col.selected === val ? ' is-active' : ''}`;
      btn.textContent = label;
      btn.addEventListener('click', () => col.onPick(val));
      list.append(btn);
    });
    filtersGrid.append(div);
  });
}

function durationMinutes(str) {
  if (!str || str === 'LIVE' || str === 'Mix') return 0;
  const p = str.split(':').map(Number);
  if (p.length === 3) return p[0] * 60 + p[1];
  if (p.length === 2) return p[0];
  return 0;
}

function parseViews(str = '') {
  const num = parseFloat(str.replace(/[^\d.]/g, '')) || 0;
  if (/m/i.test(str)) return num * 1_000_000;
  if (/k/i.test(str)) return num * 1_000;
  return num;
}

function renderToolbar() {
  toolbarEl.innerHTML = `
    <div class="search-chips">
      ${CHIPS.map((c) => `<button type="button" class="search-chip${c === activeChip ? ' is-active' : ''}" data-chip="${c}">${c}</button>`).join('')}
    </div>
    <button type="button" id="filters-btn" class="filters-trigger-btn">
      <span>Filters</span>
      ${icons.filter}
    </button>
  `;
  toolbarEl.querySelectorAll('.search-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeChip = btn.dataset.chip;
      renderToolbar();
      renderResults();
    });
  });
  toolbarEl.querySelector('#filters-btn').addEventListener('click', () => {
    renderFiltersDialog();
    filtersDialog.showModal?.();
  });
}

function renderResults() {
  const q = query.toLowerCase();
  const normalizedShorts = shorts.map((s) => ({
    ...s,
    channelId: 'pranav-cs',
    channelName: 'YouTube Shorts',
    verified: false,
    duration: 'SHORT',
    uploadedAt: '',
    categories: ['Shorts'],
    isShort: true,
  }));

  let pool = [];
  if (activeType === 'video') pool = [...videos];
  else if (activeType === 'short') pool = [...normalizedShorts];
  else pool = [...videos, ...normalizedShorts];

  if (q) {
    pool = pool.filter((item) =>
      `${item.title} ${item.channelName || ''} ${(item.categories || []).join(' ')}`
        .toLowerCase()
        .includes(q),
    );
  }

  if (activeChip === 'Videos') pool = pool.filter((i) => !i.isShort);
  else if (activeChip === 'Shorts') pool = pool.filter((i) => i.isShort);
  else if (activeChip === 'Live') pool = pool.filter((i) => i.isLive);
  else if (activeChip !== 'All') pool = pool.filter((i) => (i.categories || []).includes(activeChip));

  if (activeDuration === 'short') pool = pool.filter((i) => durationMinutes(i.duration) < 3);
  else if (activeDuration === 'medium') pool = pool.filter((i) => { const m = durationMinutes(i.duration); return m >= 3 && m <= 20; });
  else if (activeDuration === 'long') pool = pool.filter((i) => durationMinutes(i.duration) > 20);

  if (activeSort === 'views') pool.sort((a, b) => parseViews(b.views) - parseViews(a.views));

  resultsEl.innerHTML = '';
  if (pool.length === 0) {
    resultsEl.innerHTML = `
      <div class="sr-empty">
        <h2>No results found</h2>
        <p>Try different keywords or clear your active search filters.</p>
        <button type="button" class="yt-pill-btn primary" id="sr-reset">Reset filters</button>
      </div>
    `;
    resultsEl.querySelector('#sr-reset').addEventListener('click', () => {
      activeChip = 'All';
      activeType = 'all';
      activeDuration = 'any';
      activeSort = 'relevance';
      renderToolbar();
      renderResults();
    });
    return;
  }

  pool.forEach((item) => {
    const href = item.isShort
      ? `./shorts.html?s=${encodeURIComponent(item.id)}`
      : `./watch.html?v=${encodeURIComponent(item.id)}`;
    const avatarSrc = item.isShort ? '' : (item.avatars?.[0] || getChannelById(item.channelId)?.avatar || '');
    const card = document.createElement('article');
    card.className = 'sr-card';
    card.innerHTML = `
      <a class="sr-thumb" href="${href}" aria-label="${item.title}">
        ${item.thumbnail ? `<img src="${item.thumbnail}" alt="" loading="lazy" />` : ''}
        <span class="sr-badge${item.isLive ? ' is-live' : ''}">${item.duration}</span>
      </a>
      <div class="sr-body">
        <h3 class="sr-title"><a href="${href}"></a></h3>
        <div class="sr-stats">${item.views || 'Playlist'}${item.uploadedAt ? ` • ${item.uploadedAt}` : ''}</div>
        <a class="sr-channel" href="./channel.html?c=${encodeURIComponent(item.channelId)}">
          ${avatarSrc ? `<img class="sr-avatar" src="${avatarSrc}" alt="" width="24" height="24" loading="lazy" />` : '<span class="sr-avatar avatar-placeholder" aria-hidden="true"></span>'}
          <span class="sr-channel-name"></span>
          ${item.verified ? `<span class="channel-verified">${icons.verified}</span>` : ''}
        </a>
        <p class="sr-desc">${item.description || `${item.channelName} · ${item.title}`}</p>
        <div class="sr-pills">${item.isLive ? '<span class="sr-pill">LIVE</span>' : ''}${item.isShort ? '<span class="sr-pill">Short</span>' : '<span class="sr-pill">4K</span>'}</div>
      </div>
      <button type="button" class="icon-btn sr-more" aria-label="Save to Watch later">${icons.moreDots}</button>
    `;
    card.querySelector('.sr-title a').textContent = item.title;
    card.querySelector('.sr-channel-name').textContent = item.channelName;
    card.querySelector('.sr-more').addEventListener('click', () => {
      const added = storage.toggleWatchLater(item.id);
      showToast(added ? 'Saved to Watch later' : 'Removed from Watch later');
    });
    resultsEl.append(card);
  });
}

  renderToolbar();
  renderResults();

  return {
    update({ params: nextParams }) {
      const nextQ = (nextParams.get('search_query') || nextParams.get('q') || '').trim();
      if (nextQ !== query) {
        query = nextQ;
        document.title = query ? `${query} — YouTube` : 'Search — YouTube';
        renderToolbar();
        renderResults();
      }
      return true;
    },
    unmount() {
      filtersDialog?.close?.();
      document.body.classList.remove('search-page');
    },
  };
}

