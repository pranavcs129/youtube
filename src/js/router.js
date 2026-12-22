/**
 * Centralized Client-Side SPA Router using the History API.
 * Preserves persistent masthead, sidebar, and user preferences while rendering
 * only the active route inside #app-viewport and preserving back/forward scroll state.
 */

import { appState } from './state.js';

const ROUTE_FILES = new Map([
  ['', 'home'],
  ['/', 'home'],
  ['index.html', 'home'],
  ['watch.html', 'watch'],
  ['search.html', 'search'],
  ['channel.html', 'channel'],
  ['shorts.html', 'shorts'],
  ['settings.html', 'settings'],
  ['music.html', 'music'],
  ['live.html', 'live'],
  ['gaming.html', 'gaming'],
  ['podcasts.html', 'podcasts'],
  ['memberships.html', 'memberships'],
  ['movies.html', 'movies'],
]);

const HASH_ONLY_NOTICES = {
  '#premium': 'YouTube Premium is currently unavailable',
  '#music': 'YouTube Music is currently unavailable',
  '#kids': 'YouTube Kids is currently unavailable',
  '#labs': 'YouTube Labs is currently unavailable',
  '#terms': 'Terms of Service',
  '#privacy': 'Privacy Policy',
  '#more': 'About YouTube',
};

let seqCounter = 1;
let routeLoader = null;
let onBeforeRender = null;
let onAfterRender = null;
let mountContextExtras = {};
let currentRoute = null;
let activeController = null;
let outletEl = null;
let activeRenderToken = 0;
let progressBarEl = null;
let progressTimer = null;

function startTopProgress() {
  if (!progressBarEl) {
    progressBarEl = document.createElement('div');
    progressBarEl.id = 'yt-top-progress';
    progressBarEl.className = 'yt-top-progress';
    progressBarEl.setAttribute('aria-hidden', 'true');
    document.body.append(progressBarEl);
  }
  clearTimeout(progressTimer);
  progressBarEl.classList.remove('is-done');
  progressBarEl.style.width = '18%';
  progressBarEl.classList.add('is-active');
  requestAnimationFrame(() => {
    progressBarEl.style.width = '76%';
  });
}

function finishTopProgress() {
  if (!progressBarEl) return;
  clearTimeout(progressTimer);
  progressBarEl.style.width = '100%';
  progressTimer = setTimeout(() => {
    progressBarEl.classList.add('is-done');
    progressBarEl.classList.remove('is-active');
    setTimeout(() => {
      if (!progressBarEl.classList.contains('is-active')) {
        progressBarEl.style.width = '0%';
      }
    }, 240);
  }, 140);
}

function makeKey() {
  seqCounter += 1;
  return `nav-${Date.now()}-${seqCounter}`;
}

export function resolveRoute(urlInput = window.location.href) {
  const url = new URL(urlInput, window.location.href);
  const seg = url.pathname.split('/').pop() || '';
  const name = ROUTE_FILES.get(seg);
  if (!name) return null;
  return {
    name,
    url,
    params: url.searchParams,
    href: url.href,
    pathWithQuery: `${url.pathname}${url.search}${url.hash}`,
  };
}

function closeOpenTransientUI() {
  ['video-menu-popover', 'shorts-menu-popover', 'create-popover', 'notif-popover', 'profile-popover'].forEach(
    (id) => {
      const el = document.getElementById(id);
      if (!el) return;
      try {
        el.hidePopover?.();
      } catch {}
      el.classList?.remove(':popover-open');
    },
  );
  const suggestions = document.getElementById('search-suggestions');
  if (suggestions) suggestions.hidden = true;
  document.body.classList.remove('mobile-search-open');
}

