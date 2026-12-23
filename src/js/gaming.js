/**
 * Gaming destination view module.
 * Accessible scroll-snap hero carousel + horizontal scrollable Gaming/Shorts/Top Live Games shelves.
 */

import '../css/home.css';
import '../css/gaming.css';
import { icons } from './icons.js';
import { createEmptyStateCard } from './toast.js';
import {
  gamingHeroSlides,
  featuredGamingVideos,
  featuredGamingShorts,
  topLiveGames,
  recommendedGamingVideos,
} from '../data/gaming.js';
import { createVideoCard } from '../components/videoCard.js';
import { createShortCard } from '../components/shortCard.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';

export function mount(outlet) {
  outlet.innerHTML = `
    <main id="main-content" class="main-content gaming-main" tabindex="-1">
      <div id="gaming-root" class="gaming-root"></div>
    </main>
  `;

  const root = outlet.querySelector('#gaming-root');
  const menuPopover = document.getElementById('video-menu-popover');
  const menuList = document.getElementById('video-menu-list');
  const gridExpandedShelves = new Set();
  const observers = [];
  let heroAutoTimer = null;

  function openGamingMenu(item, triggerBtn) {
    if (!menuPopover || !menuList) return;
    menuList.innerHTML = '';

    const wlSet = new Set(storage.getWatchLater());
    const inWL = wlSet.has(item.id);

    const actions = [];
    if (!item.isShort) {
      actions.push(
        {
          icon: icons.queue,
          label: 'Add to queue',
          onSelect: () => showToast(`Added "${item.title.slice(0, 32)}" to queue`),
        },
        {
          icon: inWL ? icons.check : icons.watchLater,
          label: inWL ? 'Remove from Watch Later' : 'Save to Watch Later',
          onSelect: () => {
            const added = storage.toggleWatchLater(item.id);
            showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
            render();
          },
        },
        {
          icon: icons.bookmark,
          label: 'Save to playlist',
          onSelect: () => {
            const added = storage.toggleSavedVideo(item.id);
            showToast(added ? 'Saved to playlist' : 'Removed from playlists');
          },
        },
      );
    }

    actions.push({
      icon: icons.share,
      label: 'Share',
      onSelect: () => {
        const target = item.isShort ? `shorts.html?s=${item.id}` : `watch.html?v=${item.id}`;
        showToast(`Link copied: ${target}`);
      },
    });

    actions.forEach((act) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'yt-menu-item';
      btn.innerHTML = `<span class="yt-menu-item-icon">${act.icon}</span><span></span>`;
      btn.querySelector('span:last-child').textContent = act.label;
      btn.addEventListener('click', () => {
        menuPopover.hidePopover?.();
        act.onSelect();
      });
      menuList.append(btn);
    });

    if (typeof menuPopover.showPopover === 'function') {
      menuPopover.showPopover();
      const rect = triggerBtn.getBoundingClientRect();
      const popRect = menuPopover.getBoundingClientRect();
      const left = Math.min(
        Math.max(12, rect.right - popRect.width),
        window.innerWidth - popRect.width - 12,
      );
      const top = Math.min(rect.bottom + 6, window.innerHeight - popRect.height - 12);
      menuPopover.style.left = `${left}px`;
      menuPopover.style.top = `${top}px`;
    }
  }

  function buildPageHeader() {
    const header = document.createElement('header');
    header.className = 'gaming-page-header';
    header.innerHTML = `
      <span class="gaming-emblem" aria-hidden="true">${icons.moreGamingEmblem}</span>
      <h1 class="gaming-page-title">Gaming</h1>
    `;
    return header;
  }

  function buildHeroCarousel() {
    const section = document.createElement('section');
    section.className = 'gaming-hero';
    section.setAttribute('aria-roledescription', 'carousel');
    section.setAttribute('aria-label', 'Featured gaming highlights');

    const controls = document.createElement('div');
    controls.className = 'gaming-hero-controls';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'gaming-hero-nav prev';
    prevBtn.dataset.direction = 'previous';
    prevBtn.setAttribute('aria-label', 'Previous slide');
    prevBtn.innerHTML = icons.chevronLeft;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'gaming-hero-nav next';
    nextBtn.dataset.direction = 'next';
    nextBtn.setAttribute('aria-label', 'Next slide');
    nextBtn.innerHTML = icons.chevronRight;

    controls.append(prevBtn, nextBtn);

    const track = document.createElement('div');
    track.className = 'gaming-hero-track';
    track.tabIndex = 0;
    track.setAttribute('role', 'group');
    track.setAttribute('aria-label', 'Featured gaming slides');

    const count = gamingHeroSlides.length;
    if (!CSS.supports('order: sibling-count()')) {
      track.style.setProperty('--children-count', String(count));
    }

    const slideEls = gamingHeroSlides.map((slide, idx) => {
      const el = document.createElement('article');
      el.className = 'gaming-hero-slide';
      el.setAttribute('role', 'group');
      el.setAttribute('aria-roledescription', 'slide');
      el.setAttribute('aria-label', `${idx + 1} of ${count}`);
      el.dataset.index = String(idx);

      const imgAttrs =
        idx === 0
          ? 'fetchpriority="high" decoding="async"'
          : 'loading="lazy" fetchpriority="low" decoding="async"';

      el.innerHTML = `
        <div class="gaming-hero-slide-bg" aria-hidden="true">
          <img src="${slide.thumbnail}" alt="" ${imgAttrs} />
        </div>
        <div class="gaming-hero-slide-scrim" aria-hidden="true"></div>
        <div class="gaming-hero-slide-copy">
          <h2 class="gaming-hero-slide-title"></h2>
          <div class="gaming-hero-channel-row">
            <img class="gaming-hero-avatar" src="${slide.avatar}" alt="" width="24" height="24" />
            <span class="gaming-hero-channel-name"></span>
          </div>
          <p class="gaming-hero-meta"></p>
          <a class="gaming-watch-cta" href="./watch.html?v=${encodeURIComponent(slide.id)}">${slide.ctaLabel}</a>
        </div>
      `;
      el.querySelector('.gaming-hero-slide-title').textContent = slide.title;
      el.querySelector('.gaming-hero-channel-name').textContent = slide.channelName;
      el.querySelector('.gaming-hero-meta').textContent = slide.metaLine;
      track.append(el);
      return el;
    });

    const statusEl = document.createElement('p');
    statusEl.className = 'visually-hidden';
    statusEl.setAttribute('role', 'status');
    statusEl.setAttribute('aria-live', 'polite');

    const markersNav = document.createElement('nav');
    markersNav.className = 'gaming-hero-markers';
    markersNav.setAttribute('aria-label', 'Choose a slide');

    const markerBtns = gamingHeroSlides.map((slide, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gaming-hero-thumb-btn';
      btn.setAttribute('aria-label', `Slide ${idx + 1} of ${count}: ${slide.title}`);
      if (idx === 0) btn.setAttribute('aria-current', 'true');

      const thumbPriority = idx === 0 ? 'decoding="async"' : 'loading="lazy" decoding="async"';
      btn.innerHTML = `
        <span class="gaming-hero-thumb-frame">
          <img src="${slide.thumbnail}" alt="" ${thumbPriority} />
        </span>
        <span class="gaming-hero-thumb-progress" aria-hidden="true">
          <span class="gaming-hero-thumb-fill"></span>
        </span>
      `;
      markersNav.append(btn);
      return btn;
    });

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let isPaused = reducedMotion;
    section.dataset.paused = String(isPaused);

    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'gaming-hero-pause';
    const syncPauseButton = () => {
      pauseBtn.setAttribute(
        'aria-label',
        isPaused ? 'Play featured carousel' : 'Pause featured carousel',
      );
      pauseBtn.innerHTML = isPaused
        ? `${icons.playSolid}<span>Play</span>`
        : `${icons.pauseSolid}<span>Pause</span>`;
      section.dataset.paused = String(isPaused);
    };
    syncPauseButton();

    section.append(controls, track, statusEl, markersNav, pauseBtn);

    let currentVisualIndex = 0;
    let settledDomIndex = 0;
    let pendingTargetDomIdx = null;
    let pendingIgnoreLeft = null;
    let rafId = 0;
    let scrollDebounceId = 0;

    const getVisualOrderSlides = () =>
      [...slideEls].sort((a, b) => {
        const oa = parseInt(getComputedStyle(a).order || '0', 10);
        const ob = parseInt(getComputedStyle(b).order || '0', 10);
        if (oa !== ob) return oa - ob;
        return Number(a.dataset.index) - Number(b.dataset.index);
      });

    const findNearestSlide = () => {
      const trackCenter = track.scrollLeft + track.clientWidth / 2;
      let best = slideEls[0];
      let bestDist = Infinity;
      for (const slide of slideEls) {
        const center = slide.offsetLeft + slide.offsetWidth / 2;
        const dist = Math.abs(center - trackCenter);
        if (dist < bestDist) {
          bestDist = dist;
          best = slide;
        }
      }
      return best;
    };

    const setActiveMarker = (domIdx) => {
      markerBtns.forEach((btn, i) => {
        if (i === domIdx) {
          btn.setAttribute('aria-current', 'true');
          const fill = btn.querySelector('.gaming-hero-thumb-fill');
          if (fill) {
            fill.style.animation = 'none';
            void fill.offsetWidth;
            fill.style.animation = '';
          }
        } else {
          btn.removeAttribute('aria-current');
        }
      });
    };

    const applyParkingCompensated = (targetDomIdx, useOverflowLock = true) => {
      const anchorSlide = findNearestSlide();
      const beforeLeft = anchorSlide.offsetLeft;
      const prevSnap = track.style.scrollSnapType;
      track.style.scrollSnapType = 'none';
      if (useOverflowLock) track.style.overflowX = 'hidden';

      track.style.setProperty('--current', targetDomIdx === null ? 'initial' : String(targetDomIdx));

      const delta = anchorSlide.offsetLeft - beforeLeft;
      if (delta !== 0) {
        const prevBehavior = track.style.scrollBehavior;
        track.style.scrollBehavior = 'auto';
        track.scrollLeft += delta;
        track.style.scrollBehavior = prevBehavior;
      }

      track.style.scrollSnapType = prevSnap;
      if (useOverflowLock) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            track.style.overflowX = '';
          });
        });
      }
    };

    const scrollToSlide = (targetSlide) => {
      const targetLeft = targetSlide.offsetLeft + targetSlide.offsetWidth / 2 - track.clientWidth / 2;
      const diff = targetLeft - track.scrollLeft;
      if (Math.abs(diff) < 2) return;
      pendingTargetDomIdx = Number(targetSlide.dataset.index);
      pendingIgnoreLeft = track.scrollLeft;
      setActiveMarker(pendingTargetDomIdx);
      track.scrollBy({
        left: diff,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    };

    const handleStep = (dir) => {
      const ordered = getVisualOrderSlides();
      const baseSlide =
        pendingTargetDomIdx !== null ? slideEls[pendingTargetDomIdx] : findNearestSlide();
      const pos = ordered.indexOf(baseSlide);
      const nextPos = Math.max(0, Math.min(ordered.length - 1, pos + dir));
      scrollToSlide(ordered[nextPos]);
    };

    const onSettle = (announce = true) => {
      if (
        pendingTargetDomIdx !== null &&
        pendingIgnoreLeft !== null &&
        Math.abs(track.scrollLeft - pendingIgnoreLeft) < 2
      ) {
        return;
      }

      const nearest = findNearestSlide();
      const domIdx = Number(nearest.dataset.index);
      pendingTargetDomIdx = null;
      pendingIgnoreLeft = null;
      currentVisualIndex = domIdx;

      applyParkingCompensated(domIdx, true);
      setActiveMarker(domIdx);

      if (announce && domIdx !== settledDomIndex) {
        settledDomIndex = domIdx;
        statusEl.textContent = `Slide ${domIdx + 1} of ${count}: ${gamingHeroSlides[domIdx].title}`;
      } else {
        settledDomIndex = domIdx;
      }
    };

    requestAnimationFrame(() => {
      applyParkingCompensated(0, false);
      const first = slideEls[0];
      if (first && track.clientWidth > 0) {
        const prevBehavior = track.style.scrollBehavior;
        track.style.scrollBehavior = 'auto';
        track.scrollLeft = first.offsetLeft;
        track.style.scrollBehavior = prevBehavior;
      }
      onSettle(false);
    });

    track.addEventListener(
      'scroll',
      () => {
        if (pendingTargetDomIdx === null && !rafId) {
          rafId = requestAnimationFrame(() => {
            rafId = 0;
            const nearest = findNearestSlide();
            const domIdx = Number(nearest.dataset.index);
            if (domIdx !== currentVisualIndex) {
              currentVisualIndex = domIdx;
              setActiveMarker(domIdx);
            }
          });
        }
        if (!('onscrollend' in window)) {
          clearTimeout(scrollDebounceId);
          scrollDebounceId = setTimeout(() => onSettle(true), 120);
        }
      },
      { passive: true },
    );

    if ('onscrollend' in window) {
      track.addEventListener('scrollend', () => onSettle(true));
    }

    prevBtn.addEventListener('click', () => handleStep(-1));
    nextBtn.addEventListener('click', () => handleStep(1));

    markerBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        if (idx === settledDomIndex) return;
        applyParkingCompensated(null, false);
        scrollToSlide(slideEls[idx]);
      });
    });

    pauseBtn.addEventListener('click', () => {
      isPaused = !isPaused;
      syncPauseButton();
    });

    clearInterval(heroAutoTimer);
    if (!reducedMotion) {
      heroAutoTimer = window.setInterval(() => {
        if (
          isPaused ||
          document.hidden ||
          section.matches(':hover') ||
          section.contains(document.activeElement)
        ) {
          return;
        }
        handleStep(1);
      }, 6000);
    }

    return section;
  }

  function wireShelfScroller(shelfViewport, track) {
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'gaming-shelf-arrow prev';
    prevBtn.setAttribute('aria-label', 'Scroll left');
    prevBtn.innerHTML = icons.chevronLeft;
    prevBtn.hidden = true;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'gaming-shelf-arrow next';
    nextBtn.setAttribute('aria-label', 'Scroll right');
    nextBtn.innerHTML = icons.chevronRight;
    nextBtn.hidden = true;

    const updateArrows = () => {
      if (track.classList.contains('is-grid')) {
        prevBtn.hidden = true;
        nextBtn.hidden = true;
        return;
      }
      const maxScroll = track.scrollWidth - track.clientWidth;
      prevBtn.hidden = track.scrollLeft <= 4;
      nextBtn.hidden = maxScroll <= 4 || track.scrollLeft >= maxScroll - 4;
    };

    prevBtn.addEventListener('click', () => {
      track.scrollBy({ left: -Math.max(280, track.clientWidth * 0.72) });
    });
    nextBtn.addEventListener('click', () => {
      track.scrollBy({ left: Math.max(280, track.clientWidth * 0.72) });
    });

    let rafPending = false;
    track.addEventListener(
      'scroll',
      () => {
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
          rafPending = false;
          updateArrows();
        });
      },
      { passive: true },
    );

    shelfViewport.append(prevBtn, nextBtn);
    requestAnimationFrame(updateArrows);
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(updateArrows);
      ro.observe(track);
      observers.push(ro);
    }
    return updateArrows;
  }

  function buildHorizontalVideoShelf({ id, title, subtitle = '', items, isFirst = false }) {
    const section = document.createElement('section');
    section.className = `gaming-shelf${isFirst ? ' is-first' : ''}`;
    section.setAttribute('aria-label', title);

    const header = document.createElement('div');
    header.className = 'gaming-shelf-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'gaming-shelf-title-group';
    const h2 = document.createElement('h2');
    h2.className = 'gaming-shelf-title';
    h2.textContent = title;
    titleGroup.append(h2);

    if (subtitle) {
      const sub = document.createElement('p');
      sub.className = 'gaming-shelf-subtitle';
      sub.textContent = subtitle;
      titleGroup.append(sub);
    }

    header.append(titleGroup);

    const viewport = document.createElement('div');
    viewport.className = 'gaming-shelf-viewport';

    const track = document.createElement('div');
    track.className = `gaming-shelf-track gaming-video-track${gridExpandedShelves.has(id) ? ' is-grid' : ''}`;

    const wlSet = new Set(storage.getWatchLater());
    items.forEach((v, idx) => {
      track.append(
        createVideoCard(v, {
          index: idx + 6,
          isWatchLater: wlSet.has(v.id),
          onToggleWatchLater: (video) => {
            const added = storage.toggleWatchLater(video.id);
            showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
            render();
          },
          onQueue: (video) => showToast(`Added "${video.title.slice(0, 32)}" to queue`),
          onOpenMenu: openGamingMenu,
        }),
      );
    });

    viewport.append(track);
    wireShelfScroller(viewport, track);
    section.append(header, viewport);
    return section;
  }

  function buildShortsShelf() {
    const section = document.createElement('section');
    section.className = 'gaming-shelf';
    section.setAttribute('aria-label', 'Featured Shorts');

    const header = document.createElement('div');
    header.className = 'gaming-shelf-header';
    header.innerHTML = `
      <div class="gaming-shelf-heading-row">
        ${icons.shortsColor}
        <h2 class="gaming-shelf-title">Featured Shorts</h2>
      </div>
    `;

    const viewport = document.createElement('div');
    viewport.className = 'gaming-shelf-viewport';

    const track = document.createElement('div');
    track.className = 'gaming-shelf-track gaming-shorts-track';

    featuredGamingShorts.forEach((short) => {
      track.append(createShortCard(short, { onOpenMenu: openGamingMenu }));
    });

    viewport.append(track);
    wireShelfScroller(viewport, track);
    section.append(header, viewport);
    return section;
  }

  function buildTopGamesShelf() {
    const section = document.createElement('section');
    section.className = 'gaming-shelf';
    section.setAttribute('aria-label', 'Top live games');

    const isGrid = gridExpandedShelves.has('top-games');
    const header = document.createElement('div');
    header.className = 'gaming-shelf-header';

    const titleGroup = document.createElement('div');
    titleGroup.className = 'gaming-shelf-title-group';
    titleGroup.innerHTML = `
      <h2 class="gaming-shelf-title">Top live games</h2>
      <p class="gaming-shelf-subtitle">Auto-generated by YouTube</p>
    `;

    const viewAllBtn = document.createElement('button');
    viewAllBtn.type = 'button';
    viewAllBtn.className = 'gaming-view-all-btn';
    viewAllBtn.textContent = isGrid ? 'Show less' : 'View all';

    header.append(titleGroup, viewAllBtn);

    const viewport = document.createElement('div');
    viewport.className = 'gaming-shelf-viewport';

    const track = document.createElement('div');
    track.className = `gaming-shelf-track gaming-games-track${isGrid ? ' is-grid' : ''}`;

    topLiveGames.forEach((game) => {
      const card = document.createElement('article');
      card.className = 'game-box-card';
      card.innerHTML = `
        <a class="game-box-cover" href="./watch.html?v=${encodeURIComponent(game.id)}">
          <img src="${game.cover}" alt="${game.title}" loading="lazy" decoding="async" />
          <span class="game-box-label"></span>
        </a>
        <a class="game-box-title" href="./watch.html?v=${encodeURIComponent(game.id)}"></a>
        <span class="game-box-watching">${game.watching}</span>
      `;
      card.querySelector('.game-box-label').textContent = game.title;
      card.querySelector('.game-box-title').textContent = game.title;
      track.append(card);
    });

    viewport.append(track);
    const updateArrows = wireShelfScroller(viewport, track);

    viewAllBtn.addEventListener('click', () => {
      const next = !gridExpandedShelves.has('top-games');
      if (next) gridExpandedShelves.add('top-games');
      else gridExpandedShelves.delete('top-games');
      track.classList.toggle('is-grid', next);
      viewAllBtn.textContent = next ? 'Show less' : 'View all';
      updateArrows();
    });

    section.append(header, viewport);
    return section;
  }

  function render() {
    clearInterval(heroAutoTimer);
    observers.splice(0).forEach((o) => o.disconnect());
    document.title = 'Gaming — YouTube';
    root.innerHTML = '';
    if (!gamingHeroSlides.length && !featuredGamingVideos.length && !recommendedGamingVideos.length) {
      root.append(
        buildPageHeader(),
        createEmptyStateCard({
          title: 'No gaming videos yet',
          subtitle: 'Upload or watch gaming videos to see featured streams, highlights, and recommendations here.',
        }),
      );
      return;
    }
    root.append(
      buildPageHeader(),
      buildHeroCarousel(),
      buildHorizontalVideoShelf({
        id: 'featured-videos',
        title: 'Featured videos',
        items: featuredGamingVideos,
        isFirst: true,
      }),
      buildShortsShelf(),
      buildTopGamesShelf(),
      buildHorizontalVideoShelf({
        id: 'recommended',
        title: 'Recommended',
        subtitle: 'Based on your Subscriptions and History',
        items: recommendedGamingVideos,
      }),
    );
  }

  render();

  return {
    unmount() {
      clearInterval(heroAutoTimer);
      observers.splice(0).forEach((o) => o.disconnect());
    },
  };
}
