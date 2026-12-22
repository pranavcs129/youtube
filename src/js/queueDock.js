/**
 * Persistent bottom-right Mini Queue Dock.
 * Stays mounted across SPA navigations and reacts to `yt:queue-updated`.
 */

import { icons } from './icons.js';
import { getVideoById, shorts } from '../data/videos.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';

function lookupItem(id) {
  const v = getVideoById(id);
  if (v) return v;
  const s = shorts.find((it) => it.id === id);
  if (!s) return null;
  return {
    id: s.id,
    title: s.title,
    channelName: s.channelName,
    thumbnail: s.thumbnail,
    duration: 'Short',
  };
}

export function initQueueDock({ navigate } = {}) {
  let dock = document.getElementById('yt-queue-dock');
  if (dock) return;

  dock = document.createElement('aside');
  dock.id = 'yt-queue-dock';
  dock.className = 'yt-queue-dock';
  dock.setAttribute('aria-label', 'Queue');
  dock.hidden = true;
  document.body.append(dock);

  let minimized = false;

  const render = () => {
    const ids = storage.getQueue();
    const items = ids.map(lookupItem).filter(Boolean);

    if (items.length === 0) {
      dock.hidden = true;
      return;
    }

    dock.hidden = false;
    dock.classList.toggle('is-minimized', minimized);

    dock.innerHTML = `
      <div class="yt-queue-header">
        <div class="yt-queue-title-wrap">
          <span class="yt-queue-title">Queue</span>
          <span class="yt-queue-count">${items.length} ${items.length === 1 ? 'video' : 'videos'}</span>
        </div>
        <div class="yt-queue-head-btns">
          <button type="button" class="icon-btn yt-queue-toggle" aria-label="${minimized ? 'Expand queue' : 'Collapse queue'}" title="${minimized ? 'Expand' : 'Collapse'}">
            ${minimized ? icons.chevronUp : icons.chevronDown}
          </button>
          <button type="button" class="icon-btn yt-queue-close" aria-label="Close queue" title="Close">
            ${icons.close}
          </button>
        </div>
      </div>
      ${minimized ? '' : `
        <div class="yt-queue-subbar">
          <button type="button" class="yt-queue-save-btn">${icons.playlists}<span>Save</span></button>
          <button type="button" class="yt-queue-clear-btn">Clear</button>
        </div>
        <div class="yt-queue-list">
          ${items.map((item, idx) => `
            <div class="yt-queue-row" data-qid="${item.id}">
              <span class="yt-queue-idx">${idx + 1}</span>
              <a class="yt-queue-thumb" href="./watch.html?v=${encodeURIComponent(item.id)}&list=queue">
                ${item.thumbnail ? `<img src="${item.thumbnail}" alt="" loading="lazy" />` : ''}
                ${item.duration ? `<span class="yt-queue-dur">${item.duration}</span>` : ''}
              </a>
              <a class="yt-queue-info" href="./watch.html?v=${encodeURIComponent(item.id)}&list=queue">
                <span class="yt-queue-item-title"></span>
                <span class="yt-queue-item-ch"></span>
              </a>
              <button type="button" class="icon-btn yt-queue-rm" aria-label="Remove from queue" data-rm="${item.id}">${icons.trash}</button>
            </div>
          `).join('')}
        </div>
      `}
    `;

    items.forEach((item, idx) => {
      const row = dock.querySelectorAll('.yt-queue-row')[idx];
      if (!row) return;
      row.querySelector('.yt-queue-item-title').textContent = item.title;
      row.querySelector('.yt-queue-item-ch').textContent = item.channelName || '';
    });

    dock.querySelector('.yt-queue-toggle').addEventListener('click', () => {
      minimized = !minimized;
      render();
    });

    dock.querySelector('.yt-queue-close').addEventListener('click', () => {
      storage.clearQueue();
      showToast('Queue cleared');
    });

    dock.querySelector('.yt-queue-clear-btn')?.addEventListener('click', () => {
      storage.clearQueue();
      showToast('Queue cleared');
    });

    dock.querySelector('.yt-queue-save-btn')?.addEventListener('click', () => {
      const pl = storage.createCustomPlaylist(`Queue (${new Date().toLocaleDateString('en-GB')})`, 'Private');
      if (pl) {
        items.forEach((it) => storage.toggleVideoInPlaylist(pl.id, it.id));
        showToast(`Saved ${items.length} videos to "${pl.title}"`);
      }
    });

    dock.querySelectorAll('.yt-queue-rm').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        storage.removeFromQueue(btn.dataset.rm);
      });
    });

    dock.querySelectorAll('.yt-queue-thumb, .yt-queue-info').forEach((a) => {
      a.addEventListener('click', () => {
        if (typeof navigate === 'function') {
          minimized = true;
          render();
        }
      });
    });
  };

  window.addEventListener('yt:queue-updated', render);
  render();
}

