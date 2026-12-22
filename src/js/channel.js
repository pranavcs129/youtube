/**
 * Channel, Subscriptions, History, Playlists, Watch Later & Liked Videos Controller
 * Channel, Subscriptions, Watch History, Watch Later & Playlists views.
 */

import '../css/home.css';
import '../css/channel.css';
import { icons } from './icons.js';
import { getChannelById, getAccountById } from '../data/channels.js';
import { videos, shorts, getVideoById } from '../data/videos.js';
import { createVideoCard } from '../components/videoCard.js';
import { createShortCard } from '../components/shortCard.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';
import { openUploadModal } from './uploadModal.js';

export function mount(outlet, { params, navigate }) {
  document.body.classList.add('channel-page');
  outlet.innerHTML = `
    <main id="channel-main" class="main-content" tabindex="-1">
      <div id="channel-root" class="channel-root"></div>
    </main>
  `;

  const root = outlet.querySelector('#channel-root');
  let section = params.get('section');
  let channelId = params.get('c');

  const cardHandlers = {
    onToggleWatchLater: (v) => {
      const added = storage.toggleWatchLater(v.id);
      showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
      render();
    },
    onQueue: (v) => {
      storage.addToQueue(v.id);
      showToast(`Added "${v.title.slice(0, 32)}" to queue`);
    },
    onOpenMenu: (v) => {
      const added = storage.toggleWatchLater(v.id);
      showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
      render();
    },
  };

let activeChannelTab = 'Home';
let activeVideoSort = 'Latest';
let ownChannelTab = 'Playlists';
let ownPlaylistsSort = 'date';
let ownPlaylistsSortOpen = false;
let ownSearchOpen = false;
let ownSearchQuery = '';
let ownPostsSubtab = 'published';
let ownComposerFocused = false;
let ownComposerDraft = '';
let ownComposerAttachment = '';
let ownPostSplitMenuOpen = false;
let historySearch = '';
let historyPaused = storage.getHistoryPaused();
let historyFilter = 'All';
let plFilter = 'All';
let plSort = 'manual';
let plAlertDismissed = false;
let plSortOpen = false;
let playlistsChip = '';
let playlistsSort = 'recent';
let playlistsSortOpen = false;
let activityTab = 'history';
let activityAutoDelete = 'off';
let activitySearchOpen = false;
let activitySearch = '';
let activityDeleteOpen = false;
const plAc = new AbortController();

function renderGrid(list) {
  const grid = document.createElement('section');
  grid.className = 'video-grid';
  const wlSet = new Set(storage.getWatchLater());
  list.forEach((v, idx) => {
    grid.append(createVideoCard(v, { ...cardHandlers, index: idx, isWatchLater: wlSet.has(v.id) }));
  });
  return grid;
}

// ---------------------------------------------------------------------------
// Channel Profile View (2026 icon-prefixed stats + 6 tabs + search icon)
// ---------------------------------------------------------------------------

function renderChannelView(ch) {
  document.title = `${ch.name} — YouTube`;
  const isSub = storage.isSubscribed(ch.id);
  const channelVideos = videos.filter((v) => v.channelId === ch.id);
  const listToShow = channelVideos.length > 0 ? channelVideos : videos.slice(0, 6);

  root.innerHTML = `
    <div class="ch-banner" aria-label="Channel banner"></div>
    <div class="ch-header">
      ${ch.avatar ? `<img class="ch-avatar" src="${ch.avatar}" alt="${ch.fullName || ch.name}" width="160" height="160" />` : '<span class="ch-avatar avatar-placeholder" aria-hidden="true"></span>'}
      <div class="ch-info">
        <h1 class="ch-name"><span></span>${ch.verified ? `<span class="channel-verified">${icons.verified}</span>` : ''}</h1>
        <div class="ch-meta-line">
          <span>${ch.handle}</span>
          <span class="ch-stat-item">${icons.peopleSmall}<span>${isSub ? '1.21m' : '1.2m'}</span></span>
          <span class="ch-stat-item">${icons.videoSmall}<span>${listToShow.length}</span></span>
        </div>
        <p class="ch-desc">${ch.description || `${ch.fullName || ch.name} — official channel.`}</p>
        <div class="ch-actions">
          <button type="button" id="ch-sub-btn" class="yt-pill-btn ch-sub-btn ${isSub ? 'secondary' : 'primary'}">${isSub ? 'Subscribed' : 'Subscribe'}</button>
        </div>
      </div>
    </div>
    <nav class="ch-tabs" aria-label="Channel tabs">
      ${['Home', 'Videos', 'Shorts', 'Live', 'Playlists', 'Posts']
        .map((tab) => `<button type="button" class="ch-tab${tab === activeChannelTab ? ' is-active' : ''}" data-tab="${tab}">${tab}</button>`)
        .join('')}
      <button type="button" class="icon-btn" id="ch-search-btn" aria-label="Search channel">${icons.search}</button>
    </nav>
    <div id="ch-tab-body"></div>
  `;
  root.querySelector('.ch-name span').textContent = ch.fullName || ch.name;
  root.querySelector('#ch-sub-btn').addEventListener('click', () => {
    const added = storage.toggleSubscribe(ch.id);
    showToast(added ? `Subscribed to ${ch.name}` : `Unsubscribed from ${ch.name}`);
    renderChannelView(ch);
  });
  root.querySelectorAll('.ch-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeChannelTab = btn.dataset.tab;
      renderChannelView(ch);
    });
  });
  root.querySelector('#ch-search-btn').addEventListener('click', () => {
    navigate(`./search.html?search_query=${encodeURIComponent(ch.name)}`);
  });

  const body = root.querySelector('#ch-tab-body');
  if (activeChannelTab === 'Shorts') {
    const row = document.createElement('div');
    row.className = 'shorts-row';
    shorts.slice(0, 5).forEach((s) => row.append(createShortCard(s, cardHandlers)));
    body.append(row);
  } else if (activeChannelTab === 'Live') {
    const live = videos.filter((v) => v.isLive);
    body.append(live.length > 0 ? renderGrid(live) : Object.assign(document.createElement('div'), { className: 'ch-empty', innerHTML: '<h2>No live streams</h2>' }));
  } else if (activeChannelTab === 'Playlists') {
    const mixes = videos.filter((v) => v.isMix);
    body.append(renderGrid(mixes.length > 0 ? mixes : listToShow.slice(0, 2)));
  } else if (activeChannelTab === 'Posts') {
    body.innerHTML = `<div class="ch-empty"><h2>No posts yet</h2><p>Community posts will appear here when added.</p></div>`;
  } else if (activeChannelTab === 'Videos') {
    const chips = document.createElement('div');
    chips.className = 'ch-sort-chips';
    chips.innerHTML = ['Latest', 'Popular', 'Oldest'].map((c) => `<button type="button" class="ch-sort-chip${c === activeVideoSort ? ' is-active' : ''}" data-s="${c}">${c}</button>`).join('');
    chips.querySelectorAll('.ch-sort-chip').forEach((b) => b.addEventListener('click', () => { activeVideoSort = b.dataset.s; renderChannelView(ch); }));
    body.append(chips, renderGrid(activeVideoSort === 'Oldest' ? [...listToShow].reverse() : listToShow));
  } else {
    body.append(renderGrid(listToShow));
  }
}

// ---------------------------------------------------------------------------
// Subscriptions View ("Latest" + "All subscriptions" + "Most relevant")
// ---------------------------------------------------------------------------

function renderSubscriptionsView() {
  document.title = 'Subscriptions — YouTube';
  root.innerHTML = `
    <div class="subs-head">
      <h1>Latest</h1>
      <button type="button" id="all-subs-btn" class="yt-pill-btn secondary">All subscriptions</button>
    </div>
    <div id="subs-latest"></div>
    <h2 class="subs-section-title">Most relevant</h2>
    <div id="subs-relevant"></div>
  `;
  root.querySelector('#all-subs-btn').addEventListener('click', () => {
    showToast('Showing all subscribed channels in sidebar');
  });
  root.querySelector('#subs-latest').append(renderGrid(videos.slice(0, 6)));
  root.querySelector('#subs-relevant').append(renderGrid(videos.slice(6, 12)));
}

// ---------------------------------------------------------------------------
// History View (2-column layout with right-side 250px controls panel)
// ---------------------------------------------------------------------------

function getHistoryDayLabel(ts) {
  const d = new Date(ts);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startItem = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startToday - startItem) / 86_400_000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { weekday: 'long' });
}

