/**
 * In-memory application session state.
 * Genuinely persistent settings live in storage.js (localStorage);
 * transient navigation, scroll restoration, and player audio state live here.
 */

const scrollPositions = new Map();

export const appState = {
  routeName: 'home',
  historyKey: 'init-0',

  // Transient homepage state
  homeShortsExpanded: false,

  // Transient watch player preferences preserved across video changes
  player: {
    volume: 0.72,
    muted: false,
    playbackSpeed: 'Normal',
    quality: '1080p HD',
    ambientMode: true,
    autoplay: true,
  },

  saveScroll(key, y = window.scrollY) {
    if (!key) return;
    scrollPositions.set(key, Math.max(0, Math.round(y)));
  },

  getScroll(key) {
    return scrollPositions.get(key) ?? 0;
  },
};

