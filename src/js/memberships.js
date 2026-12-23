/**
 * Memberships destination view module.
 * Interactive category chips, creator tier carousels, and Members-only video shelves.
 */

import '../css/home.css';
import '../css/memberships.css';
import { icons } from './icons.js';
import {
  membershipCategories,
  popularCreators,
  upAndComingCreators,
  trendingMembersContent,
  lovedByMembersContent,
} from '../data/memberships.js';
import { createVideoCard } from '../components/videoCard.js';
import { storage } from './storage.js';
import { showToast, createEmptyStateCard } from './toast.js';

export function mount(outlet) {
  outlet.innerHTML = `
    <main id="main-content" class="main-content mem-main" tabindex="-1">
      <div id="mem-root" class="mem-root"></div>
    </main>
  `;

  const root = outlet.querySelector('#mem-root');
  const menuPopover = document.getElementById('video-menu-popover');
  const menuList = document.getElementById('video-menu-list');
  const observers = [];
  let activeCategory = 'All';

  function openVideoMenu(video, triggerBtn) {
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

  function wireHorizontalArrows(viewport, scroller) {
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'mem-shelf-arrow prev';
    prevBtn.setAttribute('aria-label', 'Scroll left');
    prevBtn.innerHTML = icons.chevronLeft;
    prevBtn.hidden = true;

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'mem-shelf-arrow next';
    nextBtn.setAttribute('aria-label', 'Scroll right');
    nextBtn.innerHTML = icons.chevronRight;
    nextBtn.hidden = true;

    const updateArrows = () => {
      const maxScroll = scroller.scrollWidth - scroller.clientWidth;
      prevBtn.hidden = scroller.scrollLeft <= 4;
      nextBtn.hidden = maxScroll <= 4 || scroller.scrollLeft >= maxScroll - 4;
    };

    prevBtn.addEventListener('click', () => {
      scroller.scrollBy({ left: -Math.max(260, scroller.clientWidth * 0.7) });
    });
    nextBtn.addEventListener('click', () => {
      scroller.scrollBy({ left: Math.max(260, scroller.clientWidth * 0.7) });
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
  }

  function openLearnMoreDialog() {
    let dialog = document.getElementById('mem-learn-dialog');
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'mem-learn-dialog';
      dialog.className = 'mem-learn-dialog';
      dialog.innerHTML = `
        <h2 class="mem-learn-title">Channel memberships</h2>
        <p class="mem-learn-copy">
          Channel memberships unlock exclusive creator videos, acoustic sessions, custom loyalty badges, and member-only live streams.
        </p>
        <div class="mem-learn-actions">
          <button type="button" class="yt-pill-btn primary" id="mem-learn-close">Got it</button>
        </div>
      `;
      document.body.append(dialog);
      dialog.querySelector('#mem-learn-close')?.addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', (e) => {
        if (e.target === dialog) dialog.close();
      });
    }
    dialog.showModal?.();
  }

  function buildHeaderAndChips() {
    const frag = document.createDocumentFragment();

    const header = document.createElement('header');
    header.className = 'mem-page-header';
    header.innerHTML = `
      <span class="mem-emblem" aria-hidden="true">${icons.moreMembershipsEmblem}</span>
      <h1 class="mem-page-title">Memberships</h1>
    `;

    const sub = document.createElement('p');
    sub.className = 'mem-subtitle';
    sub.innerHTML = 'Unlock members-only content, loyalty badges and more from creators that you love. ';
    const learnBtn = document.createElement('button');
    learnBtn.type = 'button';
    learnBtn.className = 'mem-learn-btn';
    learnBtn.textContent = 'Learn more';
    learnBtn.addEventListener('click', openLearnMoreDialog);
    sub.append(learnBtn);

    const chipsBar = document.createElement('nav');
    chipsBar.className = 'mem-chips-bar';
    chipsBar.setAttribute('aria-label', 'Membership categories');

    const chipsScroller = document.createElement('div');
    chipsScroller.className = 'mem-chips-scroller';
    chipsScroller.setAttribute('role', 'tablist');

    membershipCategories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `chip-btn${cat === activeCategory ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(cat === activeCategory));
      btn.textContent = cat;
      btn.addEventListener('click', () => {
        if (activeCategory === cat) return;
        activeCategory = cat;
        render();
      });
      chipsScroller.append(btn);
    });

    chipsBar.append(chipsScroller);
    wireHorizontalArrows(chipsBar, chipsScroller);
    frag.append(header, sub, chipsBar);
    return frag;
  }

  function filterByCat(items) {
    if (activeCategory === 'All') return items;
    const matched = items.filter((item) => item.categories?.includes(activeCategory));
    return matched.length > 0 ? matched : items;
  }

  function buildCreatorsShelf(title, creators, isFirst = false) {
    const section = document.createElement('section');
    section.className = 'mem-shelf';
    section.setAttribute('aria-label', title);

    const heading = document.createElement('h2');
    heading.className = 'mem-shelf-heading';
    heading.textContent = title;

    const viewport = document.createElement('div');
    viewport.className = 'mem-shelf-viewport';

    const track = document.createElement('div');
    track.className = 'mem-shelf-track';

    filterByCat(creators).forEach((creator, idx) => {
      const card = document.createElement('a');
      card.className = 'mem-creator-card';
      card.href = `./channel.html?c=${encodeURIComponent(creator.id)}`;
      card.innerHTML = `
        <div class="mem-creator-banner" aria-hidden="true">
          <img src="${creator.backdrop}" alt="" ${isFirst && idx === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" />
        </div>
        <div class="mem-creator-avatar-wrap">
          <img class="mem-creator-avatar" src="${creator.avatar}" alt="${creator.name}" width="72" height="72" loading="lazy" />
          <span class="mem-creator-badge" aria-hidden="true">${icons.membersBadgeSmall}</span>
        </div>
        <div class="mem-creator-body">
          <p class="mem-creator-name"></p>
          <span class="mem-creator-price">${creator.price}</span>
        </div>
      `;
      card.querySelector('.mem-creator-name').textContent = creator.name;
      track.append(card);
    });

    viewport.append(track);
    wireHorizontalArrows(viewport, track);
    section.append(heading, viewport);
    return section;
  }

  function buildVideosShelf(title, items) {
    const section = document.createElement('section');
    section.className = 'mem-shelf';
    section.setAttribute('aria-label', title);

    const heading = document.createElement('h2');
    heading.className = 'mem-shelf-heading';
    heading.textContent = title;

    const viewport = document.createElement('div');
    viewport.className = 'mem-shelf-viewport';

    const track = document.createElement('div');
    track.className = 'mem-shelf-track mem-video-track';

    const wlSet = new Set(storage.getWatchLater());
    filterByCat(items).forEach((v, idx) => {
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
          onOpenMenu: openVideoMenu,
        }),
      );
    });

    viewport.append(track);
    wireHorizontalArrows(viewport, track);
    section.append(heading, viewport);
    return section;
  }

  function render() {
    observers.splice(0).forEach((o) => o.disconnect());
    document.title = 'Memberships — YouTube';
    root.innerHTML = '';
    if (
      !popularCreators.length &&
      !upAndComingCreators.length &&
      !trendingMembersContent.length &&
      !lovedByMembersContent.length
    ) {
      root.append(
        buildHeaderAndChips(),
        createEmptyStateCard({
          title: 'No memberships yet',
          subtitle: 'Join your favourite channels to unlock members-only videos, badges, and perks here.',
        }),
      );
      return;
    }
    root.append(
      buildHeaderAndChips(),
      buildCreatorsShelf('Popular creators', popularCreators, true),
      buildVideosShelf('Trending content', trendingMembersContent),
      buildCreatorsShelf('Up and coming', upAndComingCreators, false),
      buildVideosShelf('Loved by members', lovedByMembersContent),
    );
  }

  render();

  return {
    unmount() {
      observers.splice(0).forEach((o) => o.disconnect());
      document.getElementById('mem-learn-dialog')?.close?.();
    },
  };
}
