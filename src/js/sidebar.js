/**
 * Persistent left navigation sidebar (expanded 240px + compact 72px + drawer).
 * Mounts once in the app shell and updates active/drawer state on SPA navigation
 * without rebuilding DOM, resetting open accordions, or losing scroll position.
 */

import { icons } from './icons.js';
import {
  getChannelById,
  INITIAL_VISIBLE_SUBSCRIPTIONS,
} from '../data/channels.js';
import { createChannelItem } from '../components/channelItem.js';
import { storage } from './storage.js';

const MOBILE_BREAKPOINT = 760;

const ICON_VARIANTS = {
  home: [icons.homeOutline, icons.homeFilled],
  shorts: [icons.miniShortsOutline, icons.miniShortsFilled],
  movies: [icons.moreMovies, icons.moreMoviesFilled],
  music: [icons.moreMusic, icons.moreMusicFilled],
  gaming: [icons.moreGaming, icons.moreGamingFilled],
  podcasts: [icons.morePodcasts, icons.morePodcastsFilled],
  memberships: [icons.moreMemberships, icons.moreMembershipsFilled],
};

function matchesSidebarHref(hrefAttr, urlObj) {
  if (!hrefAttr || hrefAttr.includes('#')) return false;
  const target = new URL(hrefAttr, window.location.origin);
  const currFile = urlObj.pathname.split('/').pop() || 'index.html';
  const targetFile = target.pathname.split('/').pop() || 'index.html';
  if (currFile !== targetFile) return false;

  if (targetFile === 'channel.html') {
    const currSec = urlObj.searchParams.get('section') || '';
    const currChan = urlObj.searchParams.get('c') || '';
    const targetSec = target.searchParams.get('section') || '';
    const targetChan = target.searchParams.get('c') || '';
    if (targetSec) return currSec === targetSec;
    if (targetChan) return currChan === targetChan && !currSec;
  }

  return true;
}

