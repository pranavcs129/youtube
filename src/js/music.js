/**
 * Music destination view module.
 * Renders featured music carousel, Music channel header & tabs,
 * stacked 4-column playlist shelves populated with our local music library,
 * and full playlist tracklist detail (?list=<id>).
 */

import '../css/music.css';
import { icons } from './icons.js';
import { getVideoById } from '../data/videos.js';
import {
  musicChannelMeta,
  heroSlideIds,
  musicShelves,
  musicPosts,
  getMusicPlaylistById,
} from '../data/music.js';
import { storage } from './storage.js';
import { showToast, createEmptyStateCard } from './toast.js';

export function mount(outlet, { params, navigate }) {
  outlet.innerHTML = `
    <main id="main-content" class="main-content music-main" tabindex="-1">
      <div id="music-root" class="music-root"></div>
    </main>
  `;

  const root = outlet.querySelector('#music-root');
  const menuPopover = document.getElementById('video-menu-popover');
  const menuList = document.getElementById('video-menu-list');
  const heroSlides = heroSlideIds.map((id) => getVideoById(id)).filter(Boolean);

  let activeListId = params?.get('list') || '';
  let activeHeroIndex = 0;
  let activeTab = 'Home';
  let heroTimer = null;
  const expandedShelves = new Set();

  function formatSlideMeta(video) {
    const channel = video.collabText
      ? `${video.channelName} ${video.collabText}`
      : video.channelName;
    const parts = [channel];
    if (video.views) parts.push(video.views);
    if (video.uploadedAt) parts.push(video.uploadedAt);
    else if (video.isMix) parts.push('Mix • Updated today');
    return parts.join(' • ');
  }

  function getPlaylistTracks(pl) {
    return (pl.trackIds || []).map((id) => getVideoById(id)).filter(Boolean);
  }

  function openPlaylistMenu(pl, triggerBtn) {
    if (!menuPopover || !menuList) return;
    const tracks = getPlaylistTracks(pl);
    const leadId = tracks[0]?.id || 'alaakaa-nightfall';

    menuList.innerHTML = '';
    const actions = [
      {
        icon: icons.playSolid,
        label: 'Play playlist',
        onSelect: () => navigate(`./watch.html?v=${encodeURIComponent(leadId)}`),
      },
      {
        icon: icons.queue,
        label: 'Add playlist to queue',
        onSelect: () => showToast(`Added "${pl.title}" (${tracks.length} songs) to queue`),
      },
      {
        icon: icons.bookmark,
        label: 'Save playlist to Watch Later',
        onSelect: () => {
          tracks.forEach((t) => {
            if (!storage.getWatchLater().includes(t.id)) storage.toggleWatchLater(t.id);
          });
          showToast(`Saved ${tracks.length} tracks from "${pl.title}"`);
        },
      },
      {
        icon: icons.share,
        label: 'Share',
        onSelect: () => showToast(`Playlist link copied: music.html?list=${pl.id}`),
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

  function createPlaylistCard(pl, isHiddenExtra) {
    const tracks = getPlaylistTracks(pl);
    const leadId = tracks[0]?.id || 'alaakaa-nightfall';
    const count = tracks.length;

    const card = document.createElement('article');
    card.className = `music-pl-card${isHiddenExtra ? ' is-hidden-extra' : ''}`;

    const thumbLink = document.createElement('a');
    thumbLink.className = 'music-pl-thumb-stack';
    thumbLink.href = `./watch.html?v=${encodeURIComponent(leadId)}`;
    thumbLink.setAttribute('aria-label', `${pl.title} playlist (${count} songs)`);

    const coverBox = document.createElement('div');
    coverBox.className = 'music-pl-cover-box';

    const img = document.createElement('img');
    img.className = 'music-pl-cover-bg';
    img.src = pl.cover;
    img.alt = '';
    img.loading = 'lazy';

    const cornerDot = document.createElement('span');
    cornerDot.className = 'music-pl-corner-dot';
    cornerDot.setAttribute('aria-hidden', 'true');
    cornerDot.innerHTML = icons.musicNoteSmall;

    const countBadge = document.createElement('span');
    countBadge.className = 'music-pl-count-badge';
    countBadge.innerHTML = `${icons.musicNoteSmall}<span>${count} ${count === 1 ? 'song' : 'songs'}</span>`;

    coverBox.append(img, cornerDot, countBadge);
    thumbLink.append(coverBox);

    const meta = document.createElement('div');
    meta.className = 'music-pl-meta';

    const titleRow = document.createElement('div');
    titleRow.className = 'music-pl-title-row';

    const titleLink = document.createElement('a');
    titleLink.className = 'music-pl-title';
    titleLink.href = `./watch.html?v=${encodeURIComponent(leadId)}`;
    titleLink.textContent = pl.title;

    const menuBtn = document.createElement('button');
    menuBtn.type = 'button';
    menuBtn.className = 'music-pl-menu-btn';
    menuBtn.setAttribute('aria-label', `More actions for ${pl.title}`);
    menuBtn.innerHTML = icons.moreDots;
    menuBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openPlaylistMenu(pl, menuBtn);
    });

    titleRow.append(titleLink, menuBtn);

    const authorLine = document.createElement('span');
    authorLine.className = 'music-pl-subline music-pl-author-row';
    authorLine.innerHTML = '<span></span><span>Playlist</span>';
    authorLine.firstElementChild.textContent = pl.author;

    const updatedLine = document.createElement('span');
    updatedLine.className = 'music-pl-subline';
    updatedLine.textContent = pl.updated;

    const viewFull = document.createElement('a');
    viewFull.className = 'music-pl-view-link';
    viewFull.href = `./music.html?list=${encodeURIComponent(pl.id)}`;
    viewFull.textContent = 'View full playlist';

    meta.append(titleRow, authorLine, updatedLine, viewFull);
    card.append(thumbLink, meta);
    return card;
  }

  function restartHeroTimer(updateSlide) {
    clearInterval(heroTimer);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    heroTimer = window.setInterval(() => {
      const heroEl = root.querySelector('.music-hero');
      if (heroEl && (heroEl.matches(':hover') || heroEl.contains(document.activeElement))) return;
      updateSlide(activeHeroIndex + 1);
    }, 6000);
  }

  function renderHeroSection() {
    if (heroSlides.length === 0) return document.createElement('div');
    const activeSlide = heroSlides[activeHeroIndex];

    const hero = document.createElement('section');
    hero.className = 'music-hero';
    hero.setAttribute('aria-label', 'Featured music');

    const backdrop = document.createElement('div');
    backdrop.className = 'music-hero-backdrop';
    const backdropImg = document.createElement('img');
    backdropImg.src = activeSlide.thumbnail;
    backdropImg.alt = '';
    backdropImg.fetchPriority = 'high';
    backdrop.append(backdropImg);

    const scrim = document.createElement('div');
    scrim.className = 'music-hero-scrim';

    const inner = document.createElement('div');
    inner.className = 'music-hero-inner';

    const copy = document.createElement('div');
    copy.className = 'music-hero-copy';

    const metaP = document.createElement('p');
    metaP.className = 'music-hero-meta';
    metaP.textContent = formatSlideMeta(activeSlide);

    const titleLink = document.createElement('a');
    titleLink.className = 'music-hero-title-link';
    titleLink.href = `./watch.html?v=${encodeURIComponent(activeSlide.id)}`;
    const h2 = document.createElement('h2');
    h2.className = 'music-hero-title';
    h2.textContent = activeSlide.title;
    titleLink.append(h2);

    const thumbsRow = document.createElement('div');
    thumbsRow.className = 'music-hero-thumbs';
    thumbsRow.setAttribute('role', 'tablist');
    thumbsRow.setAttribute('aria-label', 'Featured music slides');

    const updateSlide = (nextIdx) => {
      activeHeroIndex = (nextIdx + heroSlides.length) % heroSlides.length;
      const nextSlide = heroSlides[activeHeroIndex];
      backdropImg.src = nextSlide.thumbnail;
      metaP.textContent = formatSlideMeta(nextSlide);
      h2.textContent = nextSlide.title;
      titleLink.href = `./watch.html?v=${encodeURIComponent(nextSlide.id)}`;

      thumbsRow.querySelectorAll('.music-hero-thumb-btn').forEach((btn, idx) => {
        const isCurr = idx === activeHeroIndex;
        btn.classList.toggle('is-active', isCurr);
        btn.setAttribute('aria-selected', String(isCurr));
        if (isCurr) {
          const fill = btn.querySelector('.music-hero-thumb-fill');
          if (fill) {
            fill.style.animation = 'none';
            void fill.offsetWidth;
            fill.style.animation = '';
          }
        }
      });
    };

    heroSlides.forEach((slide, idx) => {
      const isCurr = idx === activeHeroIndex;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `music-hero-thumb-btn${isCurr ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(isCurr));
      btn.setAttribute('aria-label', slide.title);

      const frame = document.createElement('span');
      frame.className = 'music-hero-thumb-frame';
      const thumbImg = document.createElement('img');
      thumbImg.src = slide.thumbnail;
      thumbImg.alt = '';
      frame.append(thumbImg);

      const prog = document.createElement('span');
      prog.className = 'music-hero-thumb-progress';
      const fill = document.createElement('span');
      fill.className = 'music-hero-thumb-fill';
      prog.append(fill);

      btn.append(frame, prog);
      btn.addEventListener('click', () => {
        updateSlide(idx);
        restartHeroTimer(updateSlide);
      });
      thumbsRow.append(btn);
    });

    copy.append(metaP, titleLink, thumbsRow);
    inner.append(copy);
    hero.append(backdrop, scrim, inner);

    restartHeroTimer(updateSlide);
    return hero;
  }

  function renderChannelHeaderAndTabs() {
    const wrap = document.createElement('div');
    wrap.className = 'music-container';

    const isSub = storage.isSubscribed(musicChannelMeta.id);

    const header = document.createElement('section');
    header.className = 'music-channel-header';
    header.setAttribute('aria-label', 'Music channel');

    const left = document.createElement('div');
    left.className = 'music-channel-left';
    left.innerHTML = `
      <span class="music-channel-emblem" aria-hidden="true">${icons.musicEmblemNote}</span>
      <div>
        <h1 class="music-channel-title">${musicChannelMeta.name}</h1>
        <p class="music-channel-subs">${musicChannelMeta.subscribersBase}</p>
      </div>
    `;

    const subBtn = document.createElement('button');
    subBtn.type = 'button';
    subBtn.className = `yt-pill-btn music-sub-btn ${isSub ? 'secondary' : 'primary'}`;
    subBtn.textContent = isSub ? 'Subscribed' : 'Subscribe';
    subBtn.addEventListener('click', () => {
      const added = storage.toggleSubscribe(musicChannelMeta.id);
      subBtn.className = `yt-pill-btn music-sub-btn ${added ? 'secondary' : 'primary'}`;
      subBtn.textContent = added ? 'Subscribed' : 'Subscribe';
      showToast(added ? 'Subscribed to Music' : 'Unsubscribed from Music');
    });

    header.append(left, subBtn);

    const tabsBar = document.createElement('nav');
    tabsBar.className = 'music-tabs-bar';
    tabsBar.setAttribute('aria-label', 'Music sections');

    const tabsList = document.createElement('div');
    tabsList.className = 'music-tabs-list';
    tabsList.setAttribute('role', 'tablist');

    ['Home', 'Posts'].forEach((tab) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `music-tab-btn${tab === activeTab ? ' is-active' : ''}`;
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
    wrap.append(header, tabsBar);
    return wrap;
  }

  function renderShelves() {
    const container = document.createElement('div');
    container.className = 'music-container';

    musicShelves.forEach((shelf) => {
      const section = document.createElement('section');
      section.className = 'music-shelf';
      section.setAttribute('aria-label', shelf.title);

      const heading = document.createElement('h2');
      heading.className = 'music-shelf-heading';
      heading.textContent = shelf.title;

      const grid = document.createElement('div');
      grid.className = 'music-playlist-grid';

      const isExpanded = expandedShelves.has(shelf.id);
      shelf.playlists.forEach((pl, idx) => {
        grid.append(createPlaylistCard(pl, idx >= 4 && !isExpanded));
      });

      section.append(heading, grid);

      if (shelf.playlists.length > 4) {
        const moreWrap = document.createElement('div');
        moreWrap.className = 'music-shelf-more-wrap';

        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'music-shelf-more-btn';
        moreBtn.setAttribute('aria-expanded', String(isExpanded));
        moreBtn.innerHTML = `<span>${isExpanded ? 'Show less' : 'Show more'}</span>${icons.chevronDown}`;
        moreBtn.addEventListener('click', () => {
          const nextExpanded = !expandedShelves.has(shelf.id);
          if (nextExpanded) expandedShelves.add(shelf.id);
          else expandedShelves.delete(shelf.id);
          moreBtn.setAttribute('aria-expanded', String(nextExpanded));
          moreBtn.querySelector('span').textContent = nextExpanded ? 'Show less' : 'Show more';
          grid.querySelectorAll('.music-pl-card').forEach((cardEl, idx) => {
            cardEl.classList.toggle('is-hidden-extra', idx >= 4 && !nextExpanded);
          });
        });

        moreWrap.append(moreBtn);
        section.append(moreWrap);
      }

      container.append(section);
    });

    return container;
  }

  function renderPosts() {
    const container = document.createElement('div');
    container.className = 'music-container';

    const list = document.createElement('div');
    list.className = 'music-posts-list';

    musicPosts.forEach((post) => {
      const v = getVideoById(post.videoId);
      if (!v) return;
      const card = document.createElement('article');
      card.className = 'music-post-card';
      card.innerHTML = `
        <div class="music-post-head">
          <span class="music-post-avatar" aria-hidden="true">${icons.musicEmblemNote}</span>
          <div>
            <span class="music-post-author">${post.author}</span>
            <span class="music-post-time">${post.time}</span>
          </div>
        </div>
        <p class="music-post-text"></p>
        <a class="music-post-embed" href="./watch.html?v=${encodeURIComponent(v.id)}">
          <img src="${v.thumbnail}" alt="" loading="lazy" />
          <div>
            <div class="music-post-embed-title"></div>
            <div class="music-post-embed-meta">${v.channelName} • ${v.views || 'Mix'}</div>
          </div>
        </a>
      `;
      card.querySelector('.music-post-text').textContent = post.text;
      card.querySelector('.music-post-embed-title').textContent = v.title;
      list.append(card);
    });

    container.append(list);
    return container;
  }

  function renderPlaylistDetail(playlist) {
    document.title = `${playlist.title} — Music — YouTube`;
    const tracks = getPlaylistTracks(playlist);
    const leadId = tracks[0]?.id || 'alaakaa-nightfall';

    root.innerHTML = '';
    const detail = document.createElement('section');
    detail.className = 'music-playlist-detail';

    const panel = document.createElement('aside');
    panel.className = 'music-pl-panel';
    panel.innerHTML = `
      <a class="music-pl-back" href="./music.html">${icons.arrowBack}<span>Back to Music</span></a>
      <img class="music-pl-panel-cover" src="${playlist.cover}" alt="" />
      <h1 class="music-pl-panel-title"></h1>
      <p class="music-pl-panel-meta">${playlist.author} • ${tracks.length} songs • ${playlist.updated}</p>
      <div class="music-pl-panel-actions">
        <a class="yt-pill-btn primary" href="./watch.html?v=${encodeURIComponent(leadId)}">Play all</a>
      </div>
    `;
    panel.querySelector('.music-pl-panel-title').textContent = playlist.title;

    const trackList = document.createElement('div');
    trackList.className = 'music-track-list';
    tracks.forEach((track, idx) => {
      const row = document.createElement('a');
      row.className = 'music-track-row';
      row.href = `./watch.html?v=${encodeURIComponent(track.id)}`;
      row.innerHTML = `
        <span class="music-track-index">${idx + 1}</span>
        <img class="music-track-thumb" src="${track.thumbnail}" alt="" loading="lazy" />
        <div class="music-track-info">
          <div class="music-track-title"></div>
          <div class="music-track-sub"></div>
        </div>
        <span class="music-track-duration">${track.duration || 'Mix'}</span>
      `;
      row.querySelector('.music-track-title').textContent = track.title;
      row.querySelector('.music-track-sub').textContent = track.channelName || 'YouTube Music';
      trackList.append(row);
    });

    detail.append(panel, trackList);
    root.append(detail);
  }

  function render() {
    clearInterval(heroTimer);
    if (activeListId) {
      const playlist = getMusicPlaylistById(activeListId);
      if (playlist) {
        renderPlaylistDetail(playlist);
        return;
      }
    }

    document.title = 'Music — YouTube';
    root.innerHTML = '';
    if (!musicShelves.length && activeTab !== 'Posts') {
      root.append(
        renderChannelHeaderAndTabs(),
        createEmptyStateCard({
          title: 'No music videos yet',
          subtitle: 'Upload music videos or songs to see curated mixes and playlists here.',
        }),
      );
      return;
    }
    root.append(
      renderHeroSection(),
      renderChannelHeaderAndTabs(),
      activeTab === 'Posts' ? renderPosts() : renderShelves(),
    );
  }

  render();

  return {
    update({ params: nextParams }) {
      activeListId = nextParams?.get('list') || '';
      render();
      return true;
    },
    unmount() {
      clearInterval(heroTimer);
    },
  };
}
