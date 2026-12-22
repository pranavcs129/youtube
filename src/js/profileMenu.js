/**
 * YouTube Desktop Profile / Account Dropdown Controller
 *
 * Modular self-contained dropdown attached to #profile-btn and #profile-popover.
 * Supports:
 * - All 6 YouTube account menu sections with crisp outline SVG icons
 * - Interactive in-panel submenus (Switch account, Appearance, Display language,
 *   Restricted Mode toggle, Location) without closing the dropdown
 * - Persistent preferences via localStorage (account, appearance, language,
 *   restricted mode, location)
 * - Clean local behavior for external account destinations
 * - Working Keyboard shortcuts dialog modal
 * - Toggle on avatar click, outside click dismiss, Escape dismiss, reset to root on close
 */

import { icons } from './icons.js';
import { availableAccounts, getAccountById } from '../data/channels.js';
import { storage } from './storage.js';
import { navigate } from './router.js';

const APPEARANCE_OPTIONS = [
  { id: 'device', label: 'Use device theme', shortLabel: 'Device theme' },
  { id: 'dark', label: 'Dark theme', shortLabel: 'Dark theme' },
  { id: 'light', label: 'Light theme', shortLabel: 'Light theme' },
];

const LANGUAGE_OPTIONS = [
  { id: 'en-GB', label: 'British English' },
  { id: 'en-US', label: 'English (US)' },
  { id: 'en-IN', label: 'English (India)' },
  { id: 'ml', label: 'മലയാളം' },
  { id: 'ta', label: 'தமிழ்' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'es', label: 'Español' },
  { id: 'fr', label: 'Français' },
  { id: 'ja', label: '日本語' },
];

const LOCATION_OPTIONS = [
  { code: 'IN', label: 'India' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'AU', label: 'Australia' },
  { code: 'DE', label: 'Germany' },
  { code: 'JP', label: 'Japan' },
  { code: 'SG', label: 'Singapore' },
  { code: 'AE', label: 'United Arab Emirates' },
];

function getAppearanceMeta(id) {
  return APPEARANCE_OPTIONS.find((opt) => opt.id === id) || APPEARANCE_OPTIONS[0];
}

function getLanguageMeta(id) {
  return LANGUAGE_OPTIONS.find((opt) => opt.id === id) || LANGUAGE_OPTIONS[0];
}

function getLocationMeta(code) {
  return LOCATION_OPTIONS.find((opt) => opt.code === code) || LOCATION_OPTIONS[0];
}

function applyAppearanceTheme(mode) {
  // Keep default "device" and "dark" visually identical to the dark homepage design.
  // Switch cleanly to light tokens only when the user explicitly selects "Light theme".
  if (mode === 'light') {
    document.documentElement.dataset.theme = 'light';
  } else {
    delete document.documentElement.dataset.theme;
  }
}

function applyLocationBadge(regionCode) {
  const regionEl = document.querySelector('.brand-region');
  if (regionEl) regionEl.textContent = regionCode;
}

function applyHeaderAvatar(account) {
  const btn = document.getElementById('profile-btn');
  if (btn) btn.setAttribute('aria-label', `Account menu (${account.name})`);
  const img = document.getElementById('header-avatar-img');
  if (img && account.avatar) {
    img.src = account.avatar;
    img.alt = account.name;
  }
}

const SHORTCUT_GROUPS = {
  playback: {
    title: 'PLAYBACK',
    items: [
      ['Toggle play/pause', 'k'],
      ['Rewind 10 seconds', 'j'],
      ['Fast forward 10 seconds', 'l'],
      ['Previous video', 'P (SHIFT + p)'],
      ['Next video', 'N (SHIFT + n)'],
      ['Previous frame (while paused)', ','],
      ['Next frame (while paused)', '.'],
      ['Decrease playback rate', '< (SHIFT+,)'],
      ['Increase playback rate', '> (SHIFT+.)'],
      ['Seek to specific point in the video (7 advances to 70% of duration)', '0..9'],
      ['Seek to previous chapter', 'OPTION + ←'],
      ['Seek to next chapter', 'OPTION + →'],
    ],
  },
  general: {
    title: 'GENERAL',
    items: [
      ['Toggle full screen', 'f'],
      ['Toggle theatre mode', 't'],
      ['Toggle miniplayer', 'i'],
      ['Close miniplayer or current dialogue', 'ESCAPE'],
      ['Toggle mute', 'm'],
    ],
  },
  subtitles: {
    title: 'SUBTITLES AND CLOSED CAPTIONS',
    items: [
      ['If the video supports captions, toggle captions ON/OFF', 'c'],
      ['Rotate through font sizes (increasing)', '+'],
      ['Rotate through font sizes (decreasing)', '-'],
    ],
  },
  spherical: {
    title: 'SPHERICAL VIDEOS',
    items: [
      ['Pan up', 'w'],
      ['Pan left', 'a'],
      ['Pan down', 's'],
      ['Pan right', 'd'],
      ['Zoom in', '+ on numpad or ]'],
      ['Zoom out', '- on numpad or ['],
    ],
  },
};

