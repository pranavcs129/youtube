/**
 * Unified Application Shell & Client-Side Navigation Bootstrap.
 * Mounts persistent masthead, sidebar, toast, voice search dialog, and shared popovers
 * once, then swaps only #app-viewport via the History API router without reloading HTML.
 */

import { initHeader } from './header.js';
import { initSidebar } from './sidebar.js';
import { initRouter, navigate } from './router.js';
import { initQueueDock } from './queueDock.js';
import { showToast } from './toast.js';

const ROUTE_MODULES = {
  home: () => import('./home.js'),
  watch: () => import('./watch.js'),
  search: () => import('./search.js'),
  channel: () => import('./channel.js'),
  shorts: () => import('./shorts.js'),
  settings: () => import('./settings.js'),
  music: () => import('./music.js'),
  live: () => import('./live.js'),
  gaming: () => import('./gaming.js'),
  podcasts: () => import('./podcasts.js'),
  memberships: () => import('./memberships.js'),
  movies: () => import('./movies.js'),
};

/**
 * Fallback keyboard navigation for focusgroup="menu nomemory" in browsers
 * without native focusgroup support.
 */
function installFocusgroupFallback() {
  if ('focusGroup' in HTMLElement.prototype) return;

  document.querySelectorAll('[focusgroup~="menu"]').forEach((group) => {
    group.setAttribute('role', 'menu');
    group.querySelectorAll('button:not([role]), a:not([role])').forEach((item) => {
      item.setAttribute('role', 'menuitem');
    });

    group.addEventListener(
      'keydown',
      (event) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        const items = [...group.querySelectorAll('button, a')].filter(
          (item) =>
            item.closest('[focusgroup]') === group &&
            !item.disabled &&
            item.getAttribute('aria-disabled') !== 'true',
        );
        if (items.length === 0) return;

        const current = items.indexOf(document.activeElement);
        let next = 0;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = items.length - 1;
        else if (current < 0) next = event.key === 'ArrowDown' ? 0 : items.length - 1;
        else next = (current + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;

        event.preventDefault();
        event.stopImmediatePropagation();
        items[next].focus({ preventScroll: true });
      },
      true,
    );
  });
}

window.__ytAppBootCount = (window.__ytAppBootCount || 0) + 1;

let headerApi = null;
let customHamburgerToggle = null;

const sidebarApi = initSidebar({
  onStateChange(expanded) {
    headerApi?.setHamburgerExpanded(expanded);
  },
});

headerApi = initHeader({
  onToggleSidebar: () => {
    if (typeof customHamburgerToggle === 'function') {
      customHamburgerToggle();
      return;
    }
    sidebarApi.toggle();
  },
  onNotify: showToast,
});

installFocusgroupFallback();
initQueueDock({ navigate });

// Gracefully hide missing media images (e.g. when deployed without local asset folders)
// while preserving container dimensions, aspect ratios, and neutral/black placeholders.
document.addEventListener(
  'error',
  (e) => {
    const img = e.target;
    if (img && img.tagName === 'IMG') {
      img.classList.add('is-missing-media');
    }
  },
  true,
);

const outlet = document.getElementById('app-viewport');

initRouter({
  outlet,
  loadRouteModule: (name) => (ROUTE_MODULES[name] || ROUTE_MODULES.home)(),
  contextExtras: {
    setCustomToggle(fn) {
      customHamburgerToggle = fn;
    },
  },
  beforeRender(route, hashNotice) {
    if (hashNotice) {
      showToast(hashNotice);
      return;
    }
    if (!route) return;
    const isActivityPage =
      route.name === 'channel' && route.params.get('section') === 'activity';
    sidebarApi.setRouteMode({
      forceDrawer: route.name === 'watch',
      hidden: route.name === 'settings' || isActivityPage,
    });
    sidebarApi.updateActiveRoute(route.href);
    headerApi?.setSearchQuery(
      route.name === 'search'
        ? route.params.get('search_query') || route.params.get('q') || ''
        : '',
    );
  },
});
