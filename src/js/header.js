/**
 * Header (masthead) renderer & interactions:
 * - Hamburger sidebar toggle
 * - Search bar with clear button, recent history suggestions, keyboard navigation, Enter & click routing
 * - Voice search dialog
 * - Create popover, Notifications popover with unread badge clearing, Profile popover
 */

import { icons, getYouTubeLogoMark } from './icons.js';
import { currentUser, channelDirectory } from '../data/channels.js';
import { sampleNotifications, videos } from '../data/videos.js';
import { storage } from './storage.js';
import { initProfileMenu } from './profileMenu.js';
import { navigate } from './router.js';
import { openUploadModal } from './uploadModal.js';

function positionPopover(popover, trigger, align = 'end') {
  const rect = trigger.getBoundingClientRect();
  popover.style.visibility = 'hidden';
  popover.style.top = '0px';
  popover.style.left = '0px';

  const popRect = popover.getBoundingClientRect();
  const margin = 8;
  let top = rect.bottom + 6;
  let left = align === 'end' ? rect.right - popRect.width : rect.left;

  if (left + popRect.width > window.innerWidth - margin) {
    left = window.innerWidth - popRect.width - margin;
  }
  if (left < margin) left = margin;
  if (top + popRect.height > window.innerHeight - margin) {
    top = Math.max(margin, rect.top - popRect.height - 6);
  }

  popover.style.top = `${Math.round(top)}px`;
  popover.style.left = `${Math.round(left)}px`;
  popover.style.visibility = '';
}

function togglePopover(popover, trigger, align = 'end') {
  const hasNativePopover = typeof popover.showPopover === 'function';
  const isOpen = hasNativePopover
    ? popover.matches(':popover-open')
    : popover.classList.contains(':popover-open');

  if (isOpen) {
    if (hasNativePopover) popover.hidePopover();
    else popover.classList.remove(':popover-open');
    trigger.setAttribute('aria-expanded', 'false');
    return false;
  }

  if (hasNativePopover) popover.showPopover();
  else popover.classList.add(':popover-open');
  trigger.setAttribute('aria-expanded', 'true');
  positionPopover(popover, trigger, align);
  return true;
}

