/**
 * Reusable YouTube-style desktop video card component.
 * Renders a YouTube desktop homepage video card with 16:9 thumbnail and metadata.
 */

import { icons } from '../js/icons.js';
import { storage } from '../js/storage.js';

/**
 * Attach a muted inline video preview on pointer hover for any card with `videoUrl`.
 */
export function attachVideoHoverPreview(triggerEl, frameEl, videoUrl) {
  if (!triggerEl || !frameEl || !videoUrl) return;
  let hoverTimer = null;
  let previewEl = null;

  triggerEl.addEventListener('pointerenter', () => {
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(() => {
      if (!previewEl) {
        previewEl = document.createElement('video');
        previewEl.className = 'thumb-preview-video';
        previewEl.src = videoUrl;
        previewEl.muted = true;
        previewEl.playsInline = true;
        previewEl.loop = true;
        previewEl.preload = 'metadata';
        previewEl.addEventListener('loadedmetadata', () => {
          if (Number.isFinite(previewEl.duration) && previewEl.duration > 6) {
            try { previewEl.currentTime = 3; } catch {}
          }
        }, { once: true });
        frameEl.append(previewEl);
      }
      previewEl.classList.add('is-active');
      previewEl.play?.().catch(() => {});
    }, 220);
  });

  triggerEl.addEventListener('pointerleave', () => {
    clearTimeout(hoverTimer);
    if (previewEl) {
      previewEl.pause?.();
      previewEl.classList.remove('is-active');
    }
  });
}

let cachedProgressMap = null;
let cachedProgressAt = 0;

function getProgressPct(videoId) {
  const now = Date.now();
  if (!cachedProgressMap || now - cachedProgressAt > 400) {
    cachedProgressMap = new Map();
    for (const h of storage.getWatchHistory()) {
      if (h?.id && typeof h.progressPct === 'number' && h.progressPct > 0) {
        cachedProgressMap.set(h.id, Math.min(100, h.progressPct));
      }
    }
    cachedProgressAt = now;
  }
  return cachedProgressMap.get(videoId) || 0;
}