function openHistoryItemMenu(triggerBtn, item, { onRerender }) {
  const popover = document.getElementById('video-menu-popover');
  const listEl = document.getElementById('video-menu-list');
  if (!popover || !listEl) return;

  const wlSet = new Set(storage.getWatchLater());
  const isSaved = wlSet.has(item.id);
  listEl.innerHTML = '';
  const actions = [
    {
      label: 'Remove from watch history',
      icon: icons.trash,
      action: () => {
        const next = storage.getWatchHistory().filter((h) => h.id !== item.id);
        storage.setWatchHistory(next);
        showToast('Removed from watch history');
        onRerender();
      },
    },
    {
      label: 'Add to queue',
      icon: icons.queue,
      action: () => {
        storage.addToQueue(item.id);
        showToast(`Added "${item.title.slice(0, 28)}" to queue`);
      },
    },
    {
      label: isSaved ? 'Remove from Watch Later' : 'Save to Watch Later',
      icon: icons.watchLater,
      action: () => {
        const added = storage.toggleWatchLater(item.id);
        showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
      },
    },
    {
      label: 'Share',
      icon: icons.share,
      action: () => {
        navigator.clipboard?.writeText?.(`${window.location.origin}/${item.href.replace(/^\.\//, '')}`).catch(() => {});
        showToast('Link copied to clipboard');
      },
    },
  ];

  actions.forEach((act) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'yt-menu-item';
    btn.innerHTML = `<span class="yt-menu-item-icon">${act.icon}</span><span>${act.label}</span>`;
    btn.addEventListener('click', () => {
      if (typeof popover.hidePopover === 'function') popover.hidePopover();
      else popover.classList.remove(':popover-open');
      act.action();
    });
    listEl.append(btn);
  });

  if (typeof popover.showPopover === 'function') popover.showPopover();
  else popover.classList.add(':popover-open');

  const rect = triggerBtn.getBoundingClientRect();
  const popRect = popover.getBoundingClientRect();
  const left = Math.max(8, Math.min(window.innerWidth - popRect.width - 8, rect.right - popRect.width));
  const top = rect.bottom + popRect.height > window.innerHeight - 8
    ? Math.max(8, rect.top - popRect.height - 6)
    : rect.bottom + 4;
  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(top)}px`;
}

function createHistoryVideoRow(item, onRerender) {
  const row = document.createElement('article');
  row.className = 'history-card';
  const badgeHtml = item.isShort
    ? `<span class="history-short-badge" aria-label="Short">${icons.shortsColor}</span>`
    : `<span class="history-badge">${item.duration}</span>`;
  const pct = typeof item.progressPct === 'number' ? item.progressPct : 65;

  row.innerHTML = `
    <a class="history-thumb${item.isShort ? ' is-short' : ''}" href="${item.href}" aria-label="${item.title}">
      ${item.thumbnail ? `<img src="${item.thumbnail}" alt="" loading="lazy" />` : ''}
      ${!item.isShort && pct > 0 ? `<span class="history-progress" style="width:${Math.min(100, pct)}%" aria-hidden="true"></span>` : ''}
      ${badgeHtml}
      <div class="history-thumb-actions">
        <button type="button" class="history-thumb-pill" data-action="wl" aria-label="Save to Watch later">${icons.watchLater}</button>
        <button type="button" class="history-thumb-pill" data-action="queue" aria-label="Add to queue">${icons.queue}</button>
      </div>
    </a>
    <div class="history-body">
      <div class="history-body-top">
        <h3 class="history-row-title"><a href="${item.href}"></a></h3>
        <button type="button" class="icon-btn history-more-btn" aria-label="Action menu">${icons.moreDots}</button>
      </div>
      <div class="history-row-meta">
        <span class="history-ch-name"></span>
        ${item.verified ? `<span class="channel-verified">${icons.verified}</span>` : ''}
        ${item.views ? `<span class="history-meta-views">${item.isShort ? `• ${item.views}` : `${icons.playOutlineSmall}<span>${item.views}</span>`}</span>` : ''}
      </div>
      ${item.desc ? `<p class="history-row-desc">${item.desc}</p>` : ''}
    </div>
  `;

  row.querySelector('.history-row-title a').textContent = item.title;
  row.querySelector('.history-ch-name').textContent = item.channelName || '';

  row.querySelectorAll('.history-thumb-pill').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (btn.dataset.action === 'wl') {
        const added = storage.toggleWatchLater(item.id);
        showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
      } else {
        storage.addToQueue(item.id);
        showToast(`Added "${item.title.slice(0, 28)}" to queue`);
      }
    });
  });

  row.querySelector('.history-more-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    openHistoryItemMenu(e.currentTarget, item, { onRerender });
  });

  return row;
}

function createHistoryShortsShelf(shortItems, onRerender) {
  const shelf = document.createElement('section');
  shelf.className = 'history-shorts-shelf';
  shelf.innerHTML = `
    <div class="history-shorts-head">
      <div class="history-shorts-title">
        ${icons.shortsColor}
        <span>Shorts</span>
      </div>
      <button type="button" class="icon-btn history-shorts-more" aria-label="Shorts shelf options">${icons.moreDots}</button>
    </div>
    <div class="history-shorts-track-wrap">
      <div class="history-shorts-track"></div>
      <button type="button" class="history-shorts-next" aria-label="Next Shorts">${icons.chevronRight}</button>
    </div>
  `;

  const track = shelf.querySelector('.history-shorts-track');
  const nextBtn = shelf.querySelector('.history-shorts-next');

  shelf.querySelector('.history-shorts-more').addEventListener('click', () => {
    showToast('Shorts watch history options');
  });

  nextBtn.addEventListener('click', () => {
    track.scrollBy({ left: 320, behavior: 'smooth' });
  });

  shortItems.forEach((s) => {
    const card = document.createElement('article');
    card.className = 'history-short-card';
    card.innerHTML = `
      <a class="history-short-thumb" href="./shorts.html?s=${encodeURIComponent(s.id)}" aria-label="${s.title}">
        ${s.thumbnail ? `<img src="${s.thumbnail}" alt="" loading="lazy" />` : ''}
      </a>
      <div class="history-short-foot">
        <a class="history-short-title" href="./shorts.html?s=${encodeURIComponent(s.id)}"></a>
        <button type="button" class="icon-btn history-short-more" aria-label="More actions">${icons.moreDots}</button>
      </div>
      <span class="history-short-views">${s.views} views</span>
    `;
    card.querySelector('.history-short-title').textContent = s.title;
    card.querySelector('.history-short-more').addEventListener('click', (e) => {
      e.stopPropagation();
      openHistoryItemMenu(e.currentTarget, s, { onRerender });
    });
    track.append(card);
  });

  return shelf;
}

function showHistoryConfirmDialog({ title, paragraphsHtml, confirmLabel, onConfirm }) {
  const acct = getAccountById(storage.getActiveAccountId());
  const existing = document.getElementById('yt-history-confirm-dialog');
  existing?.remove();

  const dialog = document.createElement('dialog');
  dialog.id = 'yt-history-confirm-dialog';
  dialog.className = 'yt-confirm-dialog';
  dialog.innerHTML = `
    <div class="yt-confirm-box">
      <h2 class="yt-confirm-title">${title}</h2>
      <p class="yt-confirm-account">${acct.name} (${acct.email || 'pranavcs129@gmail.com'})</p>
      <div class="yt-confirm-copy">${paragraphsHtml}</div>
      <div class="yt-confirm-actions">
        <button type="button" class="yt-confirm-btn cancel" id="yt-confirm-cancel">Cancel</button>
        <button type="button" class="yt-confirm-btn primary" id="yt-confirm-ok">${confirmLabel}</button>
      </div>
    </div>
  `;

  document.body.append(dialog);

  const cleanup = () => {
    try { dialog.close(); } catch {}
    dialog.remove();
  };

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) cleanup();
  });
  dialog.addEventListener('cancel', cleanup);

  dialog.querySelectorAll('.yt-confirm-link').forEach((link) => {
    link.addEventListener('click', () => {
      cleanup();
    });
  });

  dialog.querySelector('#yt-confirm-cancel').addEventListener('click', cleanup);
  dialog.querySelector('#yt-confirm-ok').addEventListener('click', () => {
    cleanup();
    onConfirm();
  });

  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function renderHistoryView() {
  document.title = 'Watch history — YouTube';
  historyPaused = storage.getHistoryPaused();

  const entries = storage.getWatchHistory();
  const normalized = entries
    .map((h) => {
      const item = normalizePlaylistItem(getVideoById(h.id));
      if (!item) return null;
      return {
        ...item,
        watchedAt: h.watchedAt || Date.now(),
        progressPct: h.progressPct,
        desc: h.desc || '',
        dayLabel: getHistoryDayLabel(h.watchedAt || Date.now()),
      };
    })
    .filter(Boolean);

  const filtered = normalized.filter((item) => {
    if (historySearch && !`${item.title} ${item.channelName}`.toLowerCase().includes(historySearch.toLowerCase())) {
      return false;
    }
    if (historyFilter === 'Videos') return !item.isShort;
    if (historyFilter === 'Shorts') return item.isShort;
    if (historyFilter === 'Music') {
      return (item.categories || []).includes('Music') || String(item.soundTitle || '').length > 0;
    }
    return true;
  });

  root.innerHTML = `
    <div class="history-layout">
      <div class="history-feed">
        <h1 class="history-title">Watch history</h1>
        <div class="ch-sort-chips history-chips">
          ${['All', 'Videos', 'Shorts', 'Music'].map((c) => `<button type="button" class="ch-sort-chip${c === historyFilter ? ' is-active' : ''}" data-hf="${c}">${c}</button>`).join('')}
        </div>
        <div class="history-groups" id="history-list"></div>
      </div>
      <aside class="history-controls" aria-label="History controls">
        <form class="history-search-form" id="history-search-form">
          <span class="history-search-icon">${icons.search}</span>
          <input id="history-search-input" type="text" placeholder="Search watch history" value="" />
          <button type="button" id="history-search-clear" class="history-search-clear" aria-label="Clear search" ${historySearch ? '' : 'hidden'}>${icons.close}</button>
        </form>
        <button type="button" class="history-ctrl-btn" id="h-clear">${icons.trash}<span>Clear all watch history</span></button>
        <button type="button" class="history-ctrl-btn" id="h-pause">${historyPaused ? icons.playSolid : icons.pauseSolid}<span>${historyPaused ? 'Turn on watch history' : 'Pause watch history'}</span></button>
        <a class="history-ctrl-btn" id="h-manage" href="./channel.html?section=activity">${icons.settings}<span>Manage all history</span></a>
        <div class="history-ctrl-links">
          <button type="button" class="history-ctrl-sub" data-hsub="Comments">Comments</button>
          <button type="button" class="history-ctrl-sub" data-hsub="Posts">Posts</button>
          <button type="button" class="history-ctrl-sub" data-hsub="Live chat">Live chat</button>
        </div>
      </aside>
    </div>
  `;

  const searchInput = root.querySelector('#history-search-input');
  const clearSearchBtn = root.querySelector('#history-search-clear');
  searchInput.value = historySearch;

  searchInput.addEventListener('input', () => {
    clearSearchBtn.hidden = searchInput.value.trim().length === 0;
  });
  clearSearchBtn.addEventListener('click', () => {
    historySearch = '';
    renderHistoryView();
  });
  root.querySelector('#history-search-form').addEventListener('submit', (e) => {
    e.preventDefault();
    historySearch = searchInput.value.trim();
    renderHistoryView();
  });
  root.querySelectorAll('[data-hf]').forEach((b) =>
    b.addEventListener('click', () => {
      historyFilter = b.dataset.hf;
      renderHistoryView();
    }),
  );
  root.querySelector('#h-clear').addEventListener('click', () => {
    showHistoryConfirmDialog({
      title: 'Clear watch history?',
      paragraphsHtml: `
        <p>Your YouTube watch history will be cleared from all YouTube apps on all devices.</p>
        <p>Your video recommendations will be reset, but may still be influenced by activity on other Google products. To learn more, visit <a class="yt-confirm-link" href="./channel.html?section=activity">My Activity</a>.</p>
      `,
      confirmLabel: 'Clear watch history',
      onConfirm: () => {
        storage.clearHistory();
        showToast('Watch history cleared');
        renderHistoryView();
      },
    });
  });
  root.querySelector('#h-pause').addEventListener('click', () => {
    const turningOn = historyPaused;
    showHistoryConfirmDialog({
      title: turningOn ? 'Turn on watch history?' : 'Pause watch history?',
      paragraphsHtml: turningOn
        ? `
          <p>Turning on YouTube Watch History allows YouTube to save videos you watch so you can easily find them again and receive better recommendations.</p>
          <p>You can view, edit and delete your private <a class="yt-confirm-link" href="./channel.html?section=activity">YouTube Watch History</a> data at any time.</p>
        `
        : `
          <p>Pausing YouTube Watch History can make it harder to find videos that you have watched and you may see fewer recommendations for new videos in YouTube and other Google products.</p>
          <p>Remember, pausing this setting doesn't delete any previous activity but you can view, edit and delete your private <a class="yt-confirm-link" href="./channel.html?section=activity">YouTube Watch History</a> data at any time. When you pause and clear your watch history, YouTube features that rely on history to personalise your experience are disabled.</p>
        `,
      confirmLabel: turningOn ? 'Turn on' : 'Pause',
      onConfirm: () => {
        historyPaused = !historyPaused;
        storage.setHistoryPaused(historyPaused);
        showToast(historyPaused ? 'Watch history paused' : 'Watch history turned on');
        renderHistoryView();
      },
    });
  });
  root.querySelectorAll('[data-hsub]').forEach((btn) =>
    btn.addEventListener('click', () => showToast(`${btn.dataset.hsub} activity log is currently unavailable`)),
  );

  const list = root.querySelector('#history-list');
  if (filtered.length === 0) {
    list.innerHTML = `<div class="ch-empty"><h2>Your watch history is empty</h2><p>Videos you watch on the Watch page appear here automatically.</p><a class="yt-pill-btn primary" href="./index.html">Browse Home</a></div>`;
    return;
  }

  // Group items by day label in order of appearance
  const groups = [];
  const byDay = new Map();
  filtered.forEach((item) => {
    if (!byDay.has(item.dayLabel)) {
      const grp = { label: item.dayLabel, items: [] };
      byDay.set(item.dayLabel, grp);
      groups.push(grp);
    }
    byDay.get(item.dayLabel).items.push(item);
  });

  groups.forEach((grp) => {
    const daySection = document.createElement('section');
    daySection.className = 'history-day-group';

    const label = document.createElement('h2');
    label.className = 'history-date-label';
    label.textContent = grp.label;
    daySection.append(label);

    const groupShorts = grp.items.filter((i) => i.isShort);
    const groupVideos = grp.items.filter((i) => !i.isShort);

    // When a day has 2+ Shorts (like past days in YouTube History), render them as a horizontal Shorts shelf
    if (groupShorts.length >= 2 && historyFilter !== 'Videos') {
      daySection.append(createHistoryShortsShelf(groupShorts, renderHistoryView));
      groupVideos.forEach((v) => daySection.append(createHistoryVideoRow(v, renderHistoryView)));
    } else {
      grp.items.forEach((v) => daySection.append(createHistoryVideoRow(v, renderHistoryView)));
    }

    list.append(daySection);
  });
}

// ---------------------------------------------------------------------------
// Watch Later & Liked Videos (Left sticky 360px summary card + numbered list)
// ---------------------------------------------------------------------------

function normalizePlaylistItem(raw) {
  if (!raw) return null;
  const isShort = Boolean(
    raw.isShort || raw.soundTitle || String(raw.id || '').startsWith('short-'),
  );
  const channelName =
    raw.channelName ||
    getChannelById(raw.channelId)?.name ||
    raw.channelHandle ||
    '';
  const rawViews = String(raw.views || '');
  const views = rawViews.replace(/\s*views$/i, '').toLowerCase();
    return {
      ...raw,
      isShort,
      channelName,
      views,
      duration: raw.duration || (isShort ? '0:58' : '4:12'),
      uploadedAt: raw.uploadedAt || (isShort ? '1 yr ago' : ''),
      href: isShort
        ? `./shorts.html?s=${encodeURIComponent(raw.id)}`
        : `./watch.html?v=${encodeURIComponent(raw.id)}`,
    };
}

function parseViewMetric(str = '') {
  const n = parseFloat(String(str).replace(/[^\d.]/g, '')) || 0;
  if (/m/i.test(str)) return n * 1_000_000;
  if (/k/i.test(str)) return n * 1_000;
  return n;
}

const PL_SORT_OPTIONS = [
  { id: 'manual', label: 'Manual' },
  { id: 'added-newest', label: 'Date added (newest)' },
  { id: 'added-oldest', label: 'Date added (oldest)' },
  { id: 'popular', label: 'Most popular' },
];

function openPlaylistRowMenu(triggerBtn, item, { isWatchLater, rawIds, onRerender }) {
  const popover = document.getElementById('video-menu-popover');
  const listEl = document.getElementById('video-menu-list');
  if (!popover || !listEl) return;

  listEl.innerHTML = '';
  const actions = [
    {
      label: 'Add to queue',
      icon: icons.queue,
      action: () => {
        storage.addToQueue(item.id);
        showToast(`Added "${item.title.slice(0, 28)}" to queue`);
      },
    },
    ...(isWatchLater
      ? [
          {
            label: 'Remove from Watch Later',
            icon: icons.trash || icons.close,
            action: () => {
              const next = storage.getWatchLater().filter((id) => id !== item.id);
              storage.setWatchLater(next);
              showToast('Removed from Watch Later');
              onRerender();
            },
          },
          {
            label: 'Move to top',
            icon: icons.arrowUp || icons.sort,
            action: () => {
              const cur = storage.getWatchLater().filter((id) => id !== item.id);
              storage.setWatchLater([item.id, ...cur]);
              plSort = 'manual';
              showToast('Moved to top');
              onRerender();
            },
          },
          {
            label: 'Move to bottom',
            icon: icons.arrowDown || icons.sort,
            action: () => {
              const cur = storage.getWatchLater().filter((id) => id !== item.id);
              storage.setWatchLater([...cur, item.id]);
              plSort = 'manual';
              showToast('Moved to bottom');
              onRerender();
            },
          },
        ]
      : []),
    {
      label: 'Share',
      icon: icons.share,
      action: () => {
        navigator.clipboard?.writeText?.(`${window.location.origin}/watch.html?v=${item.id}`).catch(() => {});
        showToast('Link copied to clipboard');
      },
    },
  ];

  actions.forEach((act) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'yt-menu-item';
    btn.innerHTML = `<span class="yt-menu-item-icon">${act.icon}</span><span>${act.label}</span>`;
    btn.addEventListener('click', () => {
      if (typeof popover.hidePopover === 'function') popover.hidePopover();
      else popover.classList.remove(':popover-open');
      act.action();
    });
    listEl.append(btn);
  });

  if (typeof popover.showPopover === 'function') popover.showPopover();
  else popover.classList.add(':popover-open');

  const rect = triggerBtn.getBoundingClientRect();
  const popRect = popover.getBoundingClientRect();
  const left = Math.max(8, Math.min(window.innerWidth - popRect.width - 8, rect.right - popRect.width));
  const top = rect.bottom + popRect.height > window.innerHeight - 8
    ? Math.max(8, rect.top - popRect.height - 6)
    : rect.bottom + 4;
  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(top)}px`;
}