export function initHeader({ onToggleSidebar, onNotify }) {
  const masthead = document.getElementById('masthead');
  if (!masthead) return;

  const badgeHidden = storage.getUnreadCleared();

  masthead.innerHTML = `
    <div class="masthead-start">
      <button
        id="hamburger-btn"
        class="icon-btn"
        type="button"
        aria-label="Guide"
        aria-controls="sidebar"
        aria-expanded="true"
      >
        ${icons.menu}
      </button>
      <a class="brand-link" href="./index.html" aria-label="YouTube Home">
        <span class="brand-mark">${getYouTubeLogoMark()}</span>
        <span class="brand-region">${currentUser.regionCode}</span>
      </a>
    </div>

    <div class="masthead-center">
      <button
        id="mobile-search-back"
        class="icon-btn mobile-search-back"
        type="button"
        aria-label="Back"
      >
        ${icons.chevronLeft}
      </button>
      <form id="search-form" class="search-form" role="search" action="./search.html" method="get">
        <div class="search-input-wrap">
          <span class="search-leading-icon">${icons.search}</span>
          <input
            id="search-input"
            class="search-input"
            name="search_query"
            type="text"
            placeholder="Search"
            autocomplete="off"
            aria-label="Search"
            aria-autocomplete="list"
            aria-controls="search-suggestions"
            aria-expanded="false"
          />
          <button
            id="search-clear-btn"
            class="search-clear-btn"
            type="button"
            aria-label="Clear search query"
            hidden
          >
            ${icons.close}
          </button>
        </div>
        <button
          id="search-submit-btn"
          class="search-submit-btn"
          type="submit"
          aria-label="Search"
          data-tooltip="Search"
        >
          ${icons.search}
        </button>
        <div id="search-suggestions" class="search-suggestions" role="listbox" hidden></div>
      </form>
      <button
        id="voice-btn"
        class="voice-btn"
        type="button"
        aria-label="Search with your voice"
        data-tooltip="Search with your voice"
      >
        ${icons.mic}
      </button>
    </div>

    <div class="masthead-end">
      <button
        id="mobile-search-btn"
        class="icon-btn mobile-search-btn"
        type="button"
        aria-label="Search"
      >
        ${icons.search}
      </button>
      <button
        id="create-btn"
        class="create-btn"
        type="button"
        aria-haspopup="menu"
        aria-expanded="false"
      >
        ${icons.plus}
        <span>Create</span>
      </button>
      <div id="create-popover" class="yt-menu-popover create-popover" popover="auto">
        <div class="yt-menu-list" focusgroup="menu nomemory" aria-labelledby="create-btn">
          <button class="yt-menu-item" type="button" data-create="upload">
            <span class="yt-menu-item-icon">${icons.upload}</span>
            <span>Upload video</span>
          </button>
          <button class="yt-menu-item" type="button" data-create="live">
            <span class="yt-menu-item-icon">${icons.broadcast}</span>
            <span>Go live</span>
          </button>
          <button class="yt-menu-item" type="button" data-create="post">
            <span class="yt-menu-item-icon">${icons.createPost}</span>
            <span>Create post</span>
          </button>
        </div>
      </div>

      <button
        id="notif-btn"
        class="icon-btn notif-btn"
        type="button"
        aria-label="Notifications"
        aria-haspopup="true"
        aria-expanded="false"
        data-tooltip="Notifications"
      >
        ${icons.bell}
        <span id="notif-badge" class="notif-badge" ${badgeHidden ? 'hidden' : ''}>9+</span>
      </button>
      <div id="notif-popover" class="yt-menu-popover notif-popover" popover="auto">
        <div class="yt-menu-header">
          <span>Notifications</span>
          <a class="icon-btn" href="./settings.html?tab=notifications" aria-label="Notification settings" title="Settings">
            ${icons.settings}
          </a>
        </div>
        <div class="notif-list" id="notif-list"></div>
      </div>

      <button
        id="profile-btn"
        class="user-avatar-btn"
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-controls="profile-popover"
        aria-expanded="false"
      >
        <img id="header-avatar-img" src="${currentUser.avatar}" alt="${currentUser.name}" width="32" height="32" />
      </button>
      <div
        id="profile-popover"
        class="profile-menu-popover"
        popover="auto"
        role="region"
        aria-label="Account menu"
      ></div>
    </div>
  `;

  // Wire sidebar toggle
  const hamburgerBtn = document.getElementById('hamburger-btn');
  hamburgerBtn.addEventListener('click', () => onToggleSidebar?.());

  // Wire search
  const form = document.getElementById('search-form');
  const input = document.getElementById('search-input');
  const clearBtn = document.getElementById('search-clear-btn');
  const suggestionsEl = document.getElementById('search-suggestions');
  let activeSuggestionIdx = -1;

  // Pre-fill search input when arriving from search results page
  const initialQuery = new URLSearchParams(window.location.search).get('search_query');
  if (initialQuery) {
    input.value = initialQuery;
    clearBtn.hidden = false;
  }

  const navigateToSearch = (rawQuery) => {
    const query = rawQuery.trim();
    if (!query) {
      input.focus();
      onNotify?.('Type a search term to explore');
      return;
    }
    storage.addSearchQuery(query);
    hideSuggestions();
    input.blur();
    navigate(`./search.html?search_query=${encodeURIComponent(query)}`);
  };

  const renderSuggestions = () => {
    const history = storage.getSearchHistory();
    const filter = input.value.trim().toLowerCase();
    const catalogTerms = [
      ...videos.map((v) => v.title),
      ...channelDirectory.map((c) => c.name),
      'Alaakaa Nightfall Tamil song',
      'Eclipse Protocol ending explained',
      'Athimanoharam official trailer',
      'Lo-fi coding beats mix',
    ];

    const items = [];
    for (const q of history) {
      if (!filter || q.toLowerCase().includes(filter)) {
        items.push({ text: q, isHistory: true });
      }
    }
    for (const q of catalogTerms) {
      if (items.length >= 8) break;
      if (
        (!filter || q.toLowerCase().includes(filter)) &&
        !items.some((it) => it.text.toLowerCase() === q.toLowerCase())
      ) {
        items.push({ text: q, isHistory: false });
      }
    }

    if (items.length === 0) {
      suggestionsEl.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      return;
    }

    activeSuggestionIdx = -1;
    suggestionsEl.innerHTML = '';

    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = 'search-suggestion-row';
      row.setAttribute('role', 'option');

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'search-suggestion-select';
      selectBtn.innerHTML = `
        <span class="search-suggestion-icon">${item.isHistory ? icons.history : icons.search}</span>
        <span class="search-suggestion-text"></span>
      `;
      const textEl = selectBtn.querySelector('.search-suggestion-text');
      const lower = item.text.toLowerCase();
      const idx = filter ? lower.indexOf(filter) : -1;
      if (filter && idx === 0 && !item.isHistory) {
        const prefix = document.createTextNode(item.text.slice(0, filter.length));
        const suffix = document.createElement('strong');
        suffix.textContent = item.text.slice(filter.length);
        textEl.append(prefix, suffix);
      } else {
        textEl.textContent = item.text;
      }
      selectBtn.addEventListener('click', () => {
        input.value = item.text;
        navigateToSearch(item.text);
      });

      row.append(selectBtn);

      if (item.isHistory) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'search-suggestion-remove';
        removeBtn.textContent = 'Remove';
        removeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          storage.removeSearchQuery(item.text);
          renderSuggestions();
          input.focus();
        });
        row.append(removeBtn);
      }

      suggestionsEl.append(row);
    });

    const footer = document.createElement('div');
    footer.className = 'search-suggestions-footer';
    const reportBtn = document.createElement('button');
    reportBtn.type = 'button';
    reportBtn.className = 'search-report-btn';
    reportBtn.textContent = 'Report search predictions';
    reportBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      hideSuggestions();
      onNotify?.('Reporting search predictions is currently unavailable');
    });
    footer.append(reportBtn);
    suggestionsEl.append(footer);

    suggestionsEl.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  };

  const hideSuggestions = () => {
    suggestionsEl.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    activeSuggestionIdx = -1;
  };

  input.addEventListener('focus', renderSuggestions);
  input.addEventListener('input', () => {
    clearBtn.hidden = input.value.length === 0;
    renderSuggestions();
  });

  input.addEventListener('keydown', (e) => {
    const rows = [...suggestionsEl.querySelectorAll('.search-suggestion-row')];
    if (e.key === 'Escape') {
      hideSuggestions();
      return;
    }
    if (suggestionsEl.hidden || rows.length === 0) return;

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const delta = e.key === 'ArrowDown' ? 1 : -1;
      activeSuggestionIdx = (activeSuggestionIdx + delta + rows.length) % rows.length;
      rows.forEach((row, idx) => row.classList.toggle('is-active', idx === activeSuggestionIdx));
      const text = rows[activeSuggestionIdx].querySelector('.search-suggestion-text')?.textContent;
      if (text) {
        input.value = text;
        clearBtn.hidden = false;
      }
    }
  });

  document.addEventListener('click', (e) => {
    if (!form.contains(e.target)) hideSuggestions();
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    clearBtn.hidden = true;
    input.focus();
    renderSuggestions();
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    navigateToSearch(input.value);
  });

  // Mobile search expand/collapse
  const mobileSearchBtn = document.getElementById('mobile-search-btn');
  const mobileSearchBack = document.getElementById('mobile-search-back');
  mobileSearchBtn.addEventListener('click', () => {
    document.body.classList.add('mobile-search-open');
    input.focus();
  });
  mobileSearchBack.addEventListener('click', () => {
    document.body.classList.remove('mobile-search-open');
    hideSuggestions();
  });

  // Keyboard shortcut `/` to focus search (YouTube muscle memory!)
  document.addEventListener('keydown', (e) => {
    if (
      e.key === '/' &&
      !e.ctrlKey &&
      !e.metaKey &&
      !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault();
      input.focus();
    }
  });

  // Voice search dialog
  const voiceBtn = document.getElementById('voice-btn');
  const voiceDialog = document.getElementById('voice-dialog');
  const voiceClose = document.getElementById('voice-dialog-close');
  const voiceOk = document.getElementById('voice-dialog-ok');
  const voiceMicIcon = document.getElementById('voice-mic-icon');
  voiceClose.innerHTML = icons.close;
  voiceMicIcon.innerHTML = icons.mic;

  voiceBtn.addEventListener('click', () => {
    if (typeof voiceDialog.showModal === 'function') voiceDialog.showModal();
  });
  voiceClose.addEventListener('click', () => voiceDialog.close());
  voiceOk.addEventListener('click', () => {
    voiceDialog.close();
    input.focus();
  });
  voiceDialog.addEventListener('click', (e) => {
    if (e.target === voiceDialog) voiceDialog.close();
  });

  // Create, Notifications, and Profile popovers
  const wirePopover = (triggerId, popoverId, onOpen) => {
    const trigger = document.getElementById(triggerId);
    const popover = document.getElementById(popoverId);

    trigger.addEventListener('click', () => {
      const opened = togglePopover(popover, trigger, 'end');
      if (opened) onOpen?.();
    });

    popover.addEventListener('toggle', (e) => {
      trigger.setAttribute('aria-expanded', e.newState === 'open' ? 'true' : 'false');
    });
  };

  const notifListEl = document.getElementById('notif-list');
  const notifBadgeEl = document.getElementById('notif-badge');

  const syncNotifBadge = () => {
    const dismissed = new Set(storage.getDismissedNotifications());
    const readSet = new Set(storage.getReadNotifications());
    const unreadCount = sampleNotifications.filter((n) => !dismissed.has(n.id || n.videoId) && !readSet.has(n.id || n.videoId)).length;
    if (storage.getUnreadCleared() || unreadCount === 0) {
      notifBadgeEl.hidden = true;
    } else {
      notifBadgeEl.hidden = false;
      notifBadgeEl.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
    }
  };

  const renderNotifications = () => {
    const dismissed = new Set(storage.getDismissedNotifications());
    const readSet = new Set(storage.getReadNotifications());
    const active = sampleNotifications.filter((n) => !dismissed.has(n.id || n.videoId));

    if (active.length === 0) {
      notifListEl.innerHTML = `<div class="notif-empty">Your notifications live here</div>`;
      syncNotifBadge();
      return;
    }

    const buildRow = (n) => {
      const nid = n.id || n.videoId;
      const isUnread = !readSet.has(nid);
      return `
        <div class="notif-row-wrap" data-nid="${nid}">
          <a class="notif-row${isUnread ? ' is-unread' : ''}" href="./watch.html?v=${encodeURIComponent(n.videoId)}" data-notif-open="${nid}">
            <span class="notif-unread-dot" aria-hidden="true"></span>
            <img class="notif-row-avatar" src="${n.avatar}" alt="" width="40" height="40" loading="lazy" />
            <div class="notif-row-body">
              <span class="notif-row-title"><strong>${n.channel}</strong> ${n.title}</span>
              <span class="notif-row-time">${n.time}</span>
            </div>
            <img class="notif-row-thumb" src="${n.thumb}" alt="" loading="lazy" />
          </a>
          <button type="button" class="icon-btn notif-row-more" aria-label="Notification actions" data-notif-more="${nid}">${icons.moreDots}</button>
          <div class="notif-row-menu" hidden data-notif-menu="${nid}">
            <button type="button" data-notif-hide="${nid}">${icons.eyeOff}<span>Hide this notification</span></button>
            <button type="button" data-notif-read="${nid}">${icons.check}<span>Mark as read</span></button>
          </div>
        </div>
      `;
    };

    const important = active.slice(0, 1);
    const more = active.slice(1);
    notifListEl.innerHTML = `
      ${important.length ? `<div class="notif-group-label">Important</div>${important.map(buildRow).join('')}` : ''}
      ${more.length ? `<div class="notif-group-label">More notifications</div>${more.map(buildRow).join('')}` : ''}
    `;

    notifListEl.querySelectorAll('[data-notif-open]').forEach((a) => {
      a.addEventListener('click', () => {
        storage.markNotificationRead(a.dataset.notifOpen);
        syncNotifBadge();
      });
    });
    notifListEl.querySelectorAll('[data-notif-more]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const nid = btn.dataset.notifMore;
        notifListEl.querySelectorAll('.notif-row-menu').forEach((m) => {
          if (m.dataset.notifMenu !== nid) m.hidden = true;
        });
        const target = notifListEl.querySelector(`[data-notif-menu="${nid}"]`);
        if (target) target.hidden = !target.hidden;
      });
    });
    notifListEl.querySelectorAll('[data-notif-hide]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        storage.dismissNotification(btn.dataset.notifHide);
        renderNotifications();
        onNotify?.('Notification hidden');
      });
    });
    notifListEl.querySelectorAll('[data-notif-read]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        storage.markNotificationRead(btn.dataset.notifRead);
        renderNotifications();
      });
    });

    syncNotifBadge();
  };

  renderNotifications();

  wirePopover('create-btn', 'create-popover');
  wirePopover('notif-btn', 'notif-popover', () => {
    notifBadgeEl.hidden = true;
    storage.setUnreadCleared(true);
    renderNotifications();
  });

  // Dedicated modular profile / account dropdown
  initProfileMenu({
    trigger: document.getElementById('profile-btn'),
    popover: document.getElementById('profile-popover'),
    onNotify,
  });

  document.getElementById('create-popover').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-create]');
    if (!btn) return;
    document.getElementById('create-popover').hidePopover?.();
    if (btn.dataset.create === 'upload') {
      openUploadModal({
        onUploaded: () => {
          if (window.location.pathname.endsWith('channel.html') && window.location.search.includes('your-videos')) {
            navigate('./channel.html?section=your-videos', { force: true, replace: true });
          }
        },
      });
    } else if (btn.dataset.create === 'post') {
      navigate('./channel.html?c=pranav-cs');
    } else {
      onNotify?.('Live streaming studio is currently unavailable');
    }
  });

  return {
    setHamburgerExpanded(expanded) {
      hamburgerBtn.setAttribute('aria-expanded', String(expanded));
    },
    setSearchQuery(query = '') {
      const nextVal = String(query || '');
      if (input.value !== nextVal) {
        input.value = nextVal;
      }
      clearBtn.hidden = nextVal.length === 0;
    },
  };
}

