/**
 * Homepage view module:
 * - Sticky category chips bar with horizontal scroll controls & gradient fades
 * - Primary 3-column video grid + Shorts vertical shelf + Secondary video rows
 * - Shared three-dot context menu popover with Watch later, Queue, Share, and Not interested (Undo)
 * - In-place category switching without remounting shell or chips bar
 */

import '../css/home.css';
import { icons } from './icons.js';
import {
  categories,
  shorts,
  getVideosByCategory,
} from '../data/videos.js';
import { createVideoCard } from '../components/videoCard.js';
import { createShortCard } from '../components/shortCard.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';
import { appState } from './state.js';

export function mount(outlet, { params, navigate }) {
  const ac = new AbortController();
  const { signal } = ac;

  outlet.innerHTML = `
    <main id="main-content" class="main-content" tabindex="-1">
      <nav id="chips-bar" class="chips-bar" aria-label="Video categories"></nav>
      <div id="home-feed" class="home-feed"></div>
    </main>
  `;

  const chipsBar = outlet.querySelector('#chips-bar');
  const feedEl = outlet.querySelector('#home-feed');
  const menuPopover = document.getElementById('video-menu-popover');
  const menuList = document.getElementById('video-menu-list');

  const resolveCategoryFromParams = (p) => {
    const paramCat = p?.get('cat');
    const resolved = paramCat && categories.includes(paramCat) ? paramCat : 'All';
    storage.setActiveCategory(resolved);
    return resolved;
  };

  let activeCategory = resolveCategoryFromParams(params);
  let activeMenuCard = null;
  let activeMenuTrigger = null;

  document.title = activeCategory === 'All' ? 'YouTube' : `${activeCategory} — YouTube`;

  // -------------------------------------------------------------------------
  // Category Chips Bar
  // -------------------------------------------------------------------------
  chipsBar.innerHTML = `
    <div class="chips-scroller-wrap">
      <div class="chips-arrow-wrap left" id="chips-prev-wrap" hidden>
        <button id="chips-prev-btn" class="chips-arrow-btn" type="button" aria-label="Scroll categories left">
          ${icons.chevronLeft}
        </button>
      </div>
      <div id="chips-scroller" class="chips-scroller" role="tablist" aria-label="Category filters"></div>
      <div class="chips-arrow-wrap right" id="chips-next-wrap" hidden>
        <button id="chips-next-btn" class="chips-arrow-btn" type="button" aria-label="Scroll categories right">
          ${icons.chevronRight}
        </button>
      </div>
    </div>
  `;

  const scroller = chipsBar.querySelector('#chips-scroller');
  const prevWrap = chipsBar.querySelector('#chips-prev-wrap');
  const nextWrap = chipsBar.querySelector('#chips-next-wrap');
  const prevBtn = chipsBar.querySelector('#chips-prev-btn');
  const nextBtn = chipsBar.querySelector('#chips-next-btn');

  const updateChipArrows = () => {
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    prevWrap.hidden = scroller.scrollLeft <= 2;
    nextWrap.hidden = maxScroll <= 2 || scroller.scrollLeft >= maxScroll - 2;
  };

  const syncChipsActiveState = () => {
    scroller.querySelectorAll('.chip-btn[data-category]').forEach((btn) => {
      const isSelected = btn.dataset.category === activeCategory;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-selected', String(isSelected));
    });
  };

  const renderChips = () => {
    scroller.innerHTML = '';

    const customBtn = document.createElement('button');
    customBtn.type = 'button';
    customBtn.className = 'chip-btn custom-feed-btn';
    customBtn.innerHTML = `${icons.plusThin}<span>Custom feed</span>`;
    customBtn.addEventListener('click', () => {
      showToast('Custom feed builder will be available in a future update');
    });
    scroller.append(customBtn);

    categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.dataset.category = cat;
      const isSelected = cat === activeCategory;
      if (isSelected) btn.classList.add('is-active');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(isSelected));
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        if (activeCategory === cat) return;
        activeCategory = cat;
        storage.setActiveCategory(cat);
        document.title = cat === 'All' ? 'YouTube' : `${cat} — YouTube`;
        syncChipsActiveState();
        renderFeed();
        const target =
          cat === 'All'
            ? './index.html'
            : `./index.html?cat=${encodeURIComponent(cat)}`;
        navigate(target, { preserveScroll: true });
      });
      scroller.append(btn);
    });

    requestAnimationFrame(updateChipArrows);
  };

  prevBtn.addEventListener('click', () => {
    scroller.scrollBy({ left: -240, behavior: 'smooth' });
  });

  nextBtn.addEventListener('click', () => {
    scroller.scrollBy({ left: 240, behavior: 'smooth' });
  });

  scroller.addEventListener('scroll', updateChipArrows, { passive: true });
  scroller.addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        scroller.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    },
    { passive: false },
  );
  window.addEventListener('resize', updateChipArrows, { signal });

  // -------------------------------------------------------------------------
  // Shared Three-Dot Video Context Menu Popover
  // -------------------------------------------------------------------------
  const closeMenu = () => {
    if (!menuPopover) return;
    if (typeof menuPopover.hidePopover === 'function' && menuPopover.matches(':popover-open')) {
      menuPopover.hidePopover();
    } else {
      menuPopover.classList.remove(':popover-open');
    }
    if (activeMenuCard) activeMenuCard.classList.remove('is-menu-open');
    if (activeMenuTrigger) activeMenuTrigger.setAttribute('aria-expanded', 'false');
    activeMenuCard = null;
    activeMenuTrigger = null;
  };

  const openVideoMenu = (item, trigger, cardEl) => {
    if (!menuPopover || !menuList) return;
    if (activeMenuTrigger === trigger) {
      closeMenu();
      return;
    }
    closeMenu();

    const watchLaterSet = new Set(storage.getWatchLater());
    const savedSet = new Set(storage.getSavedVideos());
    const inWL = watchLaterSet.has(item.id);
    const isSaved = savedSet.has(item.id);

    menuList.innerHTML = '';

    const addAction = (iconHtml, label, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'yt-menu-item';
      btn.innerHTML = `<span class="yt-menu-item-icon">${iconHtml}</span><span></span>`;
      btn.querySelector('span:last-child').textContent = label;
      btn.addEventListener('click', () => {
        closeMenu();
        onClick();
      });
      menuList.append(btn);
    };

    if (!item.isShort) {
      addAction(icons.queue, 'Add to queue', () => handleQueue(item));
      addAction(
        inWL ? icons.check : icons.watchLater,
        inWL ? 'Remove from Watch Later' : 'Save to Watch Later',
        () => handleToggleWatchLater(item),
      );
      addAction(
        isSaved ? icons.check : icons.bookmark,
        isSaved ? 'Saved to playlist' : 'Save to playlist',
        () => {
          const added = storage.toggleSavedVideo(item.id);
          showToast(added ? 'Saved to your playlists' : 'Removed from playlists');
        },
      );
      addAction(icons.download, 'Download', () => {
        showToast('Downloads are currently unavailable');
      });
    }

    addAction(icons.share, 'Share', async () => {
      const url = new URL(`./watch.html?v=${encodeURIComponent(item.id)}`, window.location.href).href;
      try {
        await navigator.clipboard.writeText(url);
        showToast('Link copied to clipboard');
      } catch {
        showToast(`Video link ready: ?v=${item.id}`);
      }
    });

    if (!item.isShort) {
      const hr = document.createElement('hr');
      hr.setAttribute('aria-hidden', 'true');
      menuList.append(hr);

      addAction(icons.notInterested, 'Not interested', () => {
        storage.hideVideo(item.id);
        renderFeed();
        showToast('Video removed from feed', {
          label: 'Undo',
          onClick: () => {
            storage.unhideVideo(item.id);
            renderFeed();
          },
        });
      });

      addAction(icons.dontRecommend, "Don't recommend channel", () => {
        storage.hideVideo(item.id);
        renderFeed();
        showToast(`Won't recommend ${item.channelName}`, {
          label: 'Undo',
          onClick: () => {
            storage.unhideVideo(item.id);
            renderFeed();
          },
        });
      });

      addAction(icons.flag, 'Report', () => {
        showToast('Report submitted');
      });
    }

    activeMenuCard = cardEl;
    activeMenuTrigger = trigger;
    cardEl?.classList.add('is-menu-open');
    trigger.setAttribute('aria-expanded', 'true');

    if (typeof menuPopover.showPopover === 'function') {
      menuPopover.showPopover();
    } else {
      menuPopover.classList.add(':popover-open');
    }

    const rect = trigger.getBoundingClientRect();
    const popRect = menuPopover.getBoundingClientRect();
    const margin = 8;
    let top = rect.bottom + 6;
    let left = rect.right - popRect.width;

    if (left < margin) left = margin;
    if (left + popRect.width > window.innerWidth - margin) {
      left = window.innerWidth - popRect.width - margin;
    }
    if (top + popRect.height > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - popRect.height - 6);
    }

    menuPopover.style.top = `${Math.round(top)}px`;
    menuPopover.style.left = `${Math.round(left)}px`;
  };

  menuPopover?.addEventListener(
    'toggle',
    (e) => {
      if (e.newState === 'closed') {
        if (activeMenuCard) activeMenuCard.classList.remove('is-menu-open');
        if (activeMenuTrigger) activeMenuTrigger.setAttribute('aria-expanded', 'false');
        activeMenuCard = null;
        activeMenuTrigger = null;
      }
    },
    { signal },
  );

  window.addEventListener('resize', closeMenu, { signal });

  // -------------------------------------------------------------------------
  // Card Action Handlers
  // -------------------------------------------------------------------------
  const handleToggleWatchLater = (video) => {
    const added = storage.toggleWatchLater(video.id);
    showToast(added ? 'Saved to Watch later' : 'Removed from Watch later');
    renderFeed();
  };

  const handleQueue = (video) => {
    storage.addToQueue(video.id);
    showToast(`Added "${video.title.slice(0, 32)}" to queue`);
  };

  // -------------------------------------------------------------------------
  // Shorts Shelf Builder
  // -------------------------------------------------------------------------
  const buildShortsSection = () => {
    const section = document.createElement('section');
    section.className = 'shorts-section';
    section.setAttribute('aria-label', 'Shorts');

    const header = document.createElement('div');
    header.className = 'shorts-header';
    header.innerHTML = `
      <div class="shorts-heading-group">
        ${icons.shortsColor}
        <h2 class="shorts-heading">Shorts</h2>
      </div>
      <button type="button" class="icon-btn" aria-label="Shorts options">
        ${icons.moreDots}
      </button>
    `;
    header.querySelector('button').addEventListener('click', () => {
      showToast('Use Show more / Show less below to browse Shorts');
    });

    const shelfWrap = document.createElement('div');
    shelfWrap.className = 'shorts-shelf-wrap';

    const row = document.createElement('div');
    row.className = `shorts-row${appState.homeShortsExpanded ? ' is-scrollable' : ''}`;

    const visibleShorts = appState.homeShortsExpanded ? shorts : shorts.slice(0, 5);
    visibleShorts.forEach((shortItem) => {
      row.append(
        createShortCard(shortItem, {
          onOpenMenu: openVideoMenu,
        }),
      );
    });
    shelfWrap.append(row);

    const footer = document.createElement('div');
    footer.className = 'shorts-footer-toggle';
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'shorts-toggle-btn';
    toggleBtn.innerHTML = `
      <span>${appState.homeShortsExpanded ? 'Show less' : 'Show more'}</span>
      ${appState.homeShortsExpanded ? icons.chevronUp : icons.chevronDown}
    `;
    toggleBtn.addEventListener('click', () => {
      appState.homeShortsExpanded = !appState.homeShortsExpanded;
      renderFeed();
    });
    footer.append(toggleBtn);

    section.append(header, shelfWrap, footer);
    return section;
  };

  // -------------------------------------------------------------------------
  // Main Feed Renderer
  // -------------------------------------------------------------------------
  const renderFeed = () => {
    feedEl.innerHTML = '';
    const hiddenIds = storage.getHiddenVideos();
    const watchLaterSet = new Set(storage.getWatchLater());
    const filtered = getVideosByCategory(activeCategory, hiddenIds);

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-feed-state';
      empty.innerHTML = `
        <h2>No videos match "${activeCategory}"</h2>
        <p>Reset your category filter or restore hidden videos to see the full homepage feed again.</p>
        <button class="yt-pill-btn primary" type="button" id="restore-feed-btn">Reset filters</button>
      `;
      empty.querySelector('#restore-feed-btn').addEventListener('click', () => {
        activeCategory = 'All';
        storage.setActiveCategory('All');
        document.title = 'YouTube';
        hiddenIds.forEach((id) => storage.unhideVideo(id));
        syncChipsActiveState();
        renderFeed();
        navigate('./index.html', { preserveScroll: true });
      });
      feedEl.append(empty);
      return;
    }

    const cardOptions = (index) => ({
      index,
      isWatchLater: false,
      onToggleWatchLater: handleToggleWatchLater,
      onQueue: handleQueue,
      onOpenMenu: openVideoMenu,
    });

    const primaryVideos =
      activeCategory === 'All' ? filtered.slice(0, 6) : filtered;
    const secondaryVideos =
      activeCategory === 'All' ? filtered.slice(6) : [];

    const primaryGrid = document.createElement('section');
    primaryGrid.className = 'video-grid';
    primaryGrid.setAttribute('aria-label', 'Recommended videos');

    primaryVideos.forEach((video, idx) => {
      primaryGrid.append(
        createVideoCard(video, {
          ...cardOptions(idx),
          isWatchLater: watchLaterSet.has(video.id),
        }),
      );
    });
    feedEl.append(primaryGrid);

    if (activeCategory === 'All' && shorts.length > 0) {
      feedEl.append(buildShortsSection());
    }

    if (secondaryVideos.length > 0) {
      const secondaryGrid = document.createElement('section');
      secondaryGrid.className = 'video-grid';
      secondaryGrid.setAttribute('aria-label', 'More videos');

      secondaryVideos.forEach((video, idx) => {
        secondaryGrid.append(
          createVideoCard(video, {
            ...cardOptions(idx + primaryVideos.length),
            isWatchLater: watchLaterSet.has(video.id),
          }),
        );
      });
      feedEl.append(secondaryGrid);
    }
  };

  renderChips();
  renderFeed();

  return {
    update({ params: nextParams }) {
      const nextCat = nextParams?.get('cat') || 'All';
      const resolved = categories.includes(nextCat) ? nextCat : 'All';
      if (resolved !== activeCategory) {
        activeCategory = resolved;
        storage.setActiveCategory(resolved);
        document.title = resolved === 'All' ? 'YouTube' : `${resolved} — YouTube`;
        syncChipsActiveState();
        renderFeed();
      }
      return true;
    },
    unmount() {
      closeMenu();
      ac.abort();
    },
  };
}