function renderPlaylistDetailView(title, ids, isManualSortable) {
  document.title = `${title} — YouTube`;
  const acct = getAccountById(storage.getActiveAccountId());
  const allItems = ids.map((id) => normalizePlaylistItem(getVideoById(id))).filter(Boolean);

  let items = allItems.filter((i) => {
    if (plFilter === 'Videos') return !i.isShort;
    if (plFilter === 'Shorts') return i.isShort;
    return true;
  });

  if (isManualSortable) {
    if (plSort === 'added-newest') items = [...items].reverse();
    else if (plSort === 'popular') items = [...items].sort((a, b) => parseViewMetric(b.views) - parseViewMetric(a.views));
  }

  const activeSortLabel = PL_SORT_OPTIONS.find((o) => o.id === plSort)?.label || 'Manual';
  const heroThumb = allItems[0]?.thumbnail || '';
  const isWatchLater = title.toLowerCase() === 'watch later';
  const listParam = isWatchLater
    ? 'watch-later'
    : title.toLowerCase() === 'liked videos'
      ? 'liked-videos'
      : params.get('list') || '';
  const buildWatchHref = (item) => {
    if (!item) return './index.html';
    if (item.isShort) return `./shorts.html?s=${encodeURIComponent(item.id)}`;
    return listParam
      ? `./watch.html?v=${encodeURIComponent(item.id)}&list=${encodeURIComponent(listParam)}`
      : item.href;
  };
  const firstPlayHref = buildWatchHref(allItems.find((i) => !i.isShort) || allItems[0]);

  root.innerHTML = `
    <div class="pl-layout">
      <aside class="pl-summary">
        <a class="pl-cover" href="${firstPlayHref}">
          ${heroThumb ? `<img src="${heroThumb}" alt="" />` : ''}
          <span class="pl-cover-overlay">${icons.playSolid}<span>Play all</span></span>
        </a>
        <h1 class="pl-title">${title}</h1>
        <div class="pl-author">${acct.name}</div>
        <div class="pl-meta">${allItems.length} ${allItems.length === 1 ? 'video' : 'videos'}&nbsp;&nbsp;No views&nbsp;&nbsp;Last updated today</div>
        <div class="pl-icon-row">
          <button type="button" class="pl-circle-btn" id="pl-dl" aria-label="Download">${icons.download}</button>
          <button type="button" class="pl-circle-btn" id="pl-more" aria-label="More actions">${icons.moreDots}</button>
        </div>
        <div class="pl-btn-row">
          <a class="pl-pill primary" href="${firstPlayHref}">${icons.playSolid}<span>Play all</span></a>
          <button type="button" class="pl-pill secondary" id="pl-shuffle">${icons.shuffle}<span>Shuffle</span></button>
        </div>
      </aside>
      <div class="pl-list-wrap">
        ${!plAlertDismissed && allItems.length > 0 ? `<div class="pl-alert-banner" id="pl-alert-banner"><span>2 unavailable videos are hidden</span><button type="button" class="pl-alert-close" id="pl-alert-dismiss" aria-label="Dismiss notice">${icons.close}</button></div>` : ''}
        <div class="pl-list-toolbar">
          ${isManualSortable ? `
            <div class="pl-sort-wrap">
              <button type="button" class="pl-sort-trigger" id="pl-sort-btn" aria-haspopup="listbox" aria-expanded="${plSortOpen}">
                <span>${activeSortLabel}</span>
                ${icons.chevronDown}
              </button>
              <div class="pl-sort-menu" id="pl-sort-menu" role="listbox" ${plSortOpen ? '' : 'hidden'}>
                ${PL_SORT_OPTIONS.map((opt) => `<button type="button" class="pl-sort-option${opt.id === plSort ? ' is-active' : ''}" role="option" aria-selected="${opt.id === plSort}" data-plsort="${opt.id}">${opt.label}</button>`).join('')}
              </div>
            </div>
          ` : ''}
          ${['All', 'Videos', 'Shorts'].map((c) => `<button type="button" class="pl-filter-chip${c === plFilter ? ' is-active' : ''}" data-pf="${c}">${c}</button>`).join('')}
        </div>
        <div class="pl-rows" id="pl-rows"></div>
      </div>
    </div>
  `;

  root.querySelector('#pl-alert-dismiss')?.addEventListener('click', () => {
    plAlertDismissed = true;
    root.querySelector('#pl-alert-banner')?.remove();
  });

  root.querySelector('#pl-dl').addEventListener('click', () => showToast('Downloads are currently unavailable'));
  root.querySelector('#pl-more').addEventListener('click', () => {
    if (!allItems.length) {
      showToast('No items in playlist');
      return;
    }
    showToast(`${title} • ${allItems.length} saved items`);
  });
  root.querySelector('#pl-shuffle').addEventListener('click', () => {
    if (!allItems.length) {
      showToast('Add videos first');
      return;
    }
    const playable = allItems.filter((i) => !i.isShort);
    const pool = playable.length ? playable : allItems;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    navigate(buildWatchHref(pick));
  });

  const sortBtn = root.querySelector('#pl-sort-btn');
  const sortMenu = root.querySelector('#pl-sort-menu');
  if (sortBtn && sortMenu) {
    sortBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      plSortOpen = !plSortOpen;
      sortMenu.hidden = !plSortOpen;
      sortBtn.setAttribute('aria-expanded', String(plSortOpen));
    });
    sortMenu.querySelectorAll('[data-plsort]').forEach((optBtn) => {
      optBtn.addEventListener('click', () => {
        plSort = optBtn.dataset.plsort;
        plSortOpen = false;
        renderPlaylistDetailView(title, isWatchLater ? storage.getWatchLater() : ids, isManualSortable);
      });
    });
  }

  root.querySelectorAll('[data-pf]').forEach((b) =>
    b.addEventListener('click', () => {
      plFilter = b.dataset.pf;
      plSortOpen = false;
      renderPlaylistDetailView(title, isWatchLater ? storage.getWatchLater() : ids, isManualSortable);
    }),
  );

  const rows = root.querySelector('#pl-rows');
  if (items.length === 0) {
    rows.innerHTML = `<div class="ch-empty"><h2>No videos in ${title}</h2><p>Save or like videos to collect them here.</p><a class="yt-pill-btn primary" href="./index.html">Browse Home</a></div>`;
    return;
  }

  let dragSourceId = null;

  items.forEach((v, idx) => {
    const row = document.createElement('div');
    row.className = 'pl-row';
    if (isManualSortable && plSort === 'manual') {
      row.draggable = true;
      row.dataset.videoId = v.id;
    }
    const subParts = [v.channelName, v.views, v.uploadedAt].filter(Boolean);
    const rowPlayHref = buildWatchHref(v);
    row.innerHTML = `
      <span class="pl-index${isManualSortable && plSort === 'manual' ? ' is-draggable' : ''}">${isManualSortable ? icons.dragHandle : idx + 1}</span>
      <a class="pl-row-thumb${v.isShort ? ' is-short' : ''}" href="${rowPlayHref}" aria-label="${v.title}">
        ${v.thumbnail ? `<img src="${v.thumbnail}" alt="" loading="lazy" />` : ''}
        <span class="history-badge">${v.duration}</span>
      </a>
      <div class="pl-row-body">
        <h3 class="pl-row-title"><a href="${rowPlayHref}"></a></h3>
        <div class="pl-row-meta">${subParts.join(' • ')}</div>
      </div>
      <button type="button" class="icon-btn pl-row-menu" aria-label="Action menu">${icons.moreDots}</button>
    `;
    row.querySelector('.pl-row-title a').textContent = v.title;

    row.querySelector('.pl-row-menu').addEventListener('click', (e) => {
      e.stopPropagation();
      openPlaylistRowMenu(e.currentTarget, v, {
        isWatchLater,
        rawIds: ids,
        onRerender: () => renderPlaylistDetailView(title, isWatchLater ? storage.getWatchLater() : ids, isManualSortable),
      });
    });

    if (isManualSortable && plSort === 'manual') {
      row.addEventListener('dragstart', () => {
        dragSourceId = v.id;
        row.classList.add('is-dragging');
      });
      row.addEventListener('dragend', () => {
        dragSourceId = null;
        row.classList.remove('is-dragging');
        rows.querySelectorAll('.is-drop-target').forEach((el) => el.classList.remove('is-drop-target'));
      });
      row.addEventListener('dragover', (e) => {
        if (!dragSourceId || dragSourceId === v.id) return;
        e.preventDefault();
        row.classList.add('is-drop-target');
      });
      row.addEventListener('dragleave', () => row.classList.remove('is-drop-target'));
      row.addEventListener('drop', (e) => {
        e.preventDefault();
        row.classList.remove('is-drop-target');
        if (!dragSourceId || dragSourceId === v.id) return;
        const cur = storage.getWatchLater();
        const fromIdx = cur.indexOf(dragSourceId);
        const toIdx = cur.indexOf(v.id);
        if (fromIdx === -1 || toIdx === -1) return;
        const next = [...cur];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        storage.setWatchLater(next);
        renderPlaylistDetailView(title, next, true);
      });
    }

    rows.append(row);
  });
}