async function renderLocation({ fromPopState = false, preserveScroll = false } = {}) {
  const route = resolveRoute(window.location.href) || resolveRoute('./index.html');
  const renderToken = ++activeRenderToken;
  const isSameRoute = currentRoute && currentRoute.name === route.name;

  appState.routeName = route.name;
  startTopProgress();
  onBeforeRender?.(route);

  // If currently mounted controller can update in-place for same route (e.g. Home category change)
  if (isSameRoute && activeController && typeof activeController.update === 'function') {
    const handled = activeController.update({
      route,
      params: route.params,
      url: route.url,
      fromPopState,
      navigate,
      replace,
    });
    if (handled !== false) {
      currentRoute = route;
      onAfterRender?.(route);
      finishTopProgress();
      if (fromPopState && !preserveScroll) {
        const savedY = appState.getScroll(appState.historyKey);
        requestAnimationFrame(() => window.scrollTo({ top: savedY, behavior: 'instant' }));
      }
      return;
    }
  }

  if (activeController && typeof activeController.unmount === 'function') {
    activeController.unmount();
  }
  activeController = null;
  currentRoute = route;

  if (!outletEl) {
    finishTopProgress();
    return;
  }
  const mod = await routeLoader(route.name);
  if (renderToken !== activeRenderToken) return;

  outletEl.innerHTML = '';
  const mounted = await mod.mount(outletEl, {
    route,
    params: route.params,
    url: route.url,
    navigate,
    replace,
    ...mountContextExtras,
  });

  if (renderToken !== activeRenderToken) {
    mounted?.unmount?.();
    return;
  }

  activeController = mounted || {};
  onAfterRender?.(route);
  finishTopProgress();

  if (fromPopState) {
    const savedY = appState.getScroll(appState.historyKey);
    requestAnimationFrame(() => window.scrollTo({ top: savedY, behavior: 'instant' }));
  } else if (!preserveScroll) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

export function navigate(targetUrl, options = {}) {
  const { replace: useReplace = false, preserveScroll = false } = options;
  const nextUrl = new URL(targetUrl, window.location.href);

  if (nextUrl.origin !== window.location.origin) {
    window.location.href = nextUrl.href;
    return;
  }

  if (HASH_ONLY_NOTICES[nextUrl.hash]) {
    onBeforeRender?.(null, HASH_ONLY_NOTICES[nextUrl.hash]);
    return;
  }

  const nextRoute = resolveRoute(nextUrl.href);
  if (!nextRoute) {
    window.location.href = nextUrl.href;
    return;
  }

  const currPathQuery = `${window.location.pathname}${window.location.search}`;
  const nextPathQuery = `${nextUrl.pathname}${nextUrl.search}`;

  if (currPathQuery === nextPathQuery && nextUrl.hash === window.location.hash && !options.force) {
    closeOpenTransientUI();
    return;
  }

  appState.saveScroll(appState.historyKey, window.scrollY);
  closeOpenTransientUI();

  if (useReplace) {
    const stateObj = { key: appState.historyKey, url: nextUrl.href };
    window.history.replaceState(stateObj, '', nextUrl.href);
  } else {
    const nextKey = makeKey();
    appState.historyKey = nextKey;
    const stateObj = { key: nextKey, url: nextUrl.href };
    window.history.pushState(stateObj, '', nextUrl.href);
  }

  renderLocation({ fromPopState: false, preserveScroll });
}

export function replace(targetUrl, options = {}) {
  return navigate(targetUrl, { ...options, replace: true });
}

export function getCurrentRoute() {
  return currentRoute || resolveRoute(window.location.href);
}

export function initRouter({
  outlet,
  loadRouteModule,
  beforeRender,
  afterRender,
  contextExtras = {},
}) {
  outletEl = outlet;
  routeLoader = loadRouteModule;
  onBeforeRender = beforeRender;
  onAfterRender = afterRender;
  mountContextExtras = contextExtras;

  if (!window.history.state?.key) {
    appState.historyKey = 'init-0';
    window.history.replaceState(
      { key: appState.historyKey, url: window.location.href },
      '',
      window.location.href,
    );
  } else {
    appState.historyKey = window.history.state.key;
  }

  // Global delegated link interception for seamless SPA navigation
  document.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const anchor = event.target?.closest?.('a[href]');
    if (!anchor) return;
    if (anchor.hasAttribute('download')) return;
    const target = anchor.getAttribute('target');
    if (target && target !== '_self') return;

    const rawHref = anchor.getAttribute('href');
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('javascript:')) {
      return;
    }

    let url;
    try {
      url = new URL(anchor.href, window.location.href);
    } catch {
      return;
    }

    if (url.origin !== window.location.origin) return;
    if (HASH_ONLY_NOTICES[url.hash] || resolveRoute(url.href)) {
      event.preventDefault();
      navigate(url.href);
    }
  });

  // Prefetch dynamic route chunks on hover for instant SPA transitions
  const prefetchedRoutes = new Set();
  document.addEventListener('pointerenter', (event) => {
    const anchor = event.target?.closest?.('a[href]');
    if (!anchor) return;
    const rawHref = anchor.getAttribute('href');
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('javascript:')) {
      return;
    }
    try {
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      const r = resolveRoute(url.href);
      if (r && !prefetchedRoutes.has(r.name)) {
        prefetchedRoutes.add(r.name);
        routeLoader?.(r.name)?.catch?.(() => {});
      }
    } catch {}
  }, { capture: true, passive: true });

  window.addEventListener('popstate', (event) => {
    appState.saveScroll(appState.historyKey, window.scrollY);
    closeOpenTransientUI();
    appState.historyKey = event.state?.key || makeKey();
    renderLocation({ fromPopState: true });
  });

  return renderLocation({ fromPopState: false, preserveScroll: true });
}