export function createVideoCard(video, options = {}) {
  const {
    isWatchLater = false,
    onToggleWatchLater,
    onQueue,
    onOpenMenu,
  } = options;

  const watchHref = `./watch.html?v=${encodeURIComponent(video.id)}`;
  const channelHref = `./channel.html?c=${encodeURIComponent(video.channelId)}`;

  const article = document.createElement('article');
  article.className = 'video-card';
  if (video.isMix) article.classList.add('is-mix');
  article.dataset.videoId = video.id;
  if (video.ambientColor) {
    article.style.setProperty('--card-ambient', video.ambientColor);
  } else {
    article.style.setProperty('--card-ambient', 'rgba(255, 255, 255, 0.08)');
  }

  // Thumbnail link
  const thumbLink = document.createElement('a');
  thumbLink.className = 'video-thumb-link';
  thumbLink.href = watchHref;
  thumbLink.setAttribute('aria-label', video.title);

  if (video.isMix) {
    const stack = document.createElement('div');
    stack.className = 'mix-stack';
    stack.setAttribute('aria-hidden', 'true');
    stack.innerHTML = `<span class="mix-stack-back"></span><span class="mix-stack-mid"></span>`;
    thumbLink.append(stack);
  }

  const thumbFrame = document.createElement('div');
  thumbFrame.className = 'video-thumb-frame';

  if (video.thumbnail) {
    const img = document.createElement('img');
    img.src = video.thumbnail;
    img.alt = video.title;
    img.loading = options.index !== undefined && options.index < 6 ? 'eager' : 'lazy';
    img.decoding = 'async';
    thumbFrame.append(img);
  } else {
    const placeholder = document.createElement('div');
    placeholder.className = 'media-placeholder';
    placeholder.setAttribute('aria-hidden', 'true');
    thumbFrame.append(placeholder);
  }

  // Inline muted video hover preview for cards with a real video source
  if (video.videoUrl && !video.isMix) {
    attachVideoHoverPreview(thumbLink, thumbFrame, video.videoUrl);
  }

  if (isWatchLater) {
    const savedPill = document.createElement('span');
    savedPill.className = 'thumb-saved-indicator';
    savedPill.textContent = 'Watch later';
    thumbFrame.append(savedPill);
  }

  // Hover quick actions (Watch later + Add to queue)
  if (!video.isMix && !video.isLive) {
    const quickActions = document.createElement('div');
    quickActions.className = 'thumb-hover-actions';

    const wlBtn = document.createElement('button');
    wlBtn.type = 'button';
    wlBtn.className = 'thumb-quick-btn';
    wlBtn.title = isWatchLater ? 'Saved to Watch later' : 'Watch later';
    wlBtn.setAttribute('aria-label', isWatchLater ? 'Remove from Watch later' : 'Watch later');
    wlBtn.innerHTML = isWatchLater ? icons.check : icons.watchLater;
    wlBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onToggleWatchLater?.(video);
    });

    const queueBtn = document.createElement('button');
    queueBtn.type = 'button';
    queueBtn.className = 'thumb-quick-btn';
    queueBtn.title = 'Add to queue';
    queueBtn.setAttribute('aria-label', 'Add to queue');
    queueBtn.innerHTML = icons.queue;
    queueBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onQueue?.(video);
    });

    quickActions.append(wlBtn, queueBtn);
    thumbFrame.append(quickActions);
  }

  if (video.isMix) {
    const cornerIcon = document.createElement('span');
    cornerIcon.className = 'thumb-mix-corner';
    cornerIcon.setAttribute('aria-hidden', 'true');
    cornerIcon.innerHTML = icons.mixIcon;
    thumbFrame.append(cornerIcon);
  }

  if (video.isLive && !video.hideLeftLivePill) {
    const livePill = document.createElement('span');
    livePill.className = 'thumb-live-pill';
    livePill.textContent = 'LIVE';
    thumbFrame.append(livePill);
  }

  const badge = document.createElement('span');
  badge.className = 'thumb-badge';
  if (video.badgeType === 'live') {
    badge.classList.add('is-live');
    badge.innerHTML = `${icons.liveDot}<span>LIVE</span>`;
  } else if (video.badgeType === 'upcoming') {
    badge.textContent = 'Upcoming';
  } else if (video.badgeType === 'mix') {
    badge.classList.add('is-mix');
    badge.innerHTML = `${icons.mixIcon}<span>Mix</span>`;
  } else if (video.badgeType === 'music') {
    badge.innerHTML = `${icons.musicNote}<span>${video.duration}</span>`;
  } else {
    badge.textContent = video.duration;
  }
  thumbFrame.append(badge);

  // Red watch-progress bar for previously watched videos
  if (!video.isMix && !video.isLive) {
    const pct = options.progressPct ?? getProgressPct(video.id);
    if (pct > 0) {
      const progressTrack = document.createElement('span');
      progressTrack.className = 'thumb-watch-progress';
      progressTrack.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('span');
      fill.style.width = `${pct}%`;
      progressTrack.append(fill);
      thumbFrame.append(progressTrack);
    }
  }

  thumbLink.append(thumbFrame);

  // Metadata row below thumbnail
  const meta = document.createElement('div');
  meta.className = 'video-meta';

  if (video.avatars && video.avatars.length > 0) {
    const avatarLink = document.createElement('a');
    avatarLink.className = 'video-avatar-link';
    avatarLink.href = channelHref;
    avatarLink.setAttribute('aria-label', video.channelName);

    if (video.avatars.length > 1) {
      const stack = document.createElement('div');
      stack.className = 'video-avatar-stack';

      const primary = document.createElement('img');
      primary.className = 'avatar-primary';
      primary.src = video.avatars[0];
      primary.alt = video.channelName;
      primary.loading = 'lazy';

      const secondary = document.createElement('img');
      secondary.className = 'avatar-secondary';
      secondary.src = video.avatars[1];
      secondary.alt = '';
      secondary.loading = 'lazy';

      stack.append(primary, secondary);
      avatarLink.append(stack);
    } else {
      const avatar = document.createElement('img');
      avatar.className = 'video-avatar';
      avatar.src = video.avatars[0];
      avatar.alt = video.channelName;
      avatar.loading = 'lazy';
      avatarLink.append(avatar);
    }

    meta.append(avatarLink);
  }

  const textWrap = document.createElement('div');
  textWrap.className = 'video-text';

  const titleEl = document.createElement('h3');
  titleEl.className = 'video-title';
  const titleLink = document.createElement('a');
  titleLink.href = watchHref;
  titleLink.textContent = video.title;
  titleEl.append(titleLink);

  const byline = document.createElement('div');
  byline.className = 'video-byline';

  const channelLink = document.createElement('a');
  channelLink.className = 'channel-link';
  channelLink.href = channelHref;
  const chName = document.createElement('span');
  chName.textContent = video.channelName;
  channelLink.append(chName);

  if (video.verified) {
    const verifiedSpan = document.createElement('span');
    verifiedSpan.className = 'channel-verified';
    verifiedSpan.setAttribute('aria-label', 'Verified');
    verifiedSpan.innerHTML = icons.verified;
    channelLink.append(verifiedSpan);
  }

  byline.append(channelLink);

  if (video.collabText) {
    const collab = document.createElement('span');
    collab.textContent = video.collabText;
    byline.append(collab);
  }

  if (video.isMix && video.subtitleNote) {
    const note = document.createElement('span');
    note.textContent = video.subtitleNote;
    byline.append(note);
  } else if (video.views) {
    const stats = document.createElement('span');
    stats.className = 'video-stats';

    if (video.isLive) {
      stats.textContent = video.views;
    } else {
      const viewsSpan = document.createElement('span');
      viewsSpan.className = 'video-stat-views';
      viewsSpan.innerHTML = `${icons.playOutlineSmall}<span></span>`;
      viewsSpan.querySelector('span').textContent = video.views;
      stats.append(viewsSpan);

      if (video.uploadedAt) {
        const timeSpan = document.createElement('span');
        timeSpan.textContent = video.uploadedAt;
        stats.append(timeSpan);
      }
    }

    byline.append(stats);
  }

  textWrap.append(titleEl, byline);

  if (video.featuredLabel) {
    const featured = document.createElement('span');
    featured.className = 'video-featured-tag';
    featured.textContent = video.featuredLabel;
    textWrap.append(featured);
  }

  if (video.isMembersOnly) {
    const membersTag = document.createElement('span');
    membersTag.className = 'video-members-tag';
    membersTag.innerHTML = `${icons.membersBadgeSmall}<span>Members only</span>`;
    textWrap.append(membersTag);
  }

  const menuBtn = document.createElement('button');
  menuBtn.type = 'button';
  menuBtn.className = 'icon-btn video-menu-btn';
  menuBtn.setAttribute('aria-haspopup', 'menu');
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.setAttribute('aria-label', `More actions for ${video.title}`);
  menuBtn.innerHTML = icons.moreDots;
  menuBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onOpenMenu?.(video, menuBtn, article);
  });

  meta.append(textWrap, menuBtn);
  article.append(thumbLink, meta);

  return article;
}