function openPlaylistCardMenu(triggerBtn, pl) {
  const popover = document.getElementById('video-menu-popover');
  const listEl = document.getElementById('video-menu-list');
  if (!popover || !listEl) return;

  listEl.innerHTML = '';
  const actions = [
    {
      label: 'Play all',
      icon: icons.playSolid,
      action: () => navigate(pl.playHref),
    },
    {
      label: 'View full playlist',
      icon: icons.playlists,
      action: () => navigate(pl.fullHref),
    },
    {
      label: 'Share',
      icon: icons.share,
      action: () => {
        navigator.clipboard?.writeText?.(`${window.location.origin}/${pl.fullHref.replace(/^\.\//, '')}`).catch(() => {});
        showToast('Link copied to clipboard');
      },
    },
  ];

  actions.forEach((act) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'yt-menu-item';
    btn.innerHTML = `<span class="yt-menu-item-icon">${act.icon}</span><span>${act.label}</span>`;
    btn.addEventListener('click', () => {
      if (typeof popover.hidePopover === 'function') popover.hidePopover();
      else popover.classList.remove(':popover-open');
      act.action();
    });
    listEl.append(btn);
  });

  if (typeof popover.showPopover === 'function') popover.showPopover();
  else popover.classList.add(':popover-open');

  const rect = triggerBtn.getBoundingClientRect();
  const popRect = popover.getBoundingClientRect();
  const left = Math.max(8, Math.min(window.innerWidth - popRect.width - 8, rect.right - popRect.width));
  const top = rect.bottom + popRect.height > window.innerHeight - 8
    ? Math.max(8, rect.top - popRect.height - 6)
    : rect.bottom + 4;
  popover.style.left = `${Math.round(left)}px`;
  popover.style.top = `${Math.round(top)}px`;
}

function renderPlaylistsView() {
  document.title = 'Playlists — YouTube';
  const mixes = videos.filter((v) => v.isMix).map((v) => ({
    id: v.id,
    title: v.title,
    type: 'Music',
    isPlaylist: true,
    privacy: 'Public  Playlist',
    count: '50+ videos',
    updated: '',
    thumbnail: v.thumbnail || '',
    playHref: `./watch.html?v=${encodeURIComponent(v.id)}&list=${encodeURIComponent(v.id)}`,
    fullHref: `./channel.html?section=playlist&list=${encodeURIComponent(v.id)}`,
  }));
  const wlIds = storage.getWatchLater();
  const likedIds = storage.getLikedVideos();
  const firstWlVideo = wlIds.map(getVideoById).find((v) => v && !v.soundTitle && !String(v.id).startsWith('short-')) || getVideoById(wlIds[0]);
  const firstLikedVideo = likedIds.map(getVideoById).find((v) => v && !v.soundTitle && !String(v.id).startsWith('short-')) || getVideoById(likedIds[0]);

  const customEntries = storage.getCustomPlaylists().map((pl) => {
    const first = (pl.videoIds || []).map(getVideoById).find(Boolean);
    return {
      id: pl.id,
      title: pl.title,
      type: 'Owned',
      isPlaylist: true,
      privacy: `${pl.visibility || 'Private'}  Playlist`,
      count: `${(pl.videoIds || []).length} ${(pl.videoIds || []).length === 1 ? 'video' : 'videos'}`,
      updated: 'Updated recently',
      thumbnail: first?.thumbnail || '',
      playHref: first
        ? `./watch.html?v=${encodeURIComponent(first.id)}&list=${encodeURIComponent(pl.id)}`
        : `./channel.html?section=playlist&list=${encodeURIComponent(pl.id)}`,
      fullHref: `./channel.html?section=playlist&list=${encodeURIComponent(pl.id)}`,
    };
  });

  const catalog = [
    ...customEntries,
    {
      id: 'liked-videos',
      title: 'Liked videos',
      type: 'Owned',
      isPlaylist: true,
      privacy: 'Private  Playlist',
      count: `${likedIds.length} ${likedIds.length === 1 ? 'video' : 'videos'}`,
      updated: 'Updated today',
      thumbnail: firstLikedVideo?.thumbnail || '',
      playHref: firstLikedVideo
        ? `./watch.html?v=${encodeURIComponent(firstLikedVideo.id)}&list=liked-videos`
        : './channel.html?section=liked-videos',
      fullHref: './channel.html?section=liked-videos',
    },
    {
      id: 'watch-later',
      title: 'Watch Later',
      type: 'Owned',
      isPlaylist: true,
      privacy: 'Private  Playlist',
      count: `${wlIds.length} ${wlIds.length === 1 ? 'video' : 'videos'}`,
      updated: '',
      thumbnail: firstWlVideo?.thumbnail || '',
      playHref: firstWlVideo
        ? `./watch.html?v=${encodeURIComponent(firstWlVideo.id)}&list=watch-later`
        : './channel.html?section=watch-later',
      fullHref: './channel.html?section=watch-later',
    },
    ...mixes,
  ];

  let list = catalog.filter((pl) => {
    if (!playlistsChip || playlistsChip === 'Playlists') return true;
    return pl.type === playlistsChip;
  });
  if (playlistsSort === 'az') list = [...list].sort((a, b) => a.title.localeCompare(b.title));

  const sortLabel = playlistsSort === 'az' ? 'A–Z' : 'Recently added';

  root.innerHTML = `
    <h1 class="pl-page-heading">Playlists</h1>
    <div class="playlists-toolbar">
      <div class="pl-sort-wrap">
        <button type="button" class="playlists-sort-trigger" id="playlists-sort-btn" aria-haspopup="listbox" aria-expanded="${playlistsSortOpen}">
          <span>${sortLabel}</span>
          ${icons.chevronDown}
        </button>
        <div class="pl-sort-menu" id="playlists-sort-menu" role="listbox" ${playlistsSortOpen ? '' : 'hidden'}>
          <button type="button" class="pl-sort-option${playlistsSort === 'recent' ? ' is-active' : ''}" role="option" aria-selected="${playlistsSort === 'recent'}" data-plg-sort="recent">Recently added</button>
          <button type="button" class="pl-sort-option${playlistsSort === 'az' ? ' is-active' : ''}" role="option" aria-selected="${playlistsSort === 'az'}" data-plg-sort="az">A–Z</button>
        </div>
      </div>
      ${['Playlists', 'Music', 'Owned']
        .map((c) => `<button type="button" class="pl-filter-chip${c === playlistsChip ? ' is-active' : ''}" data-plc="${c}">${c}</button>`)
        .join('')}
    </div>
    <div class="playlists-grid" id="playlists-grid"></div>
  `;

  const plSortBtn = root.querySelector('#playlists-sort-btn');
  const plSortMenu = root.querySelector('#playlists-sort-menu');
  plSortBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    playlistsSortOpen = !playlistsSortOpen;
    plSortMenu.hidden = !playlistsSortOpen;
    plSortBtn.setAttribute('aria-expanded', String(playlistsSortOpen));
  });
  plSortMenu?.querySelectorAll('[data-plg-sort]').forEach((opt) => {
    opt.addEventListener('click', () => {
      playlistsSort = opt.dataset.plgSort;
      playlistsSortOpen = false;
      renderPlaylistsView();
    });
  });

  root.querySelectorAll('[data-plc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playlistsChip = playlistsChip === btn.dataset.plc ? '' : btn.dataset.plc;
      playlistsSortOpen = false;
      renderPlaylistsView();
    });
  });

  const grid = root.querySelector('#playlists-grid');
  list.forEach((pl) => {
    const card = document.createElement('article');
    card.className = 'pl-grid-card';
    card.innerHTML = `
      <a class="pl-grid-thumb-wrap" href="${pl.playHref}" aria-label="${pl.title}">
        <span class="pl-grid-stack-1" aria-hidden="true"></span>
        <span class="pl-grid-stack-2" aria-hidden="true"></span>
        <div class="pl-grid-cover">
          ${pl.thumbnail ? `<img src="${pl.thumbnail}" alt="" loading="lazy" />` : ''}
          <span class="pl-grid-hover-overlay">${icons.playSolid}<span>Play all</span></span>
          <span class="pl-grid-count">${icons.playlists}<span>${pl.count}</span></span>
        </div>
      </a>
      <div class="pl-grid-title-row">
        <h3 class="pl-grid-title"><a href="${pl.playHref}"></a></h3>
        <button type="button" class="pl-grid-menu-btn" aria-label="Playlist actions">${icons.moreDots}</button>
      </div>
      <div class="pl-grid-meta">${pl.privacy}</div>
      ${pl.updated ? `<div class="pl-grid-meta">${pl.updated}</div>` : ''}
      <a class="pl-grid-link" href="${pl.fullHref}">View full playlist</a>
    `;
    card.querySelector('.pl-grid-title a').textContent = pl.title;
    card.querySelector('.pl-grid-menu-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      openPlaylistCardMenu(e.currentTarget, pl);
    });
    grid.append(card);
  });
}

