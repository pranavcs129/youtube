/**
 * Live destination view module.
 * Accessible scroll-snap hero carousel + 3-column Live / Recent / Upcoming shelves.
 */

import '../css/home.css';
import '../css/live.css';
import { icons } from './icons.js';
import { createEmptyStateCard } from './toast.js';
import { liveHeroSlides, liveShelves } from '../data/live.js';
import { createVideoCard } from '../components/videoCard.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';

export function mount(outlet) {
  outlet.innerHTML = `
    <main id="main-content" class="main-content live-main" tabindex="-1">
      <div id="live-root" class="live-root"></div>
    </main>
  `;

  const root = outlet.querySelector('#live-root');
  const menuPopover = document.getElementById('video-menu-popover');
  const menuList = document.getElementById('video-menu-list');
  const expandedShelves = new Set();
  let heroAutoTimer = null;

  function openStreamMenu(video, triggerBtn) {
    if (!menuPopover || !menuList) return;
    menuList.innerHTML = '';

    const wlSet = new Set(storage.getWatchLater());
    const inWL = wlSet.has(video.id);

    const actions = [
      {
        icon: icons.queue,
        label: 'Add to queue',
        onSelect: () => showToast(`Added "${video.title.slice(0, 32)}" to queue`),
      },
      {
        icon: inWL ? icons.check : icons.watchLater,
        label: inWL ? 'Remove from Watch Later' : 'Save to Watch Later',
        onSelect: () => {
          const added = storage.toggleWatchLater(video.id);
          showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
          render();
        },
      },
      {
        icon: icons.bookmark,
        label: 'Save to playlist',
        onSelect: () => {
          const added = storage.toggleSavedVideo(video.id);
          showToast(added ? 'Saved to playlist' : 'Removed from playlists');
        },
      },
      {
        icon: icons.share,
        label: 'Share',
        onSelect: () => showToast(`Stream link copied: watch.html?v=${video.id}`),
      },
    ];

    actions.forEach((act) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'yt-menu-item';
      item.innerHTML = `<span class="yt-menu-item-icon">${act.icon}</span><span></span>`;
      item.querySelector('span:last-child').textContent = act.label;
      item.addEventListener('click', () => {
        menuPopover.hidePopover?.();
        act.onSelect();
      });
      menuList.append(item);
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

  function buildHeroCarousel() {
    const section = document.createElement('section');
    section.className = 'live-hero';
    section.setAttribute('aria-roledescription', 'carousel');
    section.setAttribute('aria-label', 'Featured live streams');

    const controls = document.createElement('div');
    controls.className = 'live-hero-controls';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'live-hero-nav prev';
    prevBtn.dataset.direction = 'previous';
    prevBtn.setAttribute('aria-label', 'Previous slide');
    prevBtn.innerHTML = icons.chevronLeft;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'live-hero-nav next';
    nextBtn.dataset.direction = 'next';
    nextBtn.setAttribute('aria-label', 'Next slide');
    nextBtn.innerHTML = icons.chevronRight;

    controls.append(prevBtn, nextBtn);

    const track = document.createElement('div');
    track.className = 'live-hero-track';
    track.tabIndex = 0;
    track.setAttribute('role', 'group');
    track.setAttribute('aria-label', 'Featured live slides');

    const count = liveHeroSlides.length;
    if (!CSS.supports('order: sibling-count()')) {
      track.style.setProperty('--children-count', String(count));
    }

    const slideEls = liveHeroSlides.map((slide, idx) => {
      const el = document.createElement('article');
      el.className = 'live-hero-slide';
      el.setAttribute('role', 'group');
      el.setAttribute('aria-roledescription', 'slide');
      el.setAttribute('aria-label', `${idx + 1} of ${count}`);
      el.dataset.index = String(idx);

      const imgAttrs =
        idx === 0
          ? 'fetchpriority="high" decoding="async"'
          : 'loading="lazy" fetchpriority="low" decoding="async"';

      el.innerHTML = `
        <div class="live-hero-slide-bg" aria-hidden="true">
          <img src="${slide.thumbnail}" alt="" ${imgAttrs} />
        </div>
        <div class="live-hero-slide-scrim" aria-hidden="true"></div>
        <div class="live-hero-slide-copy">
          <h2 class="live-hero-slide-title"></h2>
          <div class="live-hero-channel-row">
            <img class="live-hero-avatar" src="${slide.avatar}" alt="" width="24" height="24" />
            <span class="live-hero-channel-name"></span>
            <span class="live-hero-badge">${slide.badgeLabel}</span>
          </div>
          <p class="live-hero-watching">${slide.watching}</p>
          <a class="live-watch-cta" href="./watch.html?v=${encodeURIComponent(slide.id)}">${slide.ctaLabel}</a>
        </div>
      `;
      el.querySelector('.live-hero-slide-title').textContent = slide.title;
      el.querySelector('.live-hero-channel-name').textContent = slide.channelName;
      track.append(el);
      return el;
    });

    const statusEl = document.createElement('p');
    statusEl.className = 'visually-hidden';
    statusEl.setAttribute('role', 'status');
    statusEl.setAttribute('aria-live', 'polite');

    const markersNav = document.createElement('nav');
    markersNav.className = 'live-hero-markers';
    markersNav.setAttribute('aria-label', 'Choose a slide');

    const markerBtns = liveHeroSlides.map((slide, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'live-hero-thumb-btn';
      btn.setAttribute('aria-label', `Slide ${idx + 1} of ${count}: ${slide.channelName}`);
      if (idx === 0) btn.setAttribute('aria-current', 'true');

      const thumbPriority = idx === 0 ? 'decoding="async"' : 'loading="lazy" decoding="async"';
      btn.innerHTML = `
        <span class="live-hero-thumb-frame">
          <img src="${slide.thumbnail}" alt="" ${thumbPriority} />
        </span>
        <span class="live-hero-thumb-progress" aria-hidden="true">
          <span class="live-hero-thumb-fill"></span>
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
    pauseBtn.className = 'live-hero-pause';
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
          const fill = btn.querySelector('.live-hero-thumb-fill');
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
        statusEl.textContent = `Slide ${domIdx + 1} of ${count}: ${liveHeroSlides[domIdx].channelName}`;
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

  function buildPageHeader() {
    const header = document.createElement('header');
    header.className = 'live-page-header';
    header.innerHTML = `
      <span class="live-emblem" aria-hidden="true">${icons.moreLiveEmblem}</span>
      <h1 class="live-page-title">Live</h1>
    `;
    return header;
  }

  function buildShelves() {
    const frag = document.createDocumentFragment();
    const wlSet = new Set(storage.getWatchLater());

    liveShelves.forEach((shelf) => {
      const sectionEl = document.createElement('section');
      sectionEl.className = 'live-shelf';
      sectionEl.setAttribute('aria-label', shelf.title);

      const headerRow = document.createElement('div');
      headerRow.className = 'live-shelf-header';

      const title = document.createElement('h2');
      title.className = 'live-shelf-title';
      title.textContent = shelf.title;

      const viewAllBtn = document.createElement('button');
      viewAllBtn.type = 'button';
      viewAllBtn.className = 'live-view-all-btn';
      viewAllBtn.textContent = expandedShelves.has(shelf.id) ? 'Show less' : 'View all';

      headerRow.append(title, viewAllBtn);

      const grid = document.createElement('div');
      grid.className = 'video-grid';

      const initialCount = shelf.initialVisible || 3;
      const isExpanded = expandedShelves.has(shelf.id);

      shelf.items.forEach((video, idx) => {
        const card = createVideoCard(video, {
          index: idx + 6,
          isWatchLater: wlSet.has(video.id),
          onToggleWatchLater: (v) => {
            const added = storage.toggleWatchLater(v.id);
            showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
            render();
          },
          onQueue: (v) => showToast(`Added "${v.title.slice(0, 32)}" to queue`),
          onOpenMenu: openStreamMenu,
        });
        if (idx >= initialCount && !isExpanded) {
          card.classList.add('is-hidden-extra');
        }
        grid.append(card);
      });

      sectionEl.append(headerRow, grid);

      const syncShelfExpand = (nextExpanded) => {
        if (nextExpanded) expandedShelves.add(shelf.id);
        else expandedShelves.delete(shelf.id);

        grid.querySelectorAll('.video-card').forEach((cardEl, idx) => {
          cardEl.classList.toggle('is-hidden-extra', idx >= initialCount && !nextExpanded);
        });

        viewAllBtn.textContent = nextExpanded ? 'Show less' : 'View all';
        const moreBtn = sectionEl.querySelector('.live-shelf-more-btn');
        if (moreBtn) {
          moreBtn.setAttribute('aria-expanded', String(nextExpanded));
          moreBtn.querySelector('span').textContent = nextExpanded ? 'Show less' : 'Show more';
        }
      };

      viewAllBtn.addEventListener('click', () => {
        syncShelfExpand(!expandedShelves.has(shelf.id));
      });

      if (shelf.items.length > initialCount) {
        const moreWrap = document.createElement('div');
        moreWrap.className = 'live-shelf-more-wrap';

        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'live-shelf-more-btn';
        moreBtn.setAttribute('aria-expanded', String(isExpanded));
        moreBtn.innerHTML = `<span>${isExpanded ? 'Show less' : 'Show more'}</span>${icons.chevronDown}`;
        moreBtn.addEventListener('click', () => {
          syncShelfExpand(!expandedShelves.has(shelf.id));
        });

        moreWrap.append(moreBtn);
        sectionEl.append(moreWrap);
      }

      frag.append(sectionEl);
    });

    return frag;
  }

  function render() {
    clearInterval(heroAutoTimer);
    document.title = 'Live — YouTube';
    root.innerHTML = '';
    if (!liveHeroSlides.length && !liveShelves.length) {
      root.append(
        buildPageHeader(),
        createEmptyStateCard({
          title: 'No live streams right now',
          subtitle: 'Check back later or upload a live stream to see active broadcasts here.',
        }),
      );
      return;
    }
    root.append(buildPageHeader(), buildHeroCarousel(), buildShelves());
  }

  render();

  return {
    unmount() {
      clearInterval(heroAutoTimer);
    },
  };
}
