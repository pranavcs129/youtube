/**
 * Movies & TV destination view module.
 * Emblem header + Browse/Live/Library tabs + Hero Carousel + Primetime Channels + 2:3 Poster shelves.
 */

import '../css/home.css';
import '../css/movies.css';
import { icons } from './icons.js';
import { getVideoById } from '../data/videos.js';
import { createEmptyStateCard } from './toast.js';
import {
  moviesHeroSlides,
  primetimeChannels,
  movieShelves,
  liveMovieStreams,
} from '../data/movies.js';
import { createVideoCard } from '../components/videoCard.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';

export function mount(outlet) {
  outlet.innerHTML = `
    <main id="main-content" class="main-content movies-main" tabindex="-1">
      <div id="movies-root" class="movies-root"></div>
    </main>
  `;

  const root = outlet.querySelector('#movies-root');
  const menuPopover = document.getElementById('video-menu-popover');
  const menuList = document.getElementById('video-menu-list');
  const observers = [];

  let activeTab = 'Browse';
  const gridExpandedShelves = new Set();
  let heroAutoTimer = null;

  function openStreamMenu(video, triggerBtn) {
    if (!menuPopover || !menuList) return;
    menuList.innerHTML = '';

    const inWL = storage.getWatchLater().includes(video.id);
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
        icon: icons.share,
        label: 'Share',
        onSelect: () => showToast(`Link copied: watch.html?v=${video.id}`),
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

  function buildHeaderAndTabs() {
    const frag = document.createDocumentFragment();

    const header = document.createElement('header');
    header.className = 'movies-page-header';
    header.innerHTML = `
      <span class="movies-emblem" aria-hidden="true">${icons.moreMoviesEmblem}</span>
      <h1 class="movies-page-title">Movies &amp; TV</h1>
    `;

    const tabsBar = document.createElement('nav');
    tabsBar.className = 'movies-tabs-bar';
    tabsBar.setAttribute('aria-label', 'Movies sections');

    const tabsList = document.createElement('div');
    tabsList.className = 'movies-tabs-list';
    tabsList.setAttribute('role', 'tablist');

    ['Browse', 'Live', 'Library'].forEach((tab) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `movies-tab-btn${tab === activeTab ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(tab === activeTab));
      btn.textContent = tab;
      btn.addEventListener('click', () => {
        if (activeTab === tab) return;
        activeTab = tab;
        render();
      });
      tabsList.append(btn);
    });

    tabsBar.append(tabsList);
    frag.append(header, tabsBar);
    return frag;
  }

  function buildHeroCarousel() {
    const section = document.createElement('section');
    section.className = 'movies-hero';
    section.setAttribute('aria-roledescription', 'carousel');
    section.setAttribute('aria-label', 'Featured movies');

    const controls = document.createElement('div');
    controls.className = 'movies-hero-controls';

    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'movies-hero-nav prev';
    prevBtn.dataset.direction = 'previous';
    prevBtn.setAttribute('aria-label', 'Previous slide');
    prevBtn.innerHTML = icons.chevronLeft;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'movies-hero-nav next';
    nextBtn.dataset.direction = 'next';
    nextBtn.setAttribute('aria-label', 'Next slide');
    nextBtn.innerHTML = icons.chevronRight;

    controls.append(prevBtn, nextBtn);

    const track = document.createElement('div');
    track.className = 'movies-hero-track';
    track.tabIndex = 0;
    track.setAttribute('role', 'group');
    track.setAttribute('aria-label', 'Featured movie slides');

    const count = moviesHeroSlides.length;
    if (!CSS.supports('order: sibling-count()')) {
      track.style.setProperty('--children-count', String(count));
    }

    const slideEls = moviesHeroSlides.map((slide, idx) => {
      const el = document.createElement('article');
      el.className = 'movies-hero-slide';
      el.setAttribute('role', 'group');
      el.setAttribute('aria-roledescription', 'slide');
      el.setAttribute('aria-label', `${idx + 1} of ${count}`);
      el.dataset.index = String(idx);

      const imgAttrs =
        idx === 0
          ? 'fetchpriority="high" decoding="async"'
          : 'loading="lazy" fetchpriority="low" decoding="async"';

      el.innerHTML = `
        <div class="movies-hero-slide-bg" aria-hidden="true">
          <img src="${slide.thumbnail}" alt="" ${imgAttrs} />
        </div>
        <div class="movies-hero-slide-scrim" aria-hidden="true"></div>
        <div class="movies-hero-slide-copy">
          <h2 class="movies-hero-slide-title"></h2>
          <div class="movies-hero-channel-row">
            <span class="movies-hero-lock">${icons.lockSmall}<span></span></span>
            <span class="movies-rating-box">${slide.rating}</span>
          </div>
          <p class="movies-hero-synopsis"></p>
          <a class="movies-watch-cta" href="./watch.html?v=${encodeURIComponent(slide.id)}">${slide.ctaLabel}</a>
        </div>
      `;
      el.querySelector('.movies-hero-slide-title').textContent = slide.title;
      el.querySelector('.movies-hero-lock span:last-child').textContent = slide.channel;
      el.querySelector('.movies-hero-synopsis').textContent = slide.synopsis;
      track.append(el);
      return el;
    });

    const statusEl = document.createElement('p');
    statusEl.className = 'visually-hidden';
    statusEl.setAttribute('role', 'status');
    statusEl.setAttribute('aria-live', 'polite');

    const markersNav = document.createElement('nav');
    markersNav.className = 'movies-hero-markers';
    markersNav.setAttribute('aria-label', 'Choose a movie slide');

    const markerBtns = moviesHeroSlides.map((slide, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'movies-hero-thumb-btn';
      btn.setAttribute('aria-label', `Slide ${idx + 1} of ${count}: ${slide.title}`);
      if (idx === 0) btn.setAttribute('aria-current', 'true');

      const thumbPriority = idx === 0 ? 'decoding="async"' : 'loading="lazy" decoding="async"';
      btn.innerHTML = `
        <span class="movies-hero-thumb-frame">
          <img src="${slide.thumbnail}" alt="" ${thumbPriority} />
        </span>
        <span class="movies-hero-thumb-progress" aria-hidden="true">
          <span class="movies-hero-thumb-fill"></span>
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
    pauseBtn.className = 'movies-hero-pause';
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
          const fill = btn.querySelector('.movies-hero-thumb-fill');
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
        statusEl.textContent = `Slide ${domIdx + 1} of ${count}: ${moviesHeroSlides[domIdx].title}`;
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

  function wireShelfArrows(viewport, scroller) {
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'movies-shelf-arrow prev';
    prevBtn.setAttribute('aria-label', 'Scroll left');
    prevBtn.innerHTML = icons.chevronLeft;
    prevBtn.hidden = true;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'movies-shelf-arrow next';
    nextBtn.setAttribute('aria-label', 'Scroll right');
    nextBtn.innerHTML = icons.chevronRight;
    nextBtn.hidden = true;

    const updateArrows = () => {
      if (scroller.classList.contains('is-grid')) {
        prevBtn.hidden = true;
        nextBtn.hidden = true;
        return;
      }
      const maxScroll = scroller.scrollWidth - scroller.clientWidth;
      prevBtn.hidden = scroller.scrollLeft <= 4;
      nextBtn.hidden = maxScroll <= 4 || scroller.scrollLeft >= maxScroll - 4;
    };

    prevBtn.addEventListener('click', () => {
      scroller.scrollBy({ left: -Math.max(260, scroller.clientWidth * 0.72) });
    });
    nextBtn.addEventListener('click', () => {
      scroller.scrollBy({ left: Math.max(260, scroller.clientWidth * 0.72) });
    });

    let rafPending = false;
    scroller.addEventListener(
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

    viewport.append(prevBtn, nextBtn);
    requestAnimationFrame(updateArrows);
    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(updateArrows);
      ro.observe(scroller);
      observers.push(ro);
    }
    return updateArrows;
  }

  function buildPrimetimeShelf() {
    const section = document.createElement('section');
    section.className = 'movies-shelf';
    section.setAttribute('aria-label', 'Primetime channels');

    const header = document.createElement('div');
    header.className = 'movies-shelf-header';
    header.innerHTML = '<h2 class="movies-shelf-title">Primetime channels</h2>';

    const viewport = document.createElement('div');
    viewport.className = 'movies-shelf-viewport';

    const track = document.createElement('div');
    track.className = 'movies-shelf-track';

    primetimeChannels.forEach((ch) => {
      const card = document.createElement('a');
      card.className = 'primetime-card';
      card.href = `./channel.html?c=${encodeURIComponent(ch.id)}`;
      card.innerHTML = `
        <img class="primetime-logo" src="${ch.avatar}" alt="${ch.name}" width="108" height="108" loading="lazy" />
        <span class="primetime-name"></span>
        <span class="primetime-cta">${ch.action}</span>
      `;
      card.querySelector('.primetime-name').textContent = ch.name;
      track.append(card);
    });

    viewport.append(track);
    wireShelfArrows(viewport, track);
    section.append(header, viewport);
    return section;
  }

  function buildPosterCard(movie) {
    const inWL = storage.getWatchLater().includes(movie.id);
    const article = document.createElement('article');
    article.className = 'movie-poster-card';

    const thumbLink = document.createElement('a');
    thumbLink.className = 'movie-poster-thumb-wrap';
    thumbLink.href = `./watch.html?v=${encodeURIComponent(movie.id)}`;
    thumbLink.setAttribute('aria-label', movie.title);

    const img = document.createElement('img');
    img.src = movie.poster;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';

    const hoverActions = document.createElement('div');
    hoverActions.className = 'movie-poster-hover-actions';

    const wlBtn = document.createElement('button');
    wlBtn.type = 'button';
    wlBtn.className = 'thumb-quick-btn';
    wlBtn.title = inWL ? 'Saved to Watch later' : 'Watch later';
    wlBtn.setAttribute('aria-label', inWL ? 'Remove from Watch later' : 'Watch later');
    wlBtn.innerHTML = inWL ? icons.check : icons.watchLater;
    wlBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const added = storage.toggleWatchLater(movie.id);
      showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
      render();
    });

    const qBtn = document.createElement('button');
    qBtn.type = 'button';
    qBtn.className = 'thumb-quick-btn';
    qBtn.title = 'Add to queue';
    qBtn.setAttribute('aria-label', 'Add to queue');
    qBtn.innerHTML = icons.queue;
    qBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showToast(`Added "${movie.title}" to queue`);
    });

    hoverActions.append(wlBtn, qBtn);

    const dur = document.createElement('span');
    dur.className = 'movie-poster-duration';
    dur.textContent = movie.duration;

    thumbLink.append(img, hoverActions, dur);

    const meta = document.createElement('div');
    meta.className = 'movie-poster-meta';

    const titleLink = document.createElement('a');
    titleLink.className = 'movie-poster-title';
    titleLink.href = `./watch.html?v=${encodeURIComponent(movie.id)}`;
    titleLink.textContent = movie.title;

    const genre = document.createElement('span');
    genre.className = 'movie-poster-genre';
    genre.textContent = movie.genre;

    const offerRow = document.createElement('div');
    offerRow.className = 'movie-poster-offer-row';
    offerRow.innerHTML = `
      <span class="movie-poster-offer">${movie.offer}</span>
      <span class="movies-rating-box">${movie.rating}</span>
    `;

    meta.append(titleLink, genre, offerRow);
    article.append(thumbLink, meta);
    return article;
  }

  function buildPosterShelf(shelf) {
    const section = document.createElement('section');
    section.className = 'movies-shelf';
    section.setAttribute('aria-label', shelf.title);

    const isGrid = gridExpandedShelves.has(shelf.id);
    const header = document.createElement('div');
    header.className = 'movies-shelf-header';

    const heading = document.createElement('h2');
    heading.className = 'movies-shelf-title';
    heading.textContent = shelf.title;
    header.append(heading);

    const viewport = document.createElement('div');
    viewport.className = 'movies-shelf-viewport';

    const track = document.createElement('div');
    track.className = `movies-shelf-track${isGrid ? ' is-grid' : ''}`;

    shelf.items.forEach((m) => track.append(buildPosterCard(m)));

    viewport.append(track);
    const updateArrows = wireShelfArrows(viewport, track);

    if (shelf.hasViewAll) {
      const viewAllBtn = document.createElement('button');
      viewAllBtn.type = 'button';
      viewAllBtn.className = 'movies-view-all-btn';
      viewAllBtn.textContent = isGrid ? 'Show less' : 'View all';
      viewAllBtn.addEventListener('click', () => {
        const next = !gridExpandedShelves.has(shelf.id);
        if (next) gridExpandedShelves.add(shelf.id);
        else gridExpandedShelves.delete(shelf.id);
        track.classList.toggle('is-grid', next);
        viewAllBtn.textContent = next ? 'Show less' : 'View all';
        updateArrows();
      });
      header.append(viewAllBtn);
    }

    section.append(header, viewport);
    return section;
  }

  function buildLiveTab() {
    const section = document.createElement('section');
    section.className = 'movies-shelf';
    section.innerHTML = `
      <div class="movies-shelf-header">
        <h2 class="movies-shelf-title">Live cinema &amp; concert premieres</h2>
      </div>
    `;
    const grid = document.createElement('div');
    grid.className = 'video-grid';
    const wlSet = new Set(storage.getWatchLater());
    liveMovieStreams.forEach((v, idx) => {
      grid.append(
        createVideoCard(v, {
          index: idx,
          isWatchLater: wlSet.has(v.id),
          onToggleWatchLater: (video) => {
            const added = storage.toggleWatchLater(video.id);
            showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
            render();
          },
          onQueue: (video) => showToast(`Added "${video.title.slice(0, 32)}" to queue`),
          onOpenMenu: openStreamMenu,
        }),
      );
    });
    section.append(grid);
    return section;
  }

  function buildLibraryTab() {
    const savedIds = [...new Set([...storage.getWatchLater(), ...storage.getSavedVideos()])];
    const savedVideos = savedIds.map((id) => getVideoById(id)).filter(Boolean);

    if (savedVideos.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'movies-empty-state';
      empty.innerHTML = `
        <h2>Your Movies &amp; TV library is empty</h2>
        <p>Save films or music concert features to Watch Later while browsing to see them listed here.</p>
        <button type="button" class="yt-pill-btn primary" id="movies-browse-btn">Browse movies</button>
      `;
      empty.querySelector('#movies-browse-btn').addEventListener('click', () => {
        activeTab = 'Browse';
        render();
      });
      return empty;
    }

    const section = document.createElement('section');
    section.className = 'movies-shelf';
    section.innerHTML = `
      <div class="movies-shelf-header">
        <h2 class="movies-shelf-title">Saved titles (${savedVideos.length})</h2>
      </div>
    `;
    const grid = document.createElement('div');
    grid.className = 'video-grid';
    const wlSet = new Set(storage.getWatchLater());
    savedVideos.forEach((v, idx) => {
      grid.append(
        createVideoCard(v, {
          index: idx,
          isWatchLater: wlSet.has(v.id),
          onToggleWatchLater: (video) => {
            storage.toggleWatchLater(video.id);
            render();
          },
          onQueue: (video) => showToast(`Added "${video.title.slice(0, 32)}" to queue`),
          onOpenMenu: openStreamMenu,
        }),
      );
    });
    section.append(grid);
    return section;
  }

  function render() {
    clearInterval(heroAutoTimer);
    observers.splice(0).forEach((o) => o.disconnect());
    document.title = 'Movies & TV — YouTube';
    root.innerHTML = '';
    root.append(buildHeaderAndTabs());

    if (activeTab === 'Live') {
      root.append(buildLiveTab());
      return;
    }

    if (activeTab === 'Library') {
      root.append(buildLibraryTab());
      return;
    }

    if (!moviesHeroSlides.length && !movieShelves.length) {
      root.append(
        createEmptyStateCard({
          title: 'No movies or trailers yet',
          subtitle: 'Upload trailers or cinema videos to browse featured releases and shelves here.',
        }),
      );
      return;
    }

    root.append(
      buildHeroCarousel(),
      buildPrimetimeShelf(),
      ...movieShelves.map((shelf) => buildPosterShelf(shelf)),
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