function formatActivityClock(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function renderMyActivityView() {
  document.title = 'YouTube History — Google My Activity';
  const acct = getAccountById(storage.getActiveAccountId());
  const paused = storage.getHistoryPaused();
  const q = activitySearch.trim().toLowerCase();

  const videoEntries = storage
    .getWatchHistory()
    .map((h) => {
      const v = normalizePlaylistItem(getVideoById(h.id));
      if (!v) return null;
      return {
        kind: 'watch',
        id: v.id,
        title: v.title,
        channelName: v.channelName,
        channelId: v.channelId,
        duration: v.duration,
        progressPct: typeof h.progressPct === 'number' ? h.progressPct : 65,
        thumbnail: v.thumbnail || '',
        href: v.href,
        watchedAt: h.watchedAt || Date.now(),
        dayLabel: getHistoryDayLabel(h.watchedAt || Date.now()),
        clock: formatActivityClock(h.watchedAt || Date.now()),
      };
    })
    .filter(Boolean);

  const searchEntries = storage.getSearchHistory().map((term, idx) => {
    const ts = Date.now() - (idx + 1) * 5_400_000;
    return {
      kind: 'search',
      id: `q-${term}`,
      query: term,
      dayLabel: getHistoryDayLabel(ts),
      watchedAt: ts,
      clock: formatActivityClock(ts),
    };
  });

  const allEntries = [...videoEntries, ...searchEntries]
    .sort((a, b) => b.watchedAt - a.watchedAt)
    .filter((item) => {
      if (!q) return true;
      return item.kind === 'search'
        ? item.query.toLowerCase().includes(q)
        : `${item.title} ${item.channelName}`.toLowerCase().includes(q);
    });

  const groups = [];
  const byDay = new Map();
  allEntries.forEach((item) => {
    if (!byDay.has(item.dayLabel)) {
      const grp = { label: item.dayLabel, items: [] };
      byDay.set(item.dayLabel, grp);
      groups.push(grp);
    }
    byDay.get(item.dayLabel).items.push(item);
  });

  const extArrowIcon = `<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7zm-2 16H5V7h7V5H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-7h-2v7h-5z"/></svg>`;
  const ytSmallLogo = `<svg viewBox="0 0 28 20" width="18" height="13" aria-hidden="true"><path fill="#FF0033" d="M27.42 3.12A3.51 3.51 0 0 0 24.95.64C22.77.05 14 .05 14 .05S5.23.05 3.05.64A3.51 3.51 0 0 0 .58 3.12C0 5.31 0 10 0 10s0 4.69.58 6.88a3.51 3.51 0 0 0 2.47 2.48C5.23 19.95 14 19.95 14 19.95s8.77 0 10.95-.59a3.51 3.51 0 0 0 2.47-2.48C28 14.69 28 10 28 10s0-4.69-.58-6.88z"/><path fill="#FFFFFF" d="M11.2 14.27 18.48 10 11.2 5.73v8.54z"/></svg>`;
  const appsGridIcon = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M6 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6 12c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm-6 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0-6c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6 0c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6-10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm6 6c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 6c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2z"/></svg>`;
  const shieldGIcon = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#8ab4f8"/><path fill="#202124" d="M12 10.6v2.8h4c-.18 1.15-1.35 3.35-4 3.35-2.42 0-4.38-2-4.38-4.45S9.58 7.85 12 7.85c1.38 0 2.3.58 2.83 1.08l1.92-1.85C15.5 5.9 13.9 5.2 12 5.2 8.24 5.2 5.2 8.24 5.2 12s3.04 6.8 6.8 6.8c3.92 0 6.53-2.75 6.53-6.63 0-.45-.05-.8-.11-1.17H12z"/></svg>`;

  root.innerHTML = `
    <div class="gact-shell">
      <header class="gact-header">
        <div class="gact-header-left">
          <a class="gact-brand" href="./channel.html?section=history" title="Return to YouTube Watch history">Google</a>
        </div>
        <div class="gact-header-right">
          <button type="button" class="icon-btn gact-hdr-btn" id="gact-help-top" aria-label="Help">${icons.help}</button>
          <a class="icon-btn gact-hdr-btn" href="./index.html" aria-label="Back to YouTube" title="YouTube Home">${appsGridIcon}</a>
          <a class="gact-avatar-btn" href="./channel.html?section=history" title="Back to Watch history">
            <img src="${acct.avatar}" alt="${acct.name}" width="32" height="32" />
          </a>
        </div>
      </header>
      <div class="gact-body">
        <aside class="gact-nav" aria-label="Activity sections">
          <button type="button" class="gact-nav-item${activityTab === 'history' ? ' is-active' : ''}" data-gtab="history">${icons.history}<span>History</span></button>
          <button type="button" class="gact-nav-item${activityTab === 'controls' ? ' is-active' : ''}" data-gtab="controls">${icons.settings}<span>Controls</span></button>
          <button type="button" class="gact-nav-item${activityTab === 'interactions' ? ' is-active' : ''}" data-gtab="interactions">${icons.comment}<span>Interactions</span></button>
          <div class="gact-nav-divider"></div>
          <button type="button" class="gact-nav-item" id="gact-help-btn">${icons.help}<span>Help and feedback</span></button>
          <a class="gact-nav-item gact-back-link" href="./channel.html?section=history">${icons.arrowBack}<span>Back to YouTube</span></a>
        </aside>
        <main class="gact-main">
          <h1 class="gact-heading">YouTube History</h1>

          <section class="gact-card gact-hero-card">
            <div class="gact-hero-icon">${ytSmallLogo}</div>
            <div class="gact-hero-copy">
              <div class="gact-hero-title">${paused ? 'YouTube History is paused' : 'Keeping your history makes YouTube more personal'}</div>
              <button type="button" class="gact-blue-link" id="gact-learn-more">LEARN MORE</button>
            </div>
          </section>

          <section class="gact-card gact-controls-card">
            <button type="button" class="gact-ctrl-row" id="gact-saving-row">
              <span class="gact-ctrl-left">
                <span class="gact-ctrl-icon ${paused ? 'is-muted' : 'is-blue'}">${icons.check}</span>
                <span>${paused ? 'YouTube History is paused (click to turn on)' : 'Saving your YouTube history'}</span>
              </span>
              <span class="gact-ctrl-chev">${icons.chevronRight}</span>
            </button>
            <div class="gact-row-divider"></div>
            <button type="button" class="gact-ctrl-row" id="gact-autodel-row">
              <span class="gact-ctrl-left">
                <span class="gact-ctrl-icon">${icons.trash}</span>
                <span>Auto-delete (${activityAutoDelete})</span>
              </span>
              <span class="gact-ctrl-chev">${icons.chevronRight}</span>
            </button>
          </section>

          <div class="gact-card gact-privacy-bar">
            <span class="gact-privacy-left">${shieldGIcon}<span>Google protects your privacy and security.</span></span>
            <button type="button" class="gact-blue-text-btn" id="gact-verify-btn">Manage My Activity verification</button>
          </div>

          <div class="gact-toolbar">
            <div class="gact-toolbar-left">
              <button type="button" class="icon-btn gact-tool-btn" id="gact-filter-date" aria-label="Filter by date">${icons.playlists}</button>
              <button type="button" class="icon-btn gact-tool-btn" id="gact-search-toggle" aria-label="Search activity">${icons.search}</button>
              <div class="gact-inline-search" ${activitySearchOpen ? '' : 'hidden'}>
                <input id="gact-search-input" type="text" placeholder="Search YouTube History" value="" />
              </div>
            </div>
            <div class="gact-delete-wrap">
              <button type="button" class="gact-delete-trigger" id="gact-delete-btn" aria-haspopup="menu" aria-expanded="${activityDeleteOpen}">
                <span>DELETE</span>
                ${icons.chevronDown}
              </button>
              <div class="gact-delete-menu" id="gact-delete-menu" role="menu" ${activityDeleteOpen ? '' : 'hidden'}>
                <button type="button" class="gact-delete-opt" data-del="hour">Last hour</button>
                <button type="button" class="gact-delete-opt" data-del="day">Last day</button>
                <button type="button" class="gact-delete-opt" data-del="all">All time</button>
              </div>
            </div>
          </div>

          <div class="gact-timeline" id="gact-timeline"></div>
        </main>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-gtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activityTab = btn.dataset.gtab;
      if (activityTab === 'controls') showToast('Controls section shown above');
      if (activityTab === 'interactions') showToast('No interaction logs recorded yet');
      renderMyActivityView();
    });
  });

  root.querySelector('#gact-help-top').addEventListener('click', () => showToast('Help is currently unavailable'));
  root.querySelector('#gact-help-btn').addEventListener('click', () => showToast('Feedback is currently unavailable'));
  root.querySelector('#gact-learn-more').addEventListener('click', () => showToast('Watch and search history is stored in your browser'));
  root.querySelector('#gact-verify-btn').addEventListener('click', () => showToast('Activity verification is turned off'));
  root.querySelector('#gact-filter-date').addEventListener('click', () => showToast('Showing recent days'));

  root.querySelector('#gact-saving-row').addEventListener('click', () => {
    const next = !storage.getHistoryPaused();
    storage.setHistoryPaused(next);
    historyPaused = next;
    showToast(next ? 'YouTube History paused' : 'Saving YouTube History enabled');
    renderMyActivityView();
  });

  root.querySelector('#gact-autodel-row').addEventListener('click', () => {
    const cycle = ['off', '3 months', '18 months', '36 months'];
    activityAutoDelete = cycle[(cycle.indexOf(activityAutoDelete) + 1) % cycle.length];
    showToast(`Auto-delete preference set to ${activityAutoDelete}`);
    renderMyActivityView();
  });

  const searchInp = root.querySelector('#gact-search-input');
  if (searchInp) {
    searchInp.value = activitySearch;
    searchInp.addEventListener('input', () => {
      activitySearch = searchInp.value;
      renderMyActivityView();
      const refocused = root.querySelector('#gact-search-input');
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(refocused.value.length, refocused.value.length);
      }
    });
  }
  root.querySelector('#gact-search-toggle').addEventListener('click', () => {
    activitySearchOpen = !activitySearchOpen;
    renderMyActivityView();
    if (activitySearchOpen) root.querySelector('#gact-search-input')?.focus();
  });

  const delBtn = root.querySelector('#gact-delete-btn');
  const delMenu = root.querySelector('#gact-delete-menu');
  delBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    activityDeleteOpen = !activityDeleteOpen;
    delMenu.hidden = !activityDeleteOpen;
    delBtn.setAttribute('aria-expanded', String(activityDeleteOpen));
  });
  delMenu.querySelectorAll('[data-del]').forEach((opt) => {
    opt.addEventListener('click', () => {
      const mode = opt.dataset.del;
      activityDeleteOpen = false;
      if (mode === 'all') {
        storage.clearHistory();
        showToast('All YouTube activity deleted');
      } else {
        const cutoff = mode === 'hour' ? Date.now() - 3600_000 : Date.now() - 86_400_000;
        storage.setWatchHistory(storage.getWatchHistory().filter((h) => (h.watchedAt || 0) < cutoff));
        showToast(`Deleted activity from the ${mode === 'hour' ? 'last hour' : 'last day'}`);
      }
      renderMyActivityView();
    });
  });

  const timeline = root.querySelector('#gact-timeline');
  if (groups.length === 0) {
    timeline.innerHTML = `<div class="ch-empty"><h2>No activity</h2><p>Your local YouTube History timeline is empty.</p><a class="yt-pill-btn primary" href="./index.html">Browse YouTube</a></div>`;
    return;
  }

  groups.forEach((grp) => {
    const dayBlock = document.createElement('section');
    dayBlock.className = 'gact-day-block';
    dayBlock.innerHTML = `
      <div class="gact-day-header">
        <span>${grp.label}</span>
        <button type="button" class="icon-btn gact-day-del" aria-label="Delete ${grp.label} activity">${icons.close}</button>
      </div>
      ${grp.label === 'Today' ? `<div class="gact-pending-note">${icons.moreHoriz}<span>Some activity may not appear yet</span></div>` : ''}
      <div class="gact-day-items"></div>
    `;

    dayBlock.querySelector('.gact-day-del').addEventListener('click', () => {
      const next = storage.getWatchHistory().filter((h) => getHistoryDayLabel(h.watchedAt || Date.now()) !== grp.label);
      storage.setWatchHistory(next);
      showToast(`Deleted activity for ${grp.label}`);
      renderMyActivityView();
    });

    const itemsEl = dayBlock.querySelector('.gact-day-items');
    grp.items.forEach((item) => {
      const row = document.createElement('article');
      row.className = 'gact-item';
      if (item.kind === 'search') {
        row.innerHTML = `
          <div class="gact-item-head">
            <span class="gact-item-app">${ytSmallLogo}<span>YouTube</span></span>
            <button type="button" class="icon-btn gact-item-del" aria-label="Delete activity item">${icons.close}</button>
          </div>
          <div class="gact-item-body">
            <div class="gact-item-text">
              <div class="gact-item-line">Searched for <a class="gact-item-link" href="./search.html?search_query=${encodeURIComponent(item.query)}">${item.query} ${extArrowIcon}</a></div>
              <div class="gact-item-time">${item.clock} • <span class="gact-details-link">Details</span></div>
            </div>
          </div>
        `;
        row.querySelector('.gact-item-del').addEventListener('click', () => {
          storage.removeSearchQuery(item.query);
          renderMyActivityView();
        });
      } else {
        row.innerHTML = `
          <div class="gact-item-head">
            <span class="gact-item-app">${ytSmallLogo}<span>YouTube</span></span>
            <button type="button" class="icon-btn gact-item-del" aria-label="Delete activity item">${icons.close}</button>
          </div>
          <div class="gact-item-body">
            <div class="gact-item-text">
              <div class="gact-item-line">Watched <a class="gact-item-link" href="${item.href}"></a></div>
              <a class="gact-item-channel" href="./channel.html?c=${encodeURIComponent(item.channelId || '')}"></a>
              <div class="gact-item-time">${item.clock} • <span class="gact-details-link">Details</span></div>
            </div>
            <a class="gact-item-thumb" href="${item.href}" aria-label="${item.title}">
              ${item.thumbnail ? `<img src="${item.thumbnail}" alt="" loading="lazy" />` : ''}
              <span class="gact-thumb-play">${icons.playSolid}</span>
              <span class="gact-thumb-progress" style="width:${Math.min(100, item.progressPct)}%"></span>
              <span class="gact-thumb-dur">${item.duration}</span>
            </a>
          </div>
        `;
        const titleLink = row.querySelector('.gact-item-link');
        titleLink.textContent = item.title;
        titleLink.insertAdjacentHTML('beforeend', ` ${extArrowIcon}`);
        const chLink = row.querySelector('.gact-item-channel');
        chLink.textContent = item.channelName || 'YouTube Creator';
        chLink.insertAdjacentHTML('beforeend', ` ${extArrowIcon}`);
        row.querySelector('.gact-item-del').addEventListener('click', () => {
          storage.setWatchHistory(storage.getWatchHistory().filter((h) => h.id !== item.id));
          renderMyActivityView();
        });
      }
      row.querySelector('.gact-details-link')?.addEventListener('click', () => {
        showToast(`Recorded locally at ${item.clock}`);
      });
      itemsEl.append(row);
    });

    timeline.append(dayBlock);
  });
}

function formatRelativePostTime(ts) {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hr ago`;
  return `${Math.floor(diffSec / 86400)} days ago`;
}

function openOwnChannelAboutDialog(acct, playlistCount) {
  document.getElementById('yt-own-about-dialog')?.remove();
  const dlg = document.createElement('dialog');
  dlg.id = 'yt-own-about-dialog';
  dlg.className = 'own-ch-dialog';
  dlg.innerHTML = `
    <div class="own-ch-dialog-head">
      <h2>About</h2>
      <button type="button" class="own-ch-dialog-close" aria-label="Close">${icons.close}</button>
    </div>
    <div class="own-ch-dialog-body">
      <p class="own-ch-dialog-desc">Playlists, community updates, and channel preferences for ${acct.name}.</p>
      <div class="own-ch-dialog-meta">
        <div><span class="own-ch-meta-label">Handle</span><span>${acct.handle}</span></div>
        <div><span class="own-ch-meta-label">Country</span><span>India</span></div>
        <div><span class="own-ch-meta-label">Playlists</span><span>${playlistCount}</span></div>
      </div>
    </div>
  `;
  document.body.append(dlg);
  dlg.querySelector('.own-ch-dialog-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}

function renderOwnChannelView(acct) {
  document.title = `${acct.name} — YouTube`;
  const wlIds = storage.getWatchLater();
  const likedIds = storage.getLikedVideos();
  const firstWlVideo = wlIds.map(getVideoById).find((v) => v && !v.soundTitle && !String(v.id).startsWith('short-')) || getVideoById(wlIds[0]);
  const firstLikedVideo = likedIds.map(getVideoById).find((v) => v && !v.soundTitle && !String(v.id).startsWith('short-')) || getVideoById(likedIds[0]);

  const ownMixes = videos.filter((v) => v.isMix).map((v, idx) => ({
    id: v.id,
    title: v.title,
    visibility: 'Public',
    count: '50+ videos',
    thumbnail: v.thumbnail || '',
    playHref: `./watch.html?v=${encodeURIComponent(v.id)}&list=${encodeURIComponent(v.id)}`,
    fullHref: `./channel.html?section=playlist&list=${encodeURIComponent(v.id)}`,
    dateOrder: idx + 1,
    lastOrder: 10 - idx,
  }));

  const ownCustomPlaylists = storage.getCustomPlaylists().map((pl, idx) => {
    const first = (pl.videoIds || []).map(getVideoById).find(Boolean);
    return {
      id: pl.id,
      title: pl.title,
      visibility: pl.visibility || 'Private',
      count: `${(pl.videoIds || []).length} ${(pl.videoIds || []).length === 1 ? 'video' : 'videos'}`,
      thumbnail: first?.thumbnail || '',
      playHref: first
        ? `./watch.html?v=${encodeURIComponent(first.id)}&list=${encodeURIComponent(pl.id)}`
        : `./channel.html?section=playlist&list=${encodeURIComponent(pl.id)}`,
      fullHref: `./channel.html?section=playlist&list=${encodeURIComponent(pl.id)}`,
      dateOrder: idx,
      lastOrder: 40 + idx,
    };
  });

  const allOwnPlaylists = [
    ...ownCustomPlaylists,
    ...ownMixes,
    {
      id: 'watch-later',
      title: 'Watch Later',
      visibility: 'Private',
      count: `${wlIds.length} ${wlIds.length === 1 ? 'video' : 'videos'}`,
      thumbnail: firstWlVideo?.thumbnail || '',
      playHref: firstWlVideo
        ? `./watch.html?v=${encodeURIComponent(firstWlVideo.id)}&list=watch-later`
        : './channel.html?section=watch-later',
      fullHref: './channel.html?section=watch-later',
      dateOrder: 10,
      lastOrder: 20,
    },
    {
      id: 'liked-videos',
      title: 'Liked videos',
      visibility: 'Private',
      count: `${likedIds.length} ${likedIds.length === 1 ? 'video' : 'videos'}`,
      thumbnail: firstLikedVideo?.thumbnail || '',
      playHref: firstLikedVideo
        ? `./watch.html?v=${encodeURIComponent(firstLikedVideo.id)}&list=liked-videos`
        : './channel.html?section=liked-videos',
      fullHref: './channel.html?section=liked-videos',
      dateOrder: 20,
      lastOrder: 30,
    },
  ];

  const q = ownSearchQuery.trim().toLowerCase();
  const sortedPlaylists = [...allOwnPlaylists]
    .filter((pl) => !q || pl.title.toLowerCase().includes(q))
    .sort((a, b) => (ownPlaylistsSort === 'last' ? b.lastOrder - a.lastOrder : a.dateOrder - b.dateOrder));

  const communityOn = storage.getCommunityEnabled();
  const allPosts = storage.getChannelPosts();
  const activeBucket = ownPostsSubtab === 'scheduled' || ownPostsSubtab === 'archived' ? ownPostsSubtab : 'published';
  const visiblePosts = allPosts[activeBucket].filter((p) => !q || (p.text || '').toLowerCase().includes(q));
  const showCancelBtn =
    ownPostsSubtab !== 'published' || ownComposerFocused || ownComposerDraft.trim().length > 0 || Boolean(ownComposerAttachment);
  const composerPlaceholder =
    ownPostsSubtab === 'published' && !ownComposerFocused
      ? 'Give a shoutout! Type @ to mention a channel'
      : 'Post an update to your fans';
  const canPost = ownComposerDraft.trim().length > 0;

  const emptyConfig = {
    published: {
      icon: icons.postEditSquare,
      shape: 'is-square',
      title: 'Publish post',
      desc: 'Posts appear here after you publish and will be visible publicly',
    },
    scheduled: {
      icon: icons.watchLater,
      shape: 'is-circle',
      title: 'Schedule post',
      desc: 'Draft a post now and publish later',
    },
    archived: {
      icon: icons.hourglass,
      shape: 'is-circle',
      title: 'Expired post in archive',
      desc: "Posts chosen to expire after 24 hr will appear in archive. Only you can see what's in your archive.",
    },
  }[activeBucket];

  root.innerHTML = `
    <div class="own-ch-page">
      <header class="own-ch-header">
        <img class="own-ch-avatar" src="${acct.avatar}" alt="${acct.name}" />
        <div class="own-ch-meta">
          <h1 class="own-ch-name"></h1>
          <div class="own-ch-handle">${acct.handle}</div>
          <div class="own-ch-bio">
            <span>More about this channel</span>
            <button type="button" class="own-ch-more-btn" id="own-ch-more-btn">...more</button>
          </div>
          <div class="own-ch-actions">
            <button type="button" class="own-ch-pill" id="own-ch-customise-btn">Customise channel</button>
            <a class="own-ch-pill" href="./channel.html?section=your-videos">Manage videos</a>
          </div>
        </div>
      </header>

      <div class="own-ch-tabs-bar">
        <div class="own-ch-tabs" role="tablist" aria-label="Channel sections">
          <button type="button" class="own-ch-tab${ownChannelTab === 'Playlists' ? ' is-active' : ''}" role="tab" aria-selected="${ownChannelTab === 'Playlists'}" data-own-tab="Playlists">Playlists</button>
          <button type="button" class="own-ch-tab${ownChannelTab === 'Posts' ? ' is-active' : ''}" role="tab" aria-selected="${ownChannelTab === 'Posts'}" data-own-tab="Posts">Posts</button>
          <div class="own-ch-search-wrap">
            <button type="button" class="own-ch-search-btn" id="own-ch-search-btn" aria-label="Search channel">${icons.search}</button>
            <input type="search" class="own-ch-search-input" id="own-ch-search-input" placeholder="Search" aria-label="Search channel" ${ownSearchOpen ? '' : 'hidden'} />
          </div>
        </div>
      </div>

      <section class="own-ch-panel" id="own-ch-panel"></section>
    </div>
  `;

  root.querySelector('.own-ch-name').textContent = acct.name;

  root.querySelector('#own-ch-more-btn').addEventListener('click', () => {
    openOwnChannelAboutDialog(acct, allOwnPlaylists.length);
  });

  root.querySelector('#own-ch-customise-btn').addEventListener('click', () => {
    showToast('Channel branding and layout settings opened');
    openOwnChannelAboutDialog(acct, allOwnPlaylists.length);
  });

  root.querySelectorAll('[data-own-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ownChannelTab = btn.dataset.ownTab;
      ownPlaylistsSortOpen = false;
      ownPostSplitMenuOpen = false;
      renderOwnChannelView(acct);
    });
  });

  const searchBtn = root.querySelector('#own-ch-search-btn');
  const searchInput = root.querySelector('#own-ch-search-input');
  searchInput.value = ownSearchQuery;
  searchBtn.addEventListener('click', () => {
    ownSearchOpen = !ownSearchOpen;
    searchInput.hidden = !ownSearchOpen;
    if (ownSearchOpen) {
      searchInput.focus();
    } else if (ownSearchQuery) {
      ownSearchQuery = '';
      renderOwnChannelView(acct);
    }
  });
  searchInput.addEventListener('input', (e) => {
    ownSearchQuery = e.target.value;
    const caret = e.target.selectionStart;
    renderOwnChannelView(acct);
    const nextInput = root.querySelector('#own-ch-search-input');
    if (nextInput) {
      nextInput.focus();
      try {
        nextInput.setSelectionRange(caret, caret);
      } catch {
        // Ignore selection errors on search inputs.
      }
    }
  });

  const panel = root.querySelector('#own-ch-panel');

  if (ownChannelTab === 'Playlists') {
    panel.innerHTML = `
      <div class="own-pl-toolbar">
        <div class="own-pl-sort-wrap">
          <button type="button" class="own-pl-sort-btn" id="own-pl-sort-btn" aria-haspopup="listbox" aria-expanded="${ownPlaylistsSortOpen}">
            ${icons.sort}
            <span>Sort by</span>
          </button>
          <div class="pl-sort-menu own-pl-sort-menu" id="own-pl-sort-menu" role="listbox" ${ownPlaylistsSortOpen ? '' : 'hidden'}>
            <button type="button" class="pl-sort-option${ownPlaylistsSort === 'date' ? ' is-active' : ''}" role="option" aria-selected="${ownPlaylistsSort === 'date'}" data-own-pl-sort="date">Date added (newest)</button>
            <button type="button" class="pl-sort-option${ownPlaylistsSort === 'last' ? ' is-active' : ''}" role="option" aria-selected="${ownPlaylistsSort === 'last'}" data-own-pl-sort="last">Last video added</button>
          </div>
        </div>
      </div>
      <div class="own-pl-grid" id="own-pl-grid"></div>
    `;

    const sortBtn = panel.querySelector('#own-pl-sort-btn');
    const sortMenu = panel.querySelector('#own-pl-sort-menu');
    sortBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ownPlaylistsSortOpen = !ownPlaylistsSortOpen;
      sortMenu.hidden = !ownPlaylistsSortOpen;
      sortBtn.setAttribute('aria-expanded', String(ownPlaylistsSortOpen));
    });
    sortMenu.querySelectorAll('[data-own-pl-sort]').forEach((opt) => {
      opt.addEventListener('click', () => {
        ownPlaylistsSort = opt.dataset.ownPlSort;
        ownPlaylistsSortOpen = false;
        renderOwnChannelView(acct);
      });
    });

    const grid = panel.querySelector('#own-pl-grid');
    if (sortedPlaylists.length === 0) {
      grid.innerHTML = `<div class="own-empty-state"><p class="own-empty-desc">No playlists matched "${q}".</p></div>`;
    } else {
      sortedPlaylists.forEach((pl) => {
        const card = document.createElement('article');
        card.className = 'pl-grid-card own-pl-card';
        card.innerHTML = `
          <a class="pl-grid-thumb-wrap" href="${pl.playHref}" aria-label="${pl.title}">
            <span class="pl-grid-stack-1" aria-hidden="true"></span>
            <span class="pl-grid-stack-2" aria-hidden="true"></span>
            <div class="pl-grid-cover">
              ${pl.thumbnail ? `<img src="${pl.thumbnail}" alt="" loading="lazy" />` : ''}
              <span class="pl-grid-hover-overlay">${icons.playSolid}<span>Play all</span></span>
              <span class="pl-grid-count">${icons.playlists}<span>${pl.count}</span></span>
            </div>
          </a>
          <div class="pl-grid-title-row">
            <h3 class="pl-grid-title"><a href="${pl.playHref}"></a></h3>
            <button type="button" class="pl-grid-menu-btn" aria-label="Playlist actions">${icons.moreDots}</button>
          </div>
          <div class="pl-grid-meta">Playlist</div>
          <div class="pl-grid-meta">${pl.visibility}</div>
          <a class="pl-grid-link" href="${pl.fullHref}">View full playlist</a>
        `;
        card.querySelector('.pl-grid-title a').textContent = pl.title;
        card.querySelector('.pl-grid-menu-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          openPlaylistCardMenu(e.currentTarget, pl);
        });
        grid.append(card);
      });
    }
    return;
  }

  // Posts tab
  const toolbarItems = [
    { id: 'Image', icon: icons.postImage },
    { id: 'Image poll', icon: icons.postImagePoll },
    { id: 'Text poll', icon: icons.postTextPoll },
    { id: 'Quiz', icon: icons.postQuiz },
    { id: 'Video', icon: icons.postVideo },
  ];

  panel.innerHTML = `
    <div class="own-community-banner">
      <div class="own-community-left">
        <span class="own-community-icon">${icons.communityPeople}</span>
        <div class="own-community-copy">
          <div class="own-community-title">Connect with your community</div>
          <div class="own-community-sub">Introducing a new space where viewers can start discussions with you and your audience.</div>
        </div>
      </div>
      <button type="button" class="own-community-btn${communityOn ? ' is-enabled' : ''}" id="own-community-btn">
        ${communityOn ? 'Community turned on' : 'Turn on my Community'}
      </button>
    </div>

    <div class="own-posts-column">
      <div class="own-composer">
        <div class="own-composer-head">
          <div class="own-composer-author">
            <img src="${acct.avatar}" alt="${acct.name}" />
            <span class="own-composer-name"></span>
          </div>
          <div class="own-composer-visibility">
            <span>Visibility:</span>
            <span class="own-composer-vis-val">Public</span>
          </div>
        </div>
        <textarea id="own-composer-text" class="own-composer-input" rows="1" aria-label="Create a post"></textarea>
        ${ownComposerAttachment ? `<div class="own-composer-chip"><span>${ownComposerAttachment} attached</span><button type="button" id="own-composer-chip-rm" aria-label="Remove attachment">${icons.close}</button></div>` : ''}
        <div class="own-composer-tools">
          ${toolbarItems
            .map(
              (item) => `<button type="button" class="own-composer-tool${ownComposerAttachment === item.id ? ' is-active' : ''}" data-post-tool="${item.id}">${item.icon}<span>${item.id}</span></button>`,
            )
            .join('')}
        </div>
        <div class="own-composer-actions">
          ${showCancelBtn ? '<button type="button" class="own-composer-cancel" id="own-composer-cancel">Cancel</button>' : ''}
          <div class="own-post-split-wrap">
            <div class="own-post-split${canPost ? ' is-ready' : ''}">
              <button type="button" class="own-post-submit" id="own-post-submit" ${canPost ? '' : 'disabled'}>Post</button>
              <span class="own-post-divider" aria-hidden="true"></span>
              <button type="button" class="own-post-caret" id="own-post-caret" aria-label="More post options" aria-haspopup="menu" aria-expanded="${ownPostSplitMenuOpen}">
                ${icons.chevronDown}
              </button>
            </div>
            <div class="own-post-split-menu" id="own-post-split-menu" role="menu" ${ownPostSplitMenuOpen ? '' : 'hidden'}>
              <button type="button" role="menuitem" data-post-bucket="scheduled">Schedule post</button>
              <button type="button" role="menuitem" data-post-bucket="archived">Expire after 24 hr</button>
            </div>
          </div>
        </div>
      </div>

      <div class="own-post-subtabs" role="tablist" aria-label="Post status">
        <button type="button" class="own-post-subtab${activeBucket === 'published' ? ' is-active' : ''}" role="tab" aria-selected="${activeBucket === 'published'}" data-post-subtab="published">PUBLISHED</button>
        <button type="button" class="own-post-subtab${activeBucket === 'scheduled' ? ' is-active' : ''}" role="tab" aria-selected="${activeBucket === 'scheduled'}" data-post-subtab="scheduled">SCHEDULED</button>
        <button type="button" class="own-post-subtab${activeBucket === 'archived' ? ' is-active' : ''}" role="tab" aria-selected="${activeBucket === 'archived'}" data-post-subtab="archived">ARCHIVED</button>
      </div>

      <div class="own-posts-feed" id="own-posts-feed"></div>
    </div>
  `;

  panel.querySelector('.own-composer-name').textContent = acct.name;
  const textarea = panel.querySelector('#own-composer-text');
  textarea.placeholder = composerPlaceholder;
  textarea.value = ownComposerDraft;

  const autoResize = () => {
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.max(40, textarea.scrollHeight)}px`;
  };
  autoResize();

  const submitBtn = panel.querySelector('#own-post-submit');
  const splitWrap = panel.querySelector('.own-post-split');
  textarea.addEventListener('focus', () => {
    if (!ownComposerFocused) {
      ownComposerFocused = true;
      textarea.placeholder = 'Post an update to your fans';
      if (!panel.querySelector('#own-composer-cancel')) {
        const actions = panel.querySelector('.own-composer-actions');
        const cancelEl = document.createElement('button');
        cancelEl.type = 'button';
        cancelEl.className = 'own-composer-cancel';
        cancelEl.id = 'own-composer-cancel';
        cancelEl.textContent = 'Cancel';
        cancelEl.addEventListener('click', () => {
          ownComposerFocused = false;
          ownComposerDraft = '';
          ownComposerAttachment = '';
          ownPostSplitMenuOpen = false;
          renderOwnChannelView(acct);
        });
        actions.prepend(cancelEl);
      }
    }
  });
  textarea.addEventListener('input', () => {
    ownComposerDraft = textarea.value;
    autoResize();
    const ready = ownComposerDraft.trim().length > 0;
    submitBtn.disabled = !ready;
    splitWrap.classList.toggle('is-ready', ready);
  });

  panel.querySelector('#own-composer-chip-rm')?.addEventListener('click', () => {
    ownComposerAttachment = '';
    renderOwnChannelView(acct);
  });

  panel.querySelector('#own-composer-cancel')?.addEventListener('click', () => {
    ownComposerFocused = false;
    ownComposerDraft = '';
    ownComposerAttachment = '';
    ownPostSplitMenuOpen = false;
    renderOwnChannelView(acct);
  });

  panel.querySelectorAll('[data-post-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tool = btn.dataset.postTool;
      ownComposerAttachment = ownComposerAttachment === tool ? '' : tool;
      ownComposerFocused = true;
      renderOwnChannelView(acct);
    });
  });

  const commitPost = (targetBucket) => {
    const text = ownComposerDraft.trim();
    if (!text) {
      showToast('Enter text before posting');
      textarea.focus();
      return;
    }
    storage.addChannelPost(targetBucket, {
      id: `post-${Date.now()}`,
      text,
      attachment: ownComposerAttachment || '',
      createdAt: Date.now(),
      visibility: 'Public',
    });
    ownComposerDraft = '';
    ownComposerAttachment = '';
    ownComposerFocused = false;
    ownPostSplitMenuOpen = false;
    ownPostsSubtab = targetBucket;
    const msg =
      targetBucket === 'scheduled'
        ? 'Post scheduled'
        : targetBucket === 'archived'
          ? 'Post saved to archive'
          : 'Post published';
    showToast(msg);
    renderOwnChannelView(acct);
  };

  submitBtn.addEventListener('click', () => {
    commitPost(activeBucket === 'scheduled' ? 'scheduled' : 'published');
  });

  const caretBtn = panel.querySelector('#own-post-caret');
  const splitMenu = panel.querySelector('#own-post-split-menu');
  caretBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    ownPostSplitMenuOpen = !ownPostSplitMenuOpen;
    splitMenu.hidden = !ownPostSplitMenuOpen;
    caretBtn.setAttribute('aria-expanded', String(ownPostSplitMenuOpen));
  });
  splitMenu.querySelectorAll('[data-post-bucket]').forEach((opt) => {
    opt.addEventListener('click', () => commitPost(opt.dataset.postBucket));
  });

  panel.querySelector('#own-community-btn').addEventListener('click', () => {
    const next = !storage.getCommunityEnabled();
    storage.setCommunityEnabled(next);
    showToast(next ? 'Community discussions enabled' : 'Community discussions turned off');
    renderOwnChannelView(acct);
  });

  panel.querySelectorAll('[data-post-subtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ownPostsSubtab = btn.dataset.postSubtab;
      ownPostSplitMenuOpen = false;
      renderOwnChannelView(acct);
    });
  });

  const feed = panel.querySelector('#own-posts-feed');
  if (visiblePosts.length === 0) {
    feed.innerHTML = `
      <div class="own-empty-state">
        <span class="own-empty-icon ${emptyConfig.shape}">${emptyConfig.icon}</span>
        <h2 class="own-empty-title">${emptyConfig.title}</h2>
        <p class="own-empty-desc">${emptyConfig.desc}</p>
      </div>
    `;
  } else {
    visiblePosts.forEach((post) => {
      const card = document.createElement('article');
      card.className = 'own-post-card';
      card.innerHTML = `
        <img class="own-post-card-avatar" src="${acct.avatar}" alt="${acct.name}" />
        <div class="own-post-card-body">
          <div class="own-post-card-head">
            <span class="own-post-card-author"></span>
            <span class="own-post-card-time">${formatRelativePostTime(post.createdAt)}</span>
            <button type="button" class="own-post-card-del" aria-label="Delete post">${icons.trash}</button>
          </div>
          <p class="own-post-card-text"></p>
          ${post.attachment ? `<span class="own-post-card-tag">${post.attachment}</span>` : ''}
        </div>
      `;
      card.querySelector('.own-post-card-author').textContent = acct.name;
      card.querySelector('.own-post-card-text').textContent = post.text;
      card.querySelector('.own-post-card-del').addEventListener('click', () => {
        storage.deleteChannelPost(activeBucket, post.id);
        showToast('Post deleted');
        renderOwnChannelView(acct);
      });
      feed.append(card);
    });
  }
}

function render() {
  document.body.classList.toggle('activity-page', section === 'activity');
  const activeAcct = getAccountById(storage.getActiveAccountId());
  if (section === 'your-channel') {
    renderOwnChannelView(activeAcct);
  } else if (section === 'subscriptions') {
    renderSubscriptionsView();
  } else if (section === 'history') {
    renderHistoryView();
  } else if (section === 'activity') {
    renderMyActivityView();
  } else if (section === 'watch-later') {
    renderPlaylistDetailView('Watch Later', storage.getWatchLater(), true);
  } else if (section === 'liked-videos') {
    renderPlaylistDetailView('Liked videos', storage.getLikedVideos(), false);
  } else if (section === 'playlists') {
    renderPlaylistsView();
  } else if (section === 'playlist') {
    const listId = params.get('list') || '';
    const customPl = storage.getCustomPlaylists().find((pl) => pl.id === listId);
    if (customPl) {
      renderPlaylistDetailView(customPl.title, customPl.videoIds || [], false);
    } else {
      const mix = getVideoById(listId);
      const playlistVideos = videos.filter((v) => !v.isMix).slice(0, 8).map((v) => v.id);
      renderPlaylistDetailView(mix?.title || 'Playlist', mix ? [mix.id, ...playlistVideos] : playlistVideos, false);
    }
  } else if (section === 'downloads') {
    document.title = 'Downloads — YouTube';
    root.innerHTML = `<div class="lib-header"><div><h1 class="lib-title">Downloads</h1><p class="lib-subtitle">Videos available offline</p></div></div><div class="ch-empty"><h2>No downloads yet</h2><p>Videos you download will appear here.</p><a class="yt-pill-btn primary" href="./index.html">Browse Home</a></div>`;
  } else if (section === 'your-videos') {
    document.title = 'Your videos — YouTube';
    const drafts = storage.getUploadedDrafts();
    root.innerHTML = `
      <div class="lib-header" style="display:flex;align-items:center;justify-content:space-between;gap:16px;">
        <div>
          <h1 class="lib-title">Your videos</h1>
          <p class="lib-subtitle">Manage uploads and drafts</p>
        </div>
        <button type="button" class="yt-pill-btn primary" id="yv-upload-btn">${icons.upload}<span>Upload video</span></button>
      </div>
      <div id="yv-body"></div>
    `;
    root.querySelector('#yv-upload-btn').addEventListener('click', () => {
      openUploadModal({ onUploaded: () => render() });
    });
    const body = root.querySelector('#yv-body');
    if (drafts.length === 0) {
      body.innerHTML = `<div class="ch-empty"><h2>No uploads yet</h2><p>Videos you upload will appear here.</p></div>`;
    } else {
      const listEl = document.createElement('div');
      listEl.className = 'yv-drafts-list';
      drafts.forEach((d) => {
        const card = document.createElement('div');
        card.className = 'yv-draft-row';
        card.innerHTML = `
          <div class="yv-draft-thumb"><span>${d.fileName ? 'MP4' : 'DRAFT'}</span></div>
          <div class="yv-draft-info">
            <h3 class="yv-draft-title"></h3>
            <p class="yv-draft-meta">${d.visibility || 'Private'}${d.sizeLabel ? ` • ${d.sizeLabel}` : ''} • Saved ${formatRelativePostTime(d.createdAt || Date.now())}</p>
            ${d.description ? `<p class="yv-draft-desc"></p>` : ''}
          </div>
          <button type="button" class="icon-btn yv-draft-del" aria-label="Delete video">${icons.trash}</button>
        `;
        card.querySelector('.yv-draft-title').textContent = d.title;
        if (d.description) card.querySelector('.yv-draft-desc').textContent = d.description;
        card.querySelector('.yv-draft-del').addEventListener('click', () => {
          storage.deleteUploadedDraft(d.id);
          showToast('Video removed');
          render();
        });
        listEl.append(card);
      });
      body.append(listEl);
    }
  } else if (section === 'you') {
    document.title = 'You — YouTube';
    root.innerHTML = `<div class="lib-header"><div><h1 class="lib-title">${activeAcct.name}</h1><p class="lib-subtitle">${activeAcct.handle} • Library overview</p></div></div>`;
    root.append(renderGrid(videos.slice(0, 6)));
  } else if (channelId) {
    if (channelId === activeAcct.channelId || channelId === activeAcct.id) {
      renderOwnChannelView(activeAcct);
    } else {
      renderChannelView(getChannelById(channelId) || activeAcct);
    }
  } else {
    renderOwnChannelView(activeAcct);
  }
}

  document.addEventListener('click', () => {
    if (plSortOpen) {
      plSortOpen = false;
      const m = root.querySelector('#pl-sort-menu');
      const b = root.querySelector('#pl-sort-btn');
      if (m) m.hidden = true;
      if (b) b.setAttribute('aria-expanded', 'false');
    }
    if (playlistsSortOpen) {
      playlistsSortOpen = false;
      const pm = root.querySelector('#playlists-sort-menu');
      const pb = root.querySelector('#playlists-sort-btn');
      if (pm) pm.hidden = true;
      if (pb) pb.setAttribute('aria-expanded', 'false');
    }
    if (activityDeleteOpen) {
      activityDeleteOpen = false;
      const dm = root.querySelector('#gact-delete-menu');
      const db = root.querySelector('#gact-delete-btn');
      if (dm) dm.hidden = true;
      if (db) db.setAttribute('aria-expanded', 'false');
    }
    if (ownPlaylistsSortOpen) {
      ownPlaylistsSortOpen = false;
      const om = root.querySelector('#own-pl-sort-menu');
      const ob = root.querySelector('#own-pl-sort-btn');
      if (om) om.hidden = true;
      if (ob) ob.setAttribute('aria-expanded', 'false');
    }
    if (ownPostSplitMenuOpen) {
      ownPostSplitMenuOpen = false;
      const sm = root.querySelector('#own-post-split-menu');
      const sb = root.querySelector('#own-post-caret');
      if (sm) sm.hidden = true;
      if (sb) sb.setAttribute('aria-expanded', 'false');
    }
  }, { signal: plAc.signal });

  render();

  return {
    update({ params: nextParams }) {
      section = nextParams.get('section');
      channelId = nextParams.get('c');
      activeChannelTab = 'Home';
      ownChannelTab = 'Playlists';
      ownPlaylistsSortOpen = false;
      ownPostSplitMenuOpen = false;
      ownSearchOpen = false;
      ownSearchQuery = '';
      plSortOpen = false;
      activityDeleteOpen = false;
      render();
      return true;
    },
    unmount() {
      plAc.abort();
      document.getElementById('yt-history-confirm-dialog')?.remove();
      document.getElementById('yt-own-about-dialog')?.remove();
      document.body.classList.remove('channel-page', 'activity-page');
    },
  };
}