function renderShortcutGroup(group) {
  const rows = group.items
    .map(
      ([label, key]) => `
        <div class="shortcuts-row">
          <span class="shortcuts-label">${label}</span>
          <kbd class="shortcuts-key">${key}</kbd>
        </div>`,
    )
    .join('');

  return `
    <section class="shortcuts-group">
      <h3 class="shortcuts-group-title">${group.title}</h3>
      <div class="shortcuts-group-list">${rows}</div>
    </section>`;
}

function ensureShortcutsDialog() {
  let dialog = document.getElementById('shortcuts-dialog');
  if (dialog) return dialog;

  dialog = document.createElement('dialog');
  dialog.id = 'shortcuts-dialog';
  dialog.className = 'shortcuts-dialog';
  dialog.setAttribute('aria-labelledby', 'shortcuts-dialog-title');
  dialog.innerHTML = `
    <div class="shortcuts-dialog-shell">
      <header class="shortcuts-dialog-header">
        <h2 id="shortcuts-dialog-title" class="shortcuts-dialog-title">Keyboard shortcuts</h2>
      </header>
      <div class="shortcuts-dialog-body">
        <div class="shortcuts-grid">
          ${renderShortcutGroup(SHORTCUT_GROUPS.playback)}
          ${renderShortcutGroup(SHORTCUT_GROUPS.general)}
          ${renderShortcutGroup(SHORTCUT_GROUPS.subtitles)}
          ${renderShortcutGroup(SHORTCUT_GROUPS.spherical)}
        </div>
      </div>
      <footer class="shortcuts-dialog-footer">
        <button type="button" class="shortcuts-dismiss-btn" data-close-shortcuts>Dismiss</button>
      </footer>
    </div>
  `;

  dialog.querySelectorAll('[data-close-shortcuts]').forEach((btn) => {
    btn.addEventListener('click', () => dialog.close());
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  document.body.append(dialog);
  return dialog;
}

export function initProfileMenu({ trigger, popover, onNotify }) {
  if (!trigger || !popover) return;

  let currentView = 'root';
  let activeAccount = getAccountById(storage.getActiveAccountId());
  let appearance = storage.getAppearance();
  let language = storage.getDisplayLanguage();
  let restrictedMode = storage.getRestrictedMode();
  let locationCode = storage.getLocationCode();

  // Apply persisted preferences immediately on load
  applyAppearanceTheme(appearance);
  applyLocationBadge(locationCode);
  applyHeaderAvatar(activeAccount);

  const hasNativePopover = typeof popover.showPopover === 'function';

  const isOpen = () =>
    hasNativePopover
      ? popover.matches(':popover-open')
      : popover.classList.contains(':popover-open');

  const positionMenu = () => {
    const rect = trigger.getBoundingClientRect();
    const margin = 8;
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    // Position below the profile avatar, anchored cleanly from the right edge
    const desiredTop = Math.round(rect.bottom + 8);
    const maxHeight = Math.max(220, viewportH - desiredTop - 12);
    popover.style.maxHeight = `${maxHeight}px`;

    const rightOffset = Math.max(margin, Math.round(viewportW - rect.right));
    const maxAllowedWidth = Math.max(220, viewportW - margin * 2);
    popover.style.width = `${Math.min(320, maxAllowedWidth)}px`;
    popover.style.top = `${desiredTop}px`;
    popover.style.left = 'auto';
    popover.style.right = `${Math.min(rightOffset, viewportW - margin - Math.min(320, maxAllowedWidth))}px`;
  };

  const closeMenu = () => {
    if (!isOpen()) return;
    if (hasNativePopover) popover.hidePopover();
    else popover.classList.remove(':popover-open');
    trigger.setAttribute('aria-expanded', 'false');
    currentView = 'root';
  };

  const openMenu = () => {
    currentView = 'root';
    render();
    if (hasNativePopover) popover.showPopover();
    else popover.classList.add(':popover-open');
    trigger.setAttribute('aria-expanded', 'true');
    positionMenu();
  };

  // Do not block delegated link navigation inside the popover
  popover.addEventListener('click', (e) => {
    if (!e.target.closest('a[href]')) {
      e.stopPropagation();
    }
  });

  // Reset state cleanly whenever closed (via Escape, outside click, or navigation)
  popover.addEventListener('toggle', (e) => {
    const open = e.newState === 'open';
    trigger.setAttribute('aria-expanded', String(open));
    if (!open) {
      currentView = 'root';
    }
  });

  // Handle Escape explicitly for non-popover fallback & submenu consistency,
  // and Shift+/ (?) to open Keyboard shortcuts just like YouTube
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen()) {
      e.preventDefault();
      closeMenu();
      trigger.focus();
      return;
    }
    if (
      e.key === '?' &&
      !e.ctrlKey &&
      !e.metaKey &&
      !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
    ) {
      e.preventDefault();
      closeMenu();
      const dialog = ensureShortcutsDialog();
      if (!dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
    }
  });

  // Fallback outside-click dismissal for browsers without native popover light dismiss
  if (!hasNativePopover) {
    document.addEventListener('click', (e) => {
      if (isOpen() && !popover.contains(e.target) && !trigger.contains(e.target)) {
        closeMenu();
      }
    });
  }

  window.addEventListener('resize', () => {
    if (isOpen()) positionMenu();
  });

  window.addEventListener('pagehide', closeMenu);

  // Trigger toggle behavior: click avatar opens; clicking again closes
  // Use pointerdown snapshot so popover="auto" light-dismiss doesn't reopen immediately
  let wasOpenOnPointerDown = false;
  trigger.addEventListener('pointerdown', () => {
    wasOpenOnPointerDown = isOpen();
  });
  trigger.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (wasOpenOnPointerDown || isOpen()) {
      wasOpenOnPointerDown = false;
      closeMenu();
      return;
    }
    openMenu();
  });

  // -------------------------------------------------------------------------
  // Rendering helpers
  // -------------------------------------------------------------------------

  const makeDivider = () => {
    const hr = document.createElement('hr');
    hr.className = 'pm-divider';
    hr.setAttribute('aria-hidden', 'true');
    return hr;
  };

  const makeItem = ({ icon, label, hasSubmenu = false, href = null, onClick }) => {
    const el = document.createElement(href ? 'a' : 'button');
    el.className = 'pm-item';
    if (href) {
      el.href = href;
    } else {
      el.type = 'button';
    }

    const iconSpan = document.createElement('span');
    iconSpan.className = 'pm-item-icon';
    iconSpan.innerHTML = icon;

    const labelSpan = document.createElement('span');
    labelSpan.className = 'pm-item-label';
    labelSpan.textContent = label;

    el.append(iconSpan, labelSpan);

    if (hasSubmenu) {
      const arrow = document.createElement('span');
      arrow.className = 'pm-item-arrow';
      arrow.innerHTML = icons.submenuChevron;
      el.append(arrow);
    }

    if (onClick) {
      el.addEventListener('click', (e) => {
        if (!href) e.preventDefault();
        onClick(e);
      });
    } else if (href) {
      el.addEventListener('click', (e) => {
        e.preventDefault();
        closeMenu();
        navigate(href);
      });
    }

    return el;
  };

  const makeSubmenuHeader = (title) => {
    const header = document.createElement('div');
    header.className = 'pm-submenu-header';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'pm-back-btn';
    backBtn.setAttribute('aria-label', 'Back to account menu');
    backBtn.innerHTML = icons.arrowBack;
    backBtn.addEventListener('click', () => {
      currentView = 'root';
      render();
      popover.scrollTop = 0;
    });

    const heading = document.createElement('h2');
    heading.className = 'pm-submenu-title';
    heading.textContent = title;

    header.append(backBtn, heading);
    return header;
  };

  const makeChoiceItem = (label, selected, onSelect) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pm-item';
    btn.setAttribute('role', 'menuitemradio');
    btn.setAttribute('aria-checked', String(selected));

    const checkSlot = document.createElement('span');
    checkSlot.className = 'pm-item-check';
    checkSlot.innerHTML = selected ? icons.check : '';

    const labelSpan = document.createElement('span');
    labelSpan.className = 'pm-item-label';
    labelSpan.textContent = label;

    btn.append(checkSlot, labelSpan);
    btn.addEventListener('click', onSelect);
    return btn;
  };

  const notifyLocalOnly = (featureLabel) => {
    closeMenu();
    onNotify?.(`${featureLabel} is currently unavailable`);
  };

  // -------------------------------------------------------------------------
  // Root view (6 exact YouTube sections)
  // -------------------------------------------------------------------------

  const renderRootView = () => {
    const wrap = document.createElement('div');
    wrap.className = 'pm-view pm-view-root';

    // Section 1 — Account information
    const header = document.createElement('div');
    header.className = 'pm-account-header';

    const avatar = document.createElement('img');
    avatar.className = 'pm-account-avatar';
    avatar.src = activeAccount.avatar;
    avatar.alt = activeAccount.name;
    avatar.width = 40;
    avatar.height = 40;

    const info = document.createElement('div');
    info.className = 'pm-account-info';

    const name = document.createElement('p');
    name.className = 'pm-account-name';
    name.textContent = activeAccount.name;

    const handle = document.createElement('p');
    handle.className = 'pm-account-handle';
    handle.textContent = activeAccount.handle;

    const channelLink = document.createElement('a');
    channelLink.className = 'pm-channel-link';
    channelLink.href = `./channel.html?c=${encodeURIComponent(activeAccount.channelId)}`;
    channelLink.textContent = 'View your channel';
    channelLink.addEventListener('click', (e) => {
      e.preventDefault();
      closeMenu();
      navigate(channelLink.href);
    });

    info.append(name, handle, channelLink);
    header.append(avatar, info);

    // Section 2 — Account actions
    const section2 = document.createElement('div');
    section2.className = 'pm-section';
    section2.append(
      makeItem({
        icon: icons.googleAccount,
        label: 'Google Account',
        onClick: () => notifyLocalOnly('Google Account management'),
      }),
      makeItem({
        icon: icons.switchAccount,
        label: 'Switch account',
        hasSubmenu: true,
        onClick: () => {
          currentView = 'accounts';
          render();
        },
      }),
      makeItem({
        icon: icons.familyCentre,
        label: 'Family Centre',
        onClick: () => notifyLocalOnly('Family Centre'),
      }),
      makeItem({
        icon: icons.signOut,
        label: 'Sign out',
        onClick: () => {
          closeMenu();
          onNotify?.('Signed-out mode is currently unavailable');
        },
      }),
    );

    // Section 3 — Creator and purchase options
    const section3 = document.createElement('div');
    section3.className = 'pm-section';
    section3.append(
      makeItem({
        icon: icons.youtubeStudio,
        label: 'YouTube Studio',
        onClick: () => notifyLocalOnly('YouTube Studio'),
      }),
      makeItem({
        icon: icons.purchases,
        label: 'Purchases and memberships',
        onClick: () => notifyLocalOnly('Purchases and memberships'),
      }),
    );

    // Section 4 — Preferences and controls
    const section4 = document.createElement('div');
    section4.className = 'pm-section';
    section4.append(
      makeItem({
        icon: icons.yourData,
        label: 'Your data in YouTube',
        onClick: () => notifyLocalOnly('Your data in YouTube'),
      }),
      makeItem({
        icon: icons.appearance,
        label: `Appearance: ${getAppearanceMeta(appearance).shortLabel}`,
        hasSubmenu: true,
        onClick: () => {
          currentView = 'appearance';
          render();
        },
      }),
      makeItem({
        icon: icons.language,
        label: `Display language: ${getLanguageMeta(language).label}`,
        hasSubmenu: true,
        onClick: () => {
          currentView = 'language';
          render();
        },
      }),
      makeItem({
        icon: icons.restrictedMode,
        label: `Restricted Mode: ${restrictedMode ? 'On' : 'Off'}`,
        hasSubmenu: true,
        onClick: () => {
          currentView = 'restricted';
          render();
        },
      }),
      makeItem({
        icon: icons.location,
        label: `Location: ${getLocationMeta(locationCode).label}`,
        hasSubmenu: true,
        onClick: () => {
          currentView = 'location';
          render();
        },
      }),
      makeItem({
        icon: icons.keyboard,
        label: 'Keyboard shortcuts',
        onClick: () => {
          closeMenu();
          const dialog = ensureShortcutsDialog();
          if (typeof dialog.showModal === 'function') dialog.showModal();
        },
      }),
    );

    // Section 5 — Settings
    const section5 = document.createElement('div');
    section5.className = 'pm-section';
    section5.append(
      makeItem({
        icon: icons.settings,
        label: 'Settings',
        href: './settings.html',
      }),
    );

    // Section 6 — Help and feedback
    const section6 = document.createElement('div');
    section6.className = 'pm-section';
    section6.append(
      makeItem({
        icon: icons.help,
        label: 'Help',
        onClick: () => notifyLocalOnly('Help Centre'),
      }),
      makeItem({
        icon: icons.feedback,
        label: 'Send feedback',
        onClick: () => notifyLocalOnly('Send feedback'),
      }),
    );

    wrap.append(
      header,
      makeDivider(),
      section2,
      makeDivider(),
      section3,
      makeDivider(),
      section4,
      makeDivider(),
      section5,
      makeDivider(),
      section6,
    );

    return wrap;
  };

  // -------------------------------------------------------------------------
  // Submenu Views
  // -------------------------------------------------------------------------

  const renderAccountsSubmenu = () => {
    const wrap = document.createElement('div');
    wrap.className = 'pm-view';

    const list = document.createElement('div');
    list.className = 'pm-section pm-acct-section';

    const ownerBlock = document.createElement('div');
    ownerBlock.className = 'pm-acct-owner';

    const ownerName = document.createElement('div');
    ownerName.className = 'pm-acct-owner-name';
    ownerName.textContent = activeAccount.name;

    const ownerEmail = document.createElement('div');
    ownerEmail.className = 'pm-acct-email';
    ownerEmail.textContent = activeAccount.email;

    ownerBlock.append(ownerName, ownerEmail);
    list.append(ownerBlock);

    availableAccounts.forEach((acct) => {
      const selected = acct.id === activeAccount.id;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'pm-acct-row';
      row.setAttribute('aria-pressed', String(selected));

      const img = document.createElement('img');
      img.className = 'pm-acct-row-avatar';
      img.src = acct.avatar;
      img.alt = acct.name;
      img.width = 36;
      img.height = 36;

      const body = document.createElement('div');
      body.className = 'pm-acct-row-body';

      const nameEl = document.createElement('span');
      nameEl.className = 'pm-acct-row-name';
      nameEl.textContent = acct.name;

      const handleEl = document.createElement('span');
      handleEl.className = 'pm-acct-row-meta';
      handleEl.textContent = acct.handle;

      const subsEl = document.createElement('span');
      subsEl.className = 'pm-acct-row-meta';
      subsEl.textContent = acct.subscribersLabel;

      body.append(nameEl, handleEl, subsEl);
      row.append(img, body);

      if (selected) {
        const check = document.createElement('span');
        check.className = 'pm-acct-row-check';
        check.innerHTML = icons.check;
        row.append(check);
      }

      row.addEventListener('click', () => {
        activeAccount = acct;
        storage.setActiveAccountId(acct.id);
        applyHeaderAvatar(acct);
        currentView = 'root';
        render();
      });

      list.append(row);
    });

    const viewAllBtn = document.createElement('a');
    viewAllBtn.className = 'pm-acct-view-all';
    viewAllBtn.href = `./channel.html?c=${encodeURIComponent(activeAccount.channelId)}`;
    viewAllBtn.textContent = 'View all channels';
    viewAllBtn.addEventListener('click', (e) => {
      e.preventDefault();
      closeMenu();
      navigate(viewAllBtn.href);
    });
    list.append(viewAllBtn);

    const footer = document.createElement('div');
    footer.className = 'pm-section';
    footer.append(
      makeItem({
        icon: icons.addAccount,
        label: 'Add account',
        onClick: () => notifyLocalOnly('Adding accounts'),
      }),
      makeItem({
        icon: icons.signOut,
        label: 'Sign out',
        onClick: () => {
          closeMenu();
          onNotify?.('Signed-out mode is currently unavailable');
        },
      }),
    );

    wrap.append(makeSubmenuHeader('Accounts'), list, makeDivider(), footer);
    return wrap;
  };

  const renderAppearanceSubmenu = () => {
    const wrap = document.createElement('div');
    wrap.className = 'pm-view';

    const hint = document.createElement('p');
    hint.className = 'pm-submenu-hint';
    hint.textContent = 'Setting applies to this browser only';

    const list = document.createElement('div');
    list.className = 'pm-section';
    list.setAttribute('role', 'menu');

    APPEARANCE_OPTIONS.forEach((opt) => {
      list.append(
        makeChoiceItem(opt.label, appearance === opt.id, () => {
          appearance = opt.id;
          storage.setAppearance(opt.id);
          applyAppearanceTheme(opt.id);
          render();
          onNotify?.(`Appearance set to ${opt.shortLabel}`);
        }),
      );
    });

    wrap.append(makeSubmenuHeader('Appearance'), hint, list);
    return wrap;
  };

  const renderLanguageSubmenu = () => {
    const wrap = document.createElement('div');
    wrap.className = 'pm-view';

    const list = document.createElement('div');
    list.className = 'pm-section';
    list.setAttribute('role', 'menu');

    LANGUAGE_OPTIONS.forEach((opt) => {
      list.append(
        makeChoiceItem(opt.label, language === opt.id, () => {
          language = opt.id;
          storage.setDisplayLanguage(opt.id);
          render();
          onNotify?.(`Display language set to ${opt.label}`);
        }),
      );
    });

    wrap.append(makeSubmenuHeader('Choose your language'), list);
    return wrap;
  };

  const renderRestrictedSubmenu = () => {
    const wrap = document.createElement('div');
    wrap.className = 'pm-view';

    const body = document.createElement('div');
    body.className = 'pm-restricted-body';

    const p1 = document.createElement('p');
    p1.className = 'pm-restricted-copy';
    p1.textContent =
      'This helps hide potentially mature videos. No filter is 100% accurate.';

    const p2 = document.createElement('p');
    p2.className = 'pm-restricted-copy muted';
    p2.textContent = 'This setting only applies to this browser.';

    const toggleRow = document.createElement('button');
    toggleRow.type = 'button';
    toggleRow.className = 'pm-restricted-toggle-row';
    toggleRow.setAttribute('role', 'switch');
    toggleRow.setAttribute('aria-checked', String(restrictedMode));

    const label = document.createElement('span');
    label.className = 'pm-restricted-toggle-label';
    label.textContent = 'ACTIVATE RESTRICTED MODE';

    const track = document.createElement('span');
    track.className = 'pm-switch';
    track.setAttribute('aria-checked', String(restrictedMode));
    track.innerHTML = `<span class="pm-switch-thumb"></span>`;

    toggleRow.append(label, track);
    toggleRow.addEventListener('click', () => {
      restrictedMode = !restrictedMode;
      storage.setRestrictedMode(restrictedMode);
      toggleRow.setAttribute('aria-checked', String(restrictedMode));
      track.setAttribute('aria-checked', String(restrictedMode));
      onNotify?.(`Restricted Mode turned ${restrictedMode ? 'on' : 'off'}`);
    });

    body.append(p1, p2, toggleRow);
    wrap.append(makeSubmenuHeader('Restricted Mode'), body);
    return wrap;
  };

  const renderLocationSubmenu = () => {
    const wrap = document.createElement('div');
    wrap.className = 'pm-view';

    const list = document.createElement('div');
    list.className = 'pm-section';
    list.setAttribute('role', 'menu');

    LOCATION_OPTIONS.forEach((opt) => {
      list.append(
        makeChoiceItem(opt.label, locationCode === opt.code, () => {
          locationCode = opt.code;
          storage.setLocationCode(opt.code);
          applyLocationBadge(opt.code);
          render();
          onNotify?.(`Location set to ${opt.label}`);
        }),
      );
    });

    wrap.append(makeSubmenuHeader('Choose your location'), list);
    return wrap;
  };

  const render = () => {
    popover.innerHTML = '';
    let content;
    switch (currentView) {
      case 'accounts':
        content = renderAccountsSubmenu();
        break;
      case 'appearance':
        content = renderAppearanceSubmenu();
        break;
      case 'language':
        content = renderLanguageSubmenu();
        break;
      case 'restricted':
        content = renderRestrictedSubmenu();
        break;
      case 'location':
        content = renderLocationSubmenu();
        break;
      default:
        content = renderRootView();
    }
    popover.append(content);
    if (isOpen()) positionMenu();
  };

  render();

  return {
    open: openMenu,
    close: closeMenu,
    refresh: render,
  };
}