export function initSidebar({ onStateChange, forceDrawer: initialForceDrawer = false } = {}) {
  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('sidebar-scrim');
  if (!sidebar || !scrim) {
    return {
      toggle: () => {},
      closeDrawer: () => {},
      updateActiveRoute: () => {},
      setRouteMode: () => {},
    };
  }

  let isCollapsed = storage.getSidebarCollapsed();
  let subsExpanded = storage.getSubsExpanded();
  let forceDrawer = initialForceDrawer;
  let hideSidebar = false;

  const closeMobileDrawer = () => {
    document.body.classList.remove('mobile-drawer-open');
    scrim.hidden = true;
  };

  const applyCollapsed = () => {
    const isMobile = window.innerWidth <= MOBILE_BREAKPOINT || forceDrawer || hideSidebar;
    if (isMobile) {
      document.body.classList.remove('sidebar-collapsed');
    } else {
      document.body.classList.toggle('sidebar-collapsed', isCollapsed);
    }
    onStateChange?.(
      forceDrawer
        ? document.body.classList.contains('mobile-drawer-open')
        : !isCollapsed && !hideSidebar,
    );
  };

  const updateActiveRoute = (urlInput = window.location.href) => {
    const urlObj = new URL(urlInput, window.location.origin);
    sidebar.querySelectorAll('a.sidebar-item, a.compact-item').forEach((link) => {
      const active = matchesSidebarHref(link.getAttribute('href'), urlObj);
      link.classList.toggle('is-active', active);
      if (active) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }

      const iconKey = link.dataset.iconKey;
      if (iconKey && ICON_VARIANTS[iconKey]) {
        const iconSlot = link.querySelector('.sidebar-item-icon');
        if (iconSlot) {
          iconSlot.innerHTML = active
            ? ICON_VARIANTS[iconKey][1]
            : ICON_VARIANTS[iconKey][0];
        }
      }
    });
  };

  const renderSubscriptions = (container) => {
    container.innerHTML = '';
    const allSubscribed = storage
      .getSubscribedChannels()
      .map((id) => getChannelById(id))
      .filter(Boolean);

    if (allSubscribed.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'sidebar-item';
      empty.style.color = 'var(--yt-text-secondary)';
      empty.style.pointerEvents = 'none';
      empty.innerHTML = `<span class="sidebar-item-label">No subscriptions</span>`;
      container.append(empty);
      return;
    }

    const list = subsExpanded
      ? allSubscribed
      : allSubscribed.slice(0, INITIAL_VISIBLE_SUBSCRIPTIONS);

    list.forEach((ch) => container.append(createChannelItem(ch)));

    if (allSubscribed.length > INITIAL_VISIBLE_SUBSCRIPTIONS) {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'sidebar-item';
      toggleBtn.setAttribute('aria-expanded', String(subsExpanded));
      toggleBtn.innerHTML = `
        <span class="sidebar-item-icon">${subsExpanded ? icons.chevronUp : icons.chevronDown}</span>
        <span class="sidebar-item-label">${subsExpanded ? 'Show less' : 'Show more'}</span>
      `;
      toggleBtn.addEventListener('click', () => {
        subsExpanded = !subsExpanded;
        storage.setSubsExpanded(subsExpanded);
        renderSubscriptions(container);
        updateActiveRoute();
      });
      container.append(toggleBtn);
    }
  };

  sidebar.innerHTML = `
    <div class="sidebar-expanded">
      <nav class="sidebar-section" aria-label="Main">
        <a class="sidebar-item" data-icon-key="home" href="./index.html">
          <span class="sidebar-item-icon">${icons.homeOutline}</span>
          <span class="sidebar-item-label">Home</span>
        </a>
        <a class="sidebar-item" data-icon-key="shorts" href="./shorts.html">
          <span class="sidebar-item-icon">${icons.miniShortsOutline}</span>
          <span class="sidebar-item-label">Shorts</span>
        </a>
      </nav>

      <section class="sidebar-section" aria-label="You">
        <details class="sidebar-group" open>
          <summary class="sidebar-group-toggle">
            <span class="sidebar-group-lead">
              <span class="sidebar-item-icon">${icons.miniYouCircle}</span>
              <span>You</span>
            </span>
            <span class="sidebar-group-chevron" aria-hidden="true">${icons.chevronUp}</span>
          </summary>
          <div id="sidebar-you-tree" class="sidebar-tree">
            <a class="sidebar-item" href="./channel.html?section=history">
              <span class="sidebar-item-icon">${icons.history}</span>
              <span class="sidebar-item-label">History</span>
            </a>
            <a class="sidebar-item" href="./channel.html?section=playlists">
              <span class="sidebar-item-icon">${icons.playlists}</span>
              <span class="sidebar-item-label">Playlists</span>
            </a>
            <a class="sidebar-item" href="./channel.html?section=watch-later">
              <span class="sidebar-item-icon">${icons.watchLater}</span>
              <span class="sidebar-item-label">Watch Later</span>
            </a>
          </div>
        </details>
      </section>

      <section class="sidebar-section" aria-label="Subscriptions">
        <details class="sidebar-group" open>
          <summary class="sidebar-group-toggle">
            <span class="sidebar-group-lead">
              <span class="sidebar-item-icon">${icons.subscriptions}</span>
              <span>Subscriptions</span>
            </span>
            <span class="sidebar-group-chevron" aria-hidden="true">${icons.chevronUp}</span>
          </summary>
          <div id="sidebar-subs-list" class="sidebar-tree"></div>
        </details>
      </section>

      <section class="sidebar-section" aria-label="More">
        <details class="sidebar-group" open>
          <summary class="sidebar-group-toggle">
            <span class="sidebar-group-lead">
              <span class="sidebar-item-icon">${icons.watchMoreHoriz}</span>
              <span>More</span>
            </span>
            <span class="sidebar-group-chevron" aria-hidden="true">${icons.chevronUp}</span>
          </summary>
          <div id="sidebar-more-list" class="sidebar-tree">
            <a class="sidebar-item" href="./index.html#premium">
              <span class="sidebar-item-icon">${icons.ytPremiumMini}</span>
              <span class="sidebar-item-label">YouTube Premium</span>
            </a>
            <a class="sidebar-item" href="./index.html#music">
              <span class="sidebar-item-icon">${icons.ytMusicMini}</span>
              <span class="sidebar-item-label">YouTube Music</span>
            </a>
            <a class="sidebar-item" href="./index.html#kids">
              <span class="sidebar-item-icon">${icons.ytKidsMini}</span>
              <span class="sidebar-item-label">YouTube Kids</span>
            </a>
            <a class="sidebar-item" href="./index.html#labs">
              <span class="sidebar-item-icon">${icons.ytLabsMini}</span>
              <span class="sidebar-item-label">YouTube Labs</span>
            </a>
            <a class="sidebar-item" data-icon-key="movies" href="./movies.html">
              <span class="sidebar-item-icon">${icons.moreMovies}</span>
              <span class="sidebar-item-label">Movies &amp; TV</span>
            </a>
            <a class="sidebar-item" data-icon-key="music" href="./music.html">
              <span class="sidebar-item-icon">${icons.moreMusic}</span>
              <span class="sidebar-item-label">Music</span>
            </a>
            <a class="sidebar-item" href="./live.html">
              <span class="sidebar-item-icon">${icons.moreLive}</span>
              <span class="sidebar-item-label">Live</span>
            </a>
            <a class="sidebar-item" data-icon-key="gaming" href="./gaming.html">
              <span class="sidebar-item-icon">${icons.moreGaming}</span>
              <span class="sidebar-item-label">Gaming</span>
            </a>
            <a class="sidebar-item" data-icon-key="podcasts" href="./podcasts.html">
              <span class="sidebar-item-icon">${icons.morePodcasts}</span>
              <span class="sidebar-item-label">Podcasts</span>
            </a>
            <a class="sidebar-item" href="./search.html?search_query=games">
              <span class="sidebar-item-icon">${icons.morePlayables}</span>
              <span class="sidebar-item-label">Playables</span>
            </a>
            <a class="sidebar-item" data-icon-key="memberships" href="./memberships.html">
              <span class="sidebar-item-icon">${icons.moreMemberships}</span>
              <span class="sidebar-item-label">Memberships</span>
            </a>
          </div>
        </details>
      </section>

      <footer class="sidebar-footer">
        <div class="sidebar-footer-links">
          <a href="./index.html#terms">Terms</a>
          <a href="./index.html#privacy">Privacy</a>
          <a href="./index.html#more">More</a>
        </div>
      </footer>
    </div>

    <nav class="sidebar-compact" aria-label="Compact navigation">
      <a class="compact-item" data-icon-key="home" href="./index.html" aria-label="Home" title="Home">
        <span class="sidebar-item-icon">${icons.homeOutline}</span>
      </a>
      <a class="compact-item" data-icon-key="shorts" href="./shorts.html" aria-label="Shorts" title="Shorts">
        <span class="sidebar-item-icon">${icons.miniShortsOutline}</span>
      </a>
      <a class="compact-item" href="./channel.html?section=you" aria-label="You" title="You">
        <span class="sidebar-item-icon">${icons.miniYouCircle}</span>
      </a>
      <a class="compact-item" href="./channel.html?section=subscriptions" aria-label="Subscriptions" title="Subscriptions">
        <span class="sidebar-item-icon">${icons.subscriptions}</span>
      </a>
      <button type="button" id="compact-more-btn" class="compact-item" aria-label="Expand guide" title="More">
        <span class="sidebar-item-icon">${icons.watchMoreHoriz}</span>
      </button>
    </nav>
  `;

  const subsListEl = document.getElementById('sidebar-subs-list');
  renderSubscriptions(subsListEl);
  window.addEventListener('yt:subscriptions-updated', () => {
    renderSubscriptions(subsListEl);
    updateActiveRoute();
  });
  updateActiveRoute();
  applyCollapsed();

  document.getElementById('compact-more-btn')?.addEventListener('click', () => {
    isCollapsed = false;
    storage.setSidebarCollapsed(false);
    applyCollapsed();
  });

  scrim.addEventListener('click', closeMobileDrawer);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('mobile-drawer-open')) {
      closeMobileDrawer();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > MOBILE_BREAKPOINT) {
      closeMobileDrawer();
    }
    applyCollapsed();
  });

  return {
    toggle() {
      if (hideSidebar) return;
      if (window.innerWidth <= MOBILE_BREAKPOINT || forceDrawer) {
        const nextOpen = !document.body.classList.contains('mobile-drawer-open');
        document.body.classList.toggle('mobile-drawer-open', nextOpen);
        scrim.hidden = !nextOpen;
        onStateChange?.(nextOpen);
        return;
      }
      isCollapsed = !isCollapsed;
      storage.setSidebarCollapsed(isCollapsed);
      applyCollapsed();
    },
    closeDrawer: closeMobileDrawer,
    updateActiveRoute,
    setRouteMode({ forceDrawer: nextForce = false, hidden: nextHidden = false } = {}) {
      forceDrawer = Boolean(nextForce);
      hideSidebar = Boolean(nextHidden);
      closeMobileDrawer();
      sidebar.hidden = hideSidebar;
      document.body.classList.toggle('force-drawer', forceDrawer);
      applyCollapsed();
    },
  };
}
