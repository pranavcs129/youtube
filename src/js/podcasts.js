/**
 * Podcasts destination view module.
 * Renders emblem header, 5-column square show shelves, 3-column Live now shelf,
 * "Show more" / "Show all" controls, and episode list detail (?list=<id>).
 */

import '../css/home.css';
import '../css/podcasts.css';
import { icons } from './icons.js';
import { getVideoById } from '../data/videos.js';
import { createEmptyStateCard } from './toast.js';
import {
  podcastShowShelves,
  livePodcastVideos,
  getPodcastShowById,
} from '../data/podcasts.js';
import { createVideoCard } from '../components/videoCard.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';

export function mount(outlet, { params, navigate }) {
  outlet.innerHTML = `
    <main id="main-content" class="main-content podcasts-main" tabindex="-1">
      <div id="podcasts-root" class="podcasts-root"></div>
    </main>
  `;

  const root = outlet.querySelector('#podcasts-root');
  const menuPopover = document.getElementById('video-menu-popover');
  const menuList = document.getElementById('video-menu-list');

  let activeShowId = params?.get('list') || '';
  const expandedShelves = new Set();

  function openContextMenu(actions, triggerBtn) {
    if (!menuPopover || !menuList) return;
    menuList.innerHTML = '';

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

  function openShowMenu(show, triggerBtn) {
    const leadId = show.episodeIds?.[0] || 'midnight-terrace-unplugged';
    openContextMenu(
      [
        {
          icon: icons.playSolid,
          label: 'Play podcast',
          onSelect: () => navigate(`./watch.html?v=${encodeURIComponent(leadId)}`),
        },
        {
          icon: icons.queue,
          label: 'Add episodes to queue',
          onSelect: () =>
            showToast(`Added "${show.title.slice(0, 30)}" (${show.episodesCount} episodes) to queue`),
        },
        {
          icon: icons.bookmark,
          label: 'Save podcast to Watch Later',
          onSelect: () => {
            (show.episodeIds || []).forEach((id) => {
              if (!storage.getWatchLater().includes(id)) storage.toggleWatchLater(id);
            });
            showToast(`Saved "${show.title}" to Watch Later`);
          },
        },
        {
          icon: icons.share,
          label: 'Share',
          onSelect: () => showToast(`Podcast link copied: podcasts.html?list=${show.id}`),
        },
      ],
      triggerBtn,
    );
  }

  function openLivePodcastMenu(video, triggerBtn) {
    const inWL = storage.getWatchLater().includes(video.id);
    openContextMenu(
      [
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
      ],
      triggerBtn,
    );
  }

  function buildPageHeader() {
    const header = document.createElement('header');
    header.className = 'podcasts-page-header';
    header.innerHTML = `
      <span class="podcasts-emblem" aria-hidden="true">${icons.morePodcastsEmblem}</span>
      <h1 class="podcasts-page-title">Podcasts</h1>
    `;
    return header;
  }

  function createShowCard(show, isHiddenExtra, isFirstShelfFirstCard) {
    const leadId = show.episodeIds?.[0] || 'midnight-terrace-unplugged';
    const card = document.createElement('article');
    card.className = `pod-show-card${isHiddenExtra ? ' is-hidden-extra' : ''}`;

    const stackLink = document.createElement('a');
    stackLink.className = 'pod-show-stack';
    stackLink.href = `./podcasts.html?list=${encodeURIComponent(show.id)}`;
    stackLink.setAttribute('aria-label', `${show.title} (${show.episodesCount} episodes)`);

    const cover = document.createElement('div');
    cover.className = 'pod-show-cover';

    const img = document.createElement('img');
    img.src = show.cover;
    img.alt = '';
    img.decoding = 'async';
    if (isFirstShelfFirstCard) {
      img.fetchPriority = 'high';
    } else {
      img.loading = 'lazy';
    }

    const badge = document.createElement('span');
    badge.className = 'pod-episodes-badge';
    badge.innerHTML = `${icons.podcastEpisodeSmall}<span>${show.episodesCount} episodes</span>`;

    cover.append(img, badge);
    stackLink.append(cover);

    const meta = document.createElement('div');
    meta.className = 'pod-show-meta';

    const titleRow = document.createElement('div');
    titleRow.className = 'pod-show-title-row';

    const titleLink = document.createElement('a');
    titleLink.className = 'pod-show-title';
    titleLink.href = `./watch.html?v=${encodeURIComponent(leadId)}`;
    titleLink.textContent = show.title;

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'pod-show-menu-btn';
    menuBtn.setAttribute('aria-label', `More actions for ${show.title}`);
    menuBtn.innerHTML = icons.moreDots;
    menuBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openShowMenu(show, menuBtn);
    });

    titleRow.append(titleLink, menuBtn);

    const hostLine = document.createElement('div');
    hostLine.className = 'pod-show-host';
    const hostName = document.createElement('span');
    hostName.className = 'pod-show-host-name';
    hostName.textContent = show.host;
    hostLine.append(hostName);

    if (show.verified) {
      const ver = document.createElement('span');
      ver.className = 'channel-verified';
      ver.setAttribute('aria-label', 'Verified');
      ver.innerHTML = icons.verified;
      hostLine.append(ver);
    }

    const updated = document.createElement('span');
    updated.className = 'pod-show-updated';
    updated.textContent = show.updated;

    const viewFull = document.createElement('a');
    viewFull.className = 'pod-view-full-link';
    viewFull.href = `./podcasts.html?list=${encodeURIComponent(show.id)}`;
    viewFull.textContent = 'View full podcast';

    meta.append(titleRow, hostLine, updated, viewFull);
    card.append(stackLink, meta);
    return card;
  }

  function buildShowShelf(shelf, shelfIndex) {
    const section = document.createElement('section');
    section.className = 'pod-shelf';
    section.setAttribute('aria-label', shelf.title);

    const isExpanded = expandedShelves.has(shelf.id);

    const header = document.createElement('div');
    header.className = 'pod-shelf-header';

    const heading = document.createElement('h2');
    heading.className = 'pod-shelf-title';
    heading.textContent = shelf.title;
    header.append(heading);

    const syncExpand = (next) => {
      if (next) expandedShelves.add(shelf.id);
      else expandedShelves.delete(shelf.id);
      grid.querySelectorAll('.pod-show-card').forEach((cardEl, idx) => {
        cardEl.classList.toggle('is-hidden-extra', idx >= 5 && !next);
      });
      const moreBtn = section.querySelector('.pod-shelf-more-btn');
      if (moreBtn) {
        moreBtn.setAttribute('aria-expanded', String(next));
        moreBtn.querySelector('span').textContent = next ? 'Show less' : 'Show more';
      }
      const showAll = header.querySelector('.pod-show-all-btn');
      if (showAll) showAll.textContent = next ? 'Show less' : 'Show all';
    };

    if (shelf.hasShowAll) {
      const showAllBtn = document.createElement('button');
      showAllBtn.type = 'button';
      showAllBtn.className = 'pod-show-all-btn';
      showAllBtn.textContent = isExpanded ? 'Show less' : 'Show all';
      showAllBtn.addEventListener('click', () => syncExpand(!expandedShelves.has(shelf.id)));
      header.append(showAllBtn);
    }

    const grid = document.createElement('div');
    grid.className = 'pod-shows-grid';

    shelf.shows.forEach((show, idx) => {
      grid.append(createShowCard(show, idx >= 5 && !isExpanded, shelfIndex === 0 && idx === 0));
    });

    section.append(header, grid);

    if (shelf.shows.length > 5) {
      const moreWrap = document.createElement('div');
      moreWrap.className = 'pod-shelf-more-wrap';

      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'pod-shelf-more-btn';
      moreBtn.setAttribute('aria-expanded', String(isExpanded));
      moreBtn.innerHTML = `<span>${isExpanded ? 'Show less' : 'Show more'}</span>${icons.chevronDown}`;
      moreBtn.addEventListener('click', () => syncExpand(!expandedShelves.has(shelf.id)));

      moreWrap.append(moreBtn);
      section.append(moreWrap);
    }

    return section;
  }

  function buildLiveNowShelf() {
    const section = document.createElement('section');
    section.className = 'pod-shelf';
    section.setAttribute('aria-label', 'Live now');

    const isExpanded = expandedShelves.has('pod-live-now');
    const header = document.createElement('div');
    header.className = 'pod-shelf-header';
    header.innerHTML = '<h2 class="pod-shelf-title">Live now</h2>';

    const grid = document.createElement('div');
    grid.className = 'video-grid pod-live-grid';

    const wlSet = new Set(storage.getWatchLater());
    livePodcastVideos.forEach((video, idx) => {
      const card = createVideoCard(video, {
        index: idx + 6,
        isWatchLater: wlSet.has(video.id),
        onToggleWatchLater: (v) => {
          const added = storage.toggleWatchLater(v.id);
          showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
          render();
        },
        onQueue: (v) => showToast(`Added "${v.title.slice(0, 32)}" to queue`),
        onOpenMenu: openLivePodcastMenu,
      });
      if (idx >= 3 && !isExpanded) {
        card.classList.add('is-hidden-extra');
      }
      grid.append(card);
    });

    section.append(header, grid);

    if (livePodcastVideos.length > 3) {
      const moreWrap = document.createElement('div');
      moreWrap.className = 'pod-shelf-more-wrap';

      const moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'pod-shelf-more-btn';
      moreBtn.setAttribute('aria-expanded', String(isExpanded));
      moreBtn.innerHTML = `<span>${isExpanded ? 'Show less' : 'Show more'}</span>${icons.chevronDown}`;
      moreBtn.addEventListener('click', () => {
        const next = !expandedShelves.has('pod-live-now');
        if (next) expandedShelves.add('pod-live-now');
        else expandedShelves.delete('pod-live-now');
        grid.querySelectorAll('.video-card').forEach((cardEl, idx) => {
          cardEl.classList.toggle('is-hidden-extra', idx >= 3 && !next);
        });
        moreBtn.setAttribute('aria-expanded', String(next));
        moreBtn.querySelector('span').textContent = next ? 'Show less' : 'Show more';
      });

      moreWrap.append(moreBtn);
      section.append(moreWrap);
    }

    return section;
  }

  function renderShowDetail(show) {
    document.title = `${show.title} — Podcasts — YouTube`;
    const episodes = (show.episodeIds || []).map((id) => getVideoById(id)).filter(Boolean);
    const leadId = episodes[0]?.id || 'midnight-terrace-unplugged';

    root.innerHTML = '';
    const layout = document.createElement('section');
    layout.className = 'pod-detail-layout';

    const panel = document.createElement('aside');
    panel.className = 'pod-detail-panel';
    panel.innerHTML = `
      <a class="pod-detail-back" href="./podcasts.html">${icons.arrowBack}<span>Back to Podcasts</span></a>
      <img class="pod-detail-cover" src="${show.cover}" alt="" fetchpriority="high" />
      <h1 class="pod-detail-title"></h1>
      <p class="pod-detail-meta">${show.host} • ${show.episodesCount} episodes • ${show.updated}</p>
      <a class="yt-pill-btn primary" href="./watch.html?v=${encodeURIComponent(leadId)}">Play all</a>
    `;
    panel.querySelector('.pod-detail-title').textContent = show.title;

    const list = document.createElement('div');
    list.className = 'pod-episodes-list';
    episodes.forEach((ep, idx) => {
      const row = document.createElement('a');
      row.className = 'pod-episode-row';
      row.href = `./watch.html?v=${encodeURIComponent(ep.id)}`;
      row.innerHTML = `
        <span class="pod-ep-idx">${idx + 1}</span>
        <img class="pod-ep-thumb" src="${ep.thumbnail}" alt="" loading="lazy" />
        <div class="pod-ep-info">
          <div class="pod-ep-title"></div>
          <div class="pod-ep-sub"></div>
        </div>
        <span class="pod-ep-dur">${ep.duration || 'Mix'}</span>
      `;
      row.querySelector('.pod-ep-title').textContent = ep.title;
      row.querySelector('.pod-ep-sub').textContent = ep.channelName || show.host;
      list.append(row);
    });

    layout.append(panel, list);
    root.append(layout);
  }

  function render() {
    if (activeShowId) {
      const show = getPodcastShowById(activeShowId);
      if (show) {
        renderShowDetail(show);
        return;
      }
    }

    document.title = 'Podcasts — YouTube';
    root.innerHTML = '';
    if (!podcastShowShelves.length) {
      root.append(
        buildPageHeader(),
        createEmptyStateCard({
          title: 'No podcasts available yet',
          subtitle: 'Upload or explore podcast episodes to build your shows and playlists here.',
        }),
      );
      return;
    }
    root.append(
      buildPageHeader(),
      buildShowShelf(podcastShowShelves[0], 0),
      buildShowShelf(podcastShowShelves[1], 1),
      buildLiveNowShelf(),
      buildShowShelf(podcastShowShelves[2], 2),
      buildShowShelf(podcastShowShelves[3], 3),
    );
  }

  render();

  return {
    update({ params: nextParams }) {
      activeShowId = nextParams?.get('list') || '';
      render();
      return true;
    },
    unmount() {},
  };
}
