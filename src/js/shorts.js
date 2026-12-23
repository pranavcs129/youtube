/**
 * Shorts Viewer view module — Reference-Matched Scroll-Snap Vertical Feed
 * Uses AbortController so global keydown listeners clean up on unmount.
 */

import '../css/shorts.css';
import { icons } from './icons.js';
import { shorts } from '../data/videos.js';
import { getAccountById } from '../data/channels.js';
import { storage } from './storage.js';
import { showToast, createEmptyStateCard } from './toast.js';

const BASE_COMMENTS = [
  { author: '@viewerone', time: '3 hr ago', text: 'That sound transition fits the clip so cleanly!' },
  { author: '@uistudy', time: '1 day ago', text: 'Scrolling smoothly between Shorts feels just like desktop.' },
];

export function mount(outlet, { params }) {
  const ac = new AbortController();
  const { signal } = ac;

  document.body.classList.add('shorts-page');
  outlet.innerHTML = `
    <main id="shorts-main" class="main-content shorts-main" tabindex="-1">
      <div id="shorts-feed" class="shorts-feed" role="feed" aria-label="Shorts feed"></div>
      <div class="shorts-nav-arrows">
        <button type="button" id="short-prev" class="shorts-nav-btn" aria-label="Previous Short" hidden></button>
        <button type="button" id="short-next" class="shorts-nav-btn" aria-label="Next Short"></button>
      </div>
    </main>
    <div id="shorts-menu-popover" class="yt-menu-popover shorts-more-popover" popover="auto">
      <div id="shorts-menu-list" class="shorts-more-list"></div>
    </div>
  `;

  const feedEl = outlet.querySelector('#shorts-feed');
  const prevBtn = outlet.querySelector('#short-prev');
  const nextBtn = outlet.querySelector('#short-next');

  if (!shorts.length) {
    feedEl.append(
      createEmptyStateCard({
        title: 'No Shorts yet',
        subtitle: 'Upload a Short to start watching vertical videos here.',
      }),
    );
    prevBtn.hidden = true;
    nextBtn.hidden = true;
    return {
      unmount() {
        document.body.classList.remove('shorts-page');
      },
    };
  }
  const menuPopover = outlet.querySelector('#shorts-menu-popover');
  const menuList = outlet.querySelector('#shorts-menu-list');

  prevBtn.innerHTML = icons.arrowUp;
  nextBtn.innerHTML = icons.arrowDown;

  const startId = params?.get('s');
  let activeIndex = Math.max(0, shorts.findIndex((s) => s.id === startId));
  let isPlaying = true;
  let isMuted = false;
  let ambientMode = true;
  let captionsLang = 'Off';
  let playbackSpeed = 'Normal';
  let sidePanelMode = null;

  function updateNavButtons() {
    prevBtn.hidden = activeIndex <= 0;
    nextBtn.hidden = activeIndex >= shorts.length - 1;
  }

  function syncActiveShortUrl(idx) {
    const s = shorts[idx];
    if (!s) return;
    const url = new URL(window.location.href);
    url.searchParams.set('s', s.id);
    window.history.replaceState(window.history.state, '', url);
    document.title = `${s.title} — YouTube Shorts`;
  }

  function openMoreMenu(short, slideWrap, triggerBtn) {
    if (!menuPopover || !menuList) return;

    const renderMainMenu = () => {
      menuList.innerHTML = '';

      const addRow = (iconHtml, label, rightHtml, onClick) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shorts-menu-row';
        btn.innerHTML = `
          <span class="shorts-menu-row-left">${iconHtml}<span></span></span>
          ${rightHtml ? `<span class="shorts-menu-row-right">${rightHtml}</span>` : ''}
        `;
        btn.querySelector('.shorts-menu-row-left span:last-child').textContent = label;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          onClick();
        });
        menuList.append(btn);
      };

      addRow(icons.shortsDescription, 'Description', '', () => {
        menuPopover.hidePopover?.();
        sidePanelMode = sidePanelMode === 'description' ? null : 'description';
        renderAllSlides(false);
      });

      addRow(
        icons.psAmbientMode,
        'Ambient mode',
        `<span class="shorts-switch-pill${ambientMode ? ' is-on' : ''}"></span>`,
        () => {
          ambientMode = !ambientMode;
          outlet.querySelectorAll('.short-player').forEach((p) => {
            p.classList.toggle('has-ambient', ambientMode);
          });
          renderMainMenu();
        },
      );

      addRow(
        icons.psSubtitles,
        'Captions',
        `<span>${captionsLang}</span>${icons.psChevronRight}`,
        () => renderCaptionsSubmenu(),
      );

      addRow(icons.fullscreenDiag, 'Full screen', '', () => {
        menuPopover.hidePopover?.();
        if (document.fullscreenElement) {
          document.exitFullscreen?.();
        } else {
          slideWrap.requestFullscreen?.().catch(() => {
            showToast('Fullscreen requires user gesture');
          });
        }
      });

      addRow(
        icons.psSpeed,
        'Playback speed',
        `<span>${playbackSpeed}</span>${icons.psChevronRight}`,
        () => renderSpeedSubmenu(),
      );

      addRow(icons.notInterested, 'Not interested', '', () => {
        menuPopover.hidePopover?.();
        showToast('Got it — showing fewer Shorts like this');
        stepSlide(1);
      });

      addRow(icons.dontRecommend, "Don't recommend this channel", '', () => {
        menuPopover.hidePopover?.();
        showToast(`Muted recommendations from ${short.channelHandle || '@creator'}`);
        stepSlide(1);
      });

      addRow(icons.flag, 'Report', '', () => {
        menuPopover.hidePopover?.();
        showToast('Report submitted');
      });

      addRow(icons.feedback, 'Send feedback', '', () => {
        menuPopover.hidePopover?.();
        showToast('Feedback is currently unavailable');
      });
    };

    const renderCaptionsSubmenu = () => {
      menuList.innerHTML = `
        <div class="shorts-submenu-head">
          <button type="button" class="shorts-submenu-back" aria-label="Back">${icons.arrowBack}</button>
          <strong>Captions</strong>
        </div>
      `;
      menuList.querySelector('.shorts-submenu-back').addEventListener('click', (e) => {
        e.stopPropagation();
        renderMainMenu();
      });
      ['Off', 'English (auto-generated)'].forEach((opt) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shorts-menu-row';
        btn.innerHTML = `
          <span class="shorts-menu-row-left">${opt === captionsLang ? icons.check : '<span style="width:20px;display:inline-block"></span>'}<span>${opt}</span></span>
        `;
        btn.addEventListener('click', () => {
          captionsLang = opt;
          menuPopover.hidePopover?.();
          renderAllSlides(false);
          showToast(`Captions: ${opt}`);
        });
        menuList.append(btn);
      });
    };

    const renderSpeedSubmenu = () => {
      menuList.innerHTML = `
        <div class="shorts-submenu-head">
          <button type="button" class="shorts-submenu-back" aria-label="Back">${icons.arrowBack}</button>
          <strong>Playback speed</strong>
        </div>
      `;
      menuList.querySelector('.shorts-submenu-back').addEventListener('click', (e) => {
        e.stopPropagation();
        renderMainMenu();
      });
      ['0.5x', '0.75x', 'Normal', '1.25x', '1.5x', '2x'].forEach((spd) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shorts-menu-row';
        btn.innerHTML = `
          <span class="shorts-menu-row-left">${spd === playbackSpeed ? icons.check : '<span style="width:20px;display:inline-block"></span>'}<span>${spd}</span></span>
        `;
        btn.addEventListener('click', () => {
          playbackSpeed = spd;
          menuPopover.hidePopover?.();
          showToast(`Playback speed: ${spd}`);
        });
        menuList.append(btn);
      });
    };

    renderMainMenu();

    if (typeof menuPopover.showPopover === 'function') {
      menuPopover.showPopover();
      const rect = triggerBtn.getBoundingClientRect();
      const popRect = menuPopover.getBoundingClientRect();
      const left = Math.min(Math.max(12, rect.right - 20), window.innerWidth - popRect.width - 12);
      const top = Math.min(rect.bottom + 8, window.innerHeight - popRect.height - 12);
      menuPopover.style.left = `${left}px`;
      menuPopover.style.top = `${top}px`;
    }
  }

  function buildSlideElement(s, idx) {
    const liked = storage.isLiked(s.id);
    const saved = storage.getWatchLater().includes(s.id);
    const channelId = s.channelId || 'shorts-creator';
    const sub = storage.isSubscribed(channelId);
    const userComments = storage.getCommentsForVideo(s.id);
    const allComments = [...userComments, ...BASE_COMMENTS];
    const commentsTotal = (s.commentsBase || 90) + allComments.length;
    const showDrawer = idx === activeIndex && sidePanelMode !== null;

    const slide = document.createElement('article');
    slide.className = 'short-slide';
    slide.dataset.index = String(idx);
    slide.dataset.shortId = s.id;

    const imgPriority = idx === activeIndex ? 'fetchpriority="high"' : 'loading="lazy"';

    slide.innerHTML = `
      <div class="shorts-stage">
        <div class="shorts-player-wrap">
          <div class="short-player${ambientMode ? ' has-ambient' : ''}" role="region" aria-label="Short player ${idx + 1}">
            ${s.thumbnail ? `<img class="short-player-img" src="${s.thumbnail}" alt="${s.title}" ${imgPriority} decoding="async" />` : ''}
            <div class="short-top-controls">
              <div class="short-top-group">
                <button type="button" data-play class="short-top-btn" aria-label="${isPlaying ? 'Pause' : 'Play'}">${isPlaying ? icons.pauseSolid : icons.playSolid}</button>
                <button type="button" data-mute class="short-top-btn" aria-label="${isMuted ? 'Unmute' : 'Mute'}">${isMuted ? icons.volumeMute : icons.volumeHigh}</button>
              </div>
              <div class="short-top-group">
                <button type="button" data-ask class="short-top-btn" aria-label="Ask about this Short">${icons.watchSparkleFilled}</button>
                <button type="button" data-more class="short-top-btn" aria-label="More options">${icons.moreDots}</button>
              </div>
            </div>

            <div>
              ${captionsLang !== 'Off' ? `<div class="short-captions-overlay">${s.title}</div>` : ''}
              <div class="short-overlay-info">
                <div class="short-channel-row">
                  <img class="short-channel-avatar" src="${s.avatar || './assets/avatars/ch-tala.svg'}" alt="" width="34" height="34" />
                  <span class="short-channel-handle">${s.channelHandle || '@creator'}</span>
                  <button type="button" data-sub class="short-sub-btn${sub ? ' is-subscribed' : ''}">${sub ? 'Subscribed' : 'Subscribe'}</button>
                </div>
                <p class="short-caption"></p>
                <div class="short-sound-pill">
                  ${icons.musicNoteSmall}
                  <span></span>
                </div>
              </div>
            </div>

            <div class="short-bottom-progress" aria-hidden="true">
              <div class="short-bottom-progress-fill"></div>
            </div>
          </div>

          <div class="short-rail">
            <div class="short-action-wrap">
              <button type="button" data-like class="short-action-btn${liked ? ' is-liked' : ''}" aria-label="Like" aria-pressed="${liked}">${liked ? icons.heartFilled : icons.heart}</button>
              <span class="short-action-count">${s.likesLabel || '59k'}</span>
            </div>
            <div class="short-action-wrap">
              <button type="button" data-comment class="short-action-btn${showDrawer && sidePanelMode === 'comments' ? ' is-active' : ''}" aria-label="Comments" aria-expanded="${showDrawer && sidePanelMode === 'comments'}">${icons.shortsComment}</button>
              <span class="short-action-count">${commentsTotal}</span>
            </div>
            <div class="short-action-wrap">
              <button type="button" data-save class="short-action-btn${saved ? ' is-saved' : ''}" aria-label="Save">${saved ? icons.watchBookmarkFilled : icons.watchBookmarkOutline}</button>
              <span class="short-action-count">${saved ? 'Saved' : 'Save'}</span>
            </div>
            <div class="short-action-wrap">
              <button type="button" data-share class="short-action-btn" aria-label="Share">${icons.shareFilled}</button>
              <span class="short-action-count">Share</span>
            </div>
            <div class="short-action-wrap">
              <button type="button" data-remix class="short-action-btn" aria-label="Remix">${icons.remix}</button>
              <span class="short-action-count">Remix</span>
            </div>
            <div class="short-sound-thumb" aria-hidden="true">
              <img src="${s.avatar || s.soundThumb || s.thumbnail}" alt="" loading="lazy" />
            </div>
          </div>
        </div>
      </div>
    `;

    slide.querySelector('.short-caption').textContent = s.title;
    slide.querySelector('.short-sound-pill span').textContent =
      s.soundTitle || 'Original Sound • YouTube Music';

    if (showDrawer) {
      const drawer = document.createElement('aside');
      drawer.className = 'short-comments-panel';
      drawer.setAttribute('aria-label', sidePanelMode === 'description' ? 'Description' : 'Comments');

      if (sidePanelMode === 'description') {
        drawer.innerHTML = `
          <div class="sc-header">
            <div class="sc-header-left">
              <h2 class="sc-title">Description</h2>
            </div>
            <div class="sc-header-actions">
              <button type="button" class="icon-btn" data-drawer-close aria-label="Close description">${icons.close}</button>
            </div>
          </div>
          <div class="sc-body">
            <div class="sc-desc-box">
              <h3 class="sc-desc-title"></h3>
              <div class="sc-desc-stats">
                <div class="sc-desc-stat"><strong>${s.likesLabel || '15k'}</strong><span>Likes</span></div>
                <div class="sc-desc-stat"><strong>${s.views}</strong><span>Views</span></div>
                <div class="sc-desc-stat"><strong>Today</strong><span>Uploaded</span></div>
              </div>
              <p class="sc-comment-text">Audio track: ${s.soundTitle || 'Original Sound'}</p>
            </div>
          </div>
        `;
        drawer.querySelector('.sc-desc-title').textContent = s.title;
      } else {
        drawer.innerHTML = `
          <div class="sc-header">
            <div class="sc-header-left">
              <h2 class="sc-title">Comments</h2>
              <span class="sc-count">${commentsTotal}</span>
            </div>
            <div class="sc-header-actions">
              <button type="button" class="icon-btn" data-drawer-sort aria-label="Sort comments">${icons.sort}</button>
              <button type="button" class="icon-btn" data-drawer-close aria-label="Close comments">${icons.close}</button>
            </div>
          </div>
          <div class="sc-body"></div>
          <form class="sc-composer">
            <img class="sc-comment-avatar" src="${getAccountById(storage.getActiveAccountId()).avatar}" alt="" width="34" height="34" />
            <input class="sc-input" type="text" placeholder="Add a comment…" autocomplete="off" />
            <button type="submit" class="yt-pill-btn primary">Post</button>
          </form>
        `;

        const body = drawer.querySelector('.sc-body');
        allComments.forEach((c) => {
          const row = document.createElement('div');
          row.className = 'sc-comment';
          row.innerHTML = `<span class="sc-comment-avatar avatar-placeholder" aria-hidden="true"></span><div><div class="sc-comment-meta"><strong></strong><span></span></div><p class="sc-comment-text"></p></div>`;
          row.querySelector('strong').textContent = c.author;
          row.querySelector('.sc-comment-meta span').textContent = c.time;
          row.querySelector('.sc-comment-text').textContent = c.text;
          body.append(row);
        });

        drawer.querySelector('[data-drawer-sort]')?.addEventListener('click', () => {
          showToast('Sorted by Top comments');
        });
        drawer.querySelector('.sc-composer')?.addEventListener('submit', (e) => {
          e.preventDefault();
          const input = drawer.querySelector('.sc-input');
          const text = input.value.trim();
          if (!text) return;
          const acct = getAccountById(storage.getActiveAccountId());
          storage.addComment(s.id, { author: acct.handle, time: 'Just now', text });
          renderAllSlides(false);
        });
      }

      drawer.querySelector('[data-drawer-close]')?.addEventListener('click', () => {
        sidePanelMode = null;
        renderAllSlides(false);
      });
      slide.querySelector('.shorts-stage').append(drawer);
    }

    const playerWrap = slide.querySelector('.shorts-player-wrap');
    slide.querySelector('[data-play]').addEventListener('click', () => {
      isPlaying = !isPlaying;
      renderAllSlides(false);
    });
    slide.querySelector('[data-mute]').addEventListener('click', () => {
      isMuted = !isMuted;
      renderAllSlides(false);
    });
    slide.querySelector('[data-ask]').addEventListener('click', () => {
      showToast(`Ask YouTube: "${s.title.slice(0, 28)}..."`);
    });
    slide.querySelector('[data-more]').addEventListener('click', (e) => {
      e.stopPropagation();
      openMoreMenu(s, playerWrap, e.currentTarget);
    });
    slide.querySelector('[data-sub]').addEventListener('click', () => {
      const added = storage.toggleSubscribe(channelId);
      showToast(added ? `Subscribed to ${s.channelHandle || '@creator'}` : 'Unsubscribed');
      renderAllSlides(false);
    });
    slide.querySelector('[data-like]').addEventListener('click', () => {
      storage.toggleLike(s.id);
      renderAllSlides(false);
    });
    slide.querySelector('[data-comment]').addEventListener('click', () => {
      activeIndex = idx;
      sidePanelMode = sidePanelMode === 'comments' ? null : 'comments';
      renderAllSlides(false);
    });
    slide.querySelector('[data-save]').addEventListener('click', () => {
      const added = storage.toggleWatchLater(s.id);
      showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
      renderAllSlides(false);
    });
    slide.querySelector('[data-share]').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        showToast('Short link copied');
      } catch {
        showToast('Short link ready');
      }
    });
    slide.querySelector('[data-remix]').addEventListener('click', () => {
      showToast('Remix sound selector is currently unavailable');
    });

    return slide;
  }

  function scrollToSlide(targetIdx, instant = false) {
    const slideEl = feedEl.querySelector(`.short-slide[data-index="${targetIdx}"]`);
    if (!slideEl) return;
    const targetTop = slideEl.offsetTop - (feedEl.clientHeight - slideEl.offsetHeight) / 2;
    feedEl.scrollTo({
      top: Math.max(0, targetTop),
      behavior: instant ? 'auto' : 'smooth',
    });
  }

  function stepSlide(delta) {
    const next = Math.max(0, Math.min(shorts.length - 1, activeIndex + delta));
    if (next === activeIndex) return;
    activeIndex = next;
    syncActiveShortUrl(activeIndex);
    updateNavButtons();
    scrollToSlide(activeIndex, false);
  }

  function renderAllSlides(scrollInitial = true) {
    const prevTop = feedEl.scrollTop;
    feedEl.innerHTML = '';
    shorts.forEach((s, idx) => {
      feedEl.append(buildSlideElement(s, idx));
    });
    syncActiveShortUrl(activeIndex);
    updateNavButtons();

    if (scrollInitial) {
      requestAnimationFrame(() => scrollToSlide(activeIndex, true));
    } else {
      feedEl.scrollTop = prevTop;
    }
  }

  let scrollRaf = 0;
  feedEl.addEventListener(
    'scroll',
    () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        const center = feedEl.scrollTop + feedEl.clientHeight / 2;
        let bestIdx = activeIndex;
        let bestDist = Infinity;
        feedEl.querySelectorAll('.short-slide').forEach((el) => {
          const elCenter = el.offsetTop + el.offsetHeight / 2;
          const d = Math.abs(elCenter - center);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = Number(el.dataset.index);
          }
        });
        if (bestIdx !== activeIndex) {
          activeIndex = bestIdx;
          syncActiveShortUrl(activeIndex);
          updateNavButtons();
        }
      });
    },
    { passive: true },
  );

  prevBtn.addEventListener('click', () => stepSlide(-1));
  nextBtn.addEventListener('click', () => stepSlide(1));

  document.addEventListener(
    'keydown',
    (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        stepSlide(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        stepSlide(-1);
      } else if (e.key === 'Escape' && sidePanelMode !== null) {
        sidePanelMode = null;
        renderAllSlides(false);
      }
    },
    { signal },
  );

  renderAllSlides(true);

  return {
    unmount() {
      ac.abort();
      document.body.classList.remove('shorts-page');
    },
  };
}
