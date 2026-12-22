/**
 * Reusable YouTube Shorts vertical card component.
 * Renders a vertical 9:16 YouTube Shorts card for shelves and history feeds.
 */

import { icons } from '../js/icons.js';

export function createShortCard(short, options = {}) {
  const { onOpenMenu } = options;
  const href = `./shorts.html?s=${encodeURIComponent(short.id)}`;

  const article = document.createElement('article');
  article.className = 'short-card';
  article.dataset.videoId = short.id;

  const thumbLink = document.createElement('a');
  thumbLink.className = 'short-thumb-link';
  thumbLink.href = href;
  thumbLink.setAttribute('aria-label', short.title);

  if (short.thumbnail) {
    const img = document.createElement('img');
    img.src = short.thumbnail;
    img.alt = short.title;
    img.loading = 'lazy';
    img.decoding = 'async';
    thumbLink.append(img);
  } else {
    const placeholder = document.createElement('div');
    placeholder.className = 'media-placeholder';
    placeholder.setAttribute('aria-hidden', 'true');
    thumbLink.append(placeholder);
  }

  if (short.isNew) {
    const newBadge = document.createElement('span');
    newBadge.className = 'short-new-badge';
    newBadge.textContent = 'New';
    thumbLink.append(newBadge);
  }

  const meta = document.createElement('div');
  meta.className = 'short-meta';

  const text = document.createElement('div');
  text.className = 'short-text';

  const title = document.createElement('h3');
  title.className = 'short-title';
  const titleLink = document.createElement('a');
  titleLink.href = href;
  titleLink.textContent = short.title;
  title.append(titleLink);

  const views = document.createElement('span');
  views.className = 'short-views';
  views.textContent = short.views;

  text.append(title, views);

  const menuBtn = document.createElement('button');
  menuBtn.type = 'button';
  menuBtn.className = 'icon-btn short-menu-btn';
  menuBtn.setAttribute('aria-haspopup', 'menu');
  menuBtn.setAttribute('aria-expanded', 'false');
  menuBtn.setAttribute('aria-label', `More actions for ${short.title}`);
  menuBtn.innerHTML = icons.moreDots;
  menuBtn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    onOpenMenu?.(
      { id: short.id, title: short.title, isShort: true },
      menuBtn,
      article,
    );
  });

  meta.append(text, menuBtn);
  article.append(thumbLink, meta);

  return article;
}
