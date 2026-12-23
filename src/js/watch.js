/**
 * Watch Page Controller — 2026 "Delhi" Liquid Glass floating pill chrome
 */

import '../css/watch.css';
import { icons } from './icons.js';
import { videos, getVideoById } from '../data/videos.js';
import { getAccountById, getChannelById } from '../data/channels.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';
import { appState } from './state.js';
import { attachVideoHoverPreview } from '../components/videoCard.js';

function parseDurationSeconds(str = '4:12') {
  if (!str || str === 'LIVE' || str === 'Mix') return 252;
  const parts = str.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 240;
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Video player controls & submenu state machine
// ---------------------------------------------------------------------------

export function mount(outlet, { params, navigate }) {
  const ac = new AbortController();
  const { signal } = ac;

  document.body.classList.add('watch-page');
  outlet.innerHTML = `
    <div id="theatre-slot" class="theatre-slot" hidden></div>
    <main id="watch-main" class="watch-layout" tabindex="-1">
      <div class="watch-primary">
        <div id="player-slot" class="player-slot"></div>
        <div id="watch-meta"></div>
        <section id="watch-comments" class="watch-comments" aria-label="Comments"></section>
      </div>
      <aside id="watch-secondary" class="watch-secondary" aria-label="Recommended videos"></aside>
    </main>
  `;

  const video = getVideoById(params.get('v')) || videos[0];
  const listId = params.get('list') || '';
  if (video) {
    document.title = `${video.title} — YouTube`;
    storage.addToHistory(video.id);
  }

  function resolveActivePlaylist(id) {
    if (!id) return null;
    const acct = getAccountById(storage.getActiveAccountId());
    if (id === 'watch-later') {
      const items = storage
        .getWatchLater()
        .map((vid) => getVideoById(vid))
        .filter((v) => v && !v.soundTitle && !String(v.id).startsWith('short-'));
      return items.length
        ? {
            id,
            title: 'Watch Later',
            privacy: 'Private',
            owner: acct.name,
            fullHref: './channel.html?section=watch-later',
            items,
          }
        : null;
    }
    if (id === 'liked-videos') {
      const items = storage
        .getLikedVideos()
        .map((vid) => getVideoById(vid))
        .filter((v) => v && !v.soundTitle && !String(v.id).startsWith('short-'));
      return items.length
        ? {
            id,
            title: 'Liked videos',
            privacy: 'Private',
            owner: acct.name,
            fullHref: './channel.html?section=liked-videos',
            items,
          }
        : null;
    }
    if (id === 'queue') {
      const items = storage
        .getQueue()
        .map((vid) => getVideoById(vid))
        .filter((v) => v && !v.soundTitle);
      return items.length
        ? {
            id,
            title: 'Queue',
            privacy: 'Private',
            owner: acct.name,
            fullHref: './channel.html?section=playlists',
            items,
          }
        : null;
    }
    const customPl = storage.getCustomPlaylists().find((pl) => pl.id === id);
    if (customPl) {
      const items = (customPl.videoIds || []).map((vid) => getVideoById(vid)).filter(Boolean);
      return items.length
        ? {
            id: customPl.id,
            title: customPl.title,
            privacy: customPl.visibility || 'Private',
            owner: acct.name,
            fullHref: `./channel.html?section=playlist&list=${encodeURIComponent(customPl.id)}`,
            items,
          }
        : null;
    }
    const mix = getVideoById(id);
    if (mix) {
      const extra = videos.filter((v) => v.id !== mix.id && !v.isMix).slice(0, 7);
      return {
        id,
        title: mix.title,
        privacy: 'Public',
        owner: mix.channelName || acct.name,
        fullHref: `./channel.html?section=playlist&list=${encodeURIComponent(id)}`,
        items: [mix, ...extra],
      };
    }
    return null;
  }

  const activePlaylist = resolveActivePlaylist(listId);
  let playlistPanelOpen = Boolean(activePlaylist);
  let playlistShuffled = false;
  let playlistLoop = false;

  const playerSlot = outlet.querySelector('#player-slot');
  const theatreSlot = outlet.querySelector('#theatre-slot');
  let totalSec = parseDurationSeconds(video.duration);
  let hasRealVideo = Boolean(video.videoUrl);
  let realVideoFailed = false;

const CHAPTERS = [
  { title: 'Intro', time: 0 },
  { title: 'Main section', time: Math.round(totalSec * 0.28) },
  { title: 'Key moment', time: Math.round(totalSec * 0.48) },
  { title: 'Outro', time: Math.round(totalSec * 0.64) },
];

const AUDIO_TRACKS = [
  { id: 'en-US', label: 'English (US) original', section: 'original' },
  { id: 'fr-FR', label: 'French (FR)', section: 'auto' },
  { id: 'de-DE', label: 'German (DE)', section: 'auto' },
  { id: 'hi-IN', label: 'Hindi', section: 'auto' },
  { id: 'id-ID', label: 'Indonesian', section: 'auto' },
  { id: 'it-IT', label: 'Italian', section: 'auto' },
];

const SUBTITLE_OPTIONS = [
  { id: 'Off', label: 'Off' },
  { id: 'English', label: 'English (auto-generated)' },
  { id: 'French', label: 'French (auto-generated)' },
  { id: 'German', label: 'German (auto-generated)' },
  { id: 'Hindi', label: 'Hindi (auto-generated)' },
  { id: 'Indonesian', label: 'Indonesian (auto-generated)' },
  { id: 'Italian', label: 'Italian (auto-generated)' },
];

const SLEEP_OPTIONS = [
  { id: 'Off', label: 'Off', minutes: 0 },
  { id: '10m', label: '10 minutes', minutes: 10 },
  { id: '15m', label: '15 minutes', minutes: 15 },
  { id: '20m', label: '20 minutes', minutes: 20 },
  { id: '30m', label: '30 minutes', minutes: 30 },
  { id: '45m', label: '45 minutes', minutes: 45 },
  { id: '60m', label: '60 minutes', minutes: 60 },
  { id: 'end', label: 'End of video', minutes: -1 },
];

const QUALITY_OPTIONS = [
  { id: '2160p', label: '2160p', height: 2160, hd: true },
  { id: '1080p60', label: '1080p60', height: 1080, hd: true },
  { id: '720p', label: '720p', height: 720, hd: true },
  { id: '480p', label: '480p', height: 480, hd: false },
  { id: '360p', label: '360p', height: 360, hd: false },
  { id: '240p', label: '240p', height: 240, hd: false },
  { id: '144p', label: '144p', height: 144, hd: false },
  { id: 'Auto', label: 'Auto', height: 0, hd: false },
];

const SPEED_PRESETS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

const savedVolPct = Math.round((appState.player.volume ?? 0.72) * 100);
const playerState = {
  elapsed: 0,
  isPlaying: false,
  isMuted: Boolean(appState.player.muted),
  volume: savedVolPct,
  lastNonZeroVolume: savedVolPct > 0 ? savedVolPct : 80,
  volumeExpanded: false,
  autoplayOn: Boolean(appState.player.autoplay),
  theatreMode: storage.getTheatreMode(),
  settingsOpen: false,
  activeSubmenu: null, // null | 'audio' | 'subtitles' | 'subtitles-options' | 'sleep' | 'speed' | 'quality'
  chaptersOpen: false,
  chaptersTab: 'chapters',
  // Settings values
  stableVolume: true,
  voiceBoost: false,
  ambientMode: Boolean(appState.player.ambientMode),
  annotations: true,
  audioTrack: 'en-US',
  subtitles: 'Off',
  subtitleFontSize: '100%',
  subtitleBgOpacity: '80%',
  sleepTimer: 'Off',
  speed: typeof appState.player.playbackSpeed === 'number' ? appState.player.playbackSpeed : 1,
  quality: appState.player.quality === '1080p HD' ? 'Auto' : (appState.player.quality || 'Auto'),
  nativeHeight: video.maxQualityHeight || (video.videoUrl ? 720 : 1080),
};

function getAvailableQualities() {
  const maxH = playerState.nativeHeight || 720;
  return QUALITY_OPTIONS.filter((q) => q.height === 0 || q.height <= maxH);
}

function getEffectiveQualityOption() {
  const available = getAvailableQualities();
  const top = available.find((q) => q.height > 0) || QUALITY_OPTIONS[2];
  if (playerState.quality === 'Auto') return top;
  return available.find((q) => q.id === playerState.quality) || top;
}

let playTimer = null;
let sleepTimeout = null;

function formatSpeedSummary(speed) {
  if (Math.abs(speed - 1) < 0.001) return 'Normal';
  return `${Number(speed.toFixed(2))}x`;
}

function getCurrentChapter() {
  let current = CHAPTERS[0];
  for (const ch of CHAPTERS) {
    if (playerState.elapsed >= ch.time) current = ch;
  }
  return current;
}

const playerShell = document.createElement('div');
playerShell.className = 'player-shell';
playerShell.innerHTML = `
  <div class="player-ambient-glow" id="player-ambient-glow" aria-hidden="true" style="background: radial-gradient(ellipse at center, ${video.ambientColor || 'rgba(120, 120, 120, 0.28)'} 0%, transparent 72%);"></div>
  <div class="player-surface" id="player-surface" role="button" tabindex="0" aria-label="Play or pause">
    ${video.videoUrl
      ? `<video class="player-video" id="player-video" src="${video.videoUrl}" ${video.thumbnail ? `poster="${video.thumbnail}"` : ''} playsinline preload="metadata"></video>`
      : video.thumbnail
        ? `<img class="player-poster" src="${video.thumbnail}" alt="" fetchpriority="high" decoding="async" />`
        : ''}
    <span class="player-center-badge" id="player-center-badge">${icons.playSolid}</span>
    <span class="player-bezel-flash" id="player-bezel-flash" aria-hidden="true"></span>
    <div class="player-codec-warn" id="player-codec-warn" hidden></div>
  </div>
  <div class="player-cc-banner" id="player-cc-banner" hidden>Subtitles/CC</div>
  <div class="player-settings-menu" id="player-settings-menu" role="menu" aria-label="Player settings" hidden></div>
  <div class="player-controls">
    <div class="player-progress" id="player-progress" role="slider" aria-label="Seek timeline" aria-valuemin="0" aria-valuemax="${totalSec}" aria-valuenow="0" tabindex="0">
      <div class="player-seek-preview" id="player-seek-preview" hidden aria-hidden="true">
        <div class="player-seek-media">
          ${video.thumbnail ? `<img src="${video.thumbnail}" alt="" class="player-seek-thumb" id="player-seek-img" />` : ''}
          <canvas class="player-seek-thumb-canvas" id="player-seek-canvas" width="160" height="90" hidden></canvas>
        </div>
        <span class="player-seek-chapter" id="player-seek-chapter"></span>
        <span class="player-seek-time" id="player-seek-time">0:00</span>
      </div>
      <div class="player-progress-track">
        <div class="player-progress-buffered"></div>
        <div class="player-progress-hover" id="player-hover-fill"></div>
        <div class="player-progress-played" id="player-played"></div>
        ${CHAPTERS.slice(1).map((ch) => `<span class="player-chapter-gap" style="left: ${(ch.time / Math.max(1, totalSec)) * 100}%" aria-hidden="true"></span>`).join('')}
        <div class="player-progress-scrubber" id="player-scrubber"></div>
      </div>
    </div>
    <div class="player-bar">
      <div class="player-bar-left">
        <div class="player-pill ${activePlaylist ? 'group' : 'circle'}">
          ${activePlaylist ? `<button type="button" class="player-btn" id="p-prev" aria-label="Previous video">${icons.skipPrev}</button>` : ''}
          <button type="button" class="player-btn" id="p-play" aria-label="Play (k)">${icons.playSolid}</button>
          ${activePlaylist ? `<button type="button" class="player-btn" id="p-next" aria-label="Next video">${icons.skipNext}</button>` : ''}
        </div>
        <div class="player-pill volume-pill" id="p-volume-pill">
          <button type="button" class="player-btn" id="p-mute" aria-label="Mute (m)">${icons.volumeHigh}</button>
          <span class="player-volume-slider-wrap">
            <input type="range" class="player-volume-slider" id="p-volume" min="0" max="100" value="80" aria-label="Volume" />
          </span>
        </div>
        <div class="player-pill time-pill player-time-pill" id="p-time">0:00 / ${formatTime(totalSec)}</div>
        <button type="button" class="player-pill player-chapter-pill" id="p-chapter" aria-expanded="false" aria-controls="chapters-panel">
          <span>${CHAPTERS[0].title}</span>
          ${icons.chevronRight}
        </button>
      </div>
      <div class="player-bar-right">
        <div class="player-pill group">
          <button type="button" class="player-btn" id="p-autoplay" aria-label="Auto-play" data-tooltip="Auto-play" data-tooltip-pos="top">${icons.autoplayIcon}</button>
          <button type="button" class="player-btn" id="p-cc" aria-label="Subtitles/closed captions (c)" data-tooltip="Subtitles/CC (c)" data-tooltip-pos="top">${icons.psSubtitles}</button>
          <button type="button" class="player-btn" id="p-settings" aria-label="Settings" aria-haspopup="true" aria-expanded="false" data-tooltip="Settings" data-tooltip-pos="top">
            ${icons.settingsThin}
            <span class="player-hd-badge" id="p-hd-badge" hidden>HD</span>
          </button>
          <button type="button" class="player-btn" id="p-theatre" aria-label="Cinema mode (t)" data-tooltip="Cinema mode (t)" data-tooltip-pos="top">${icons.theatreExpand}</button>
          <button type="button" class="player-btn" id="p-mini" aria-label="Play on TV" data-tooltip="Play on TV" data-tooltip-pos="top">${icons.airplayTv}</button>
          <button type="button" class="player-btn" id="p-full" aria-label="Full screen (f)" data-tooltip="Full screen (f)" data-tooltip-pos="top" data-tooltip-align="end">${icons.fullscreenDiag}</button>
        </div>
      </div>
    </div>
  </div>
`;

const syncTheatre = () => {
  document.body.classList.toggle('theatre-mode', playerState.theatreMode);
  theatreSlot.hidden = !playerState.theatreMode;
  if (playerState.theatreMode) theatreSlot.append(playerShell);
  else playerSlot.append(playerShell);
};
syncTheatre();

const syncCcBanner = () => {
  const ccBtn = document.getElementById('p-cc');
  const ccBanner = document.getElementById('player-cc-banner');
  const active = playerState.subtitles !== 'Off';
  ccBtn.classList.toggle('is-active', active);
  ccBanner.hidden = !active;
  if (active) {
    ccBanner.textContent = `${playerState.subtitles} captions enabled`;
    ccBanner.style.fontSize = playerState.subtitleFontSize === '125%' ? '17px' : playerState.subtitleFontSize === '75%' ? '12px' : '14px';
    const alpha = playerState.subtitleBgOpacity === '100%' ? 1 : playerState.subtitleBgOpacity === '50%' ? 0.5 : 0.8;
    ccBanner.style.backgroundColor = `rgba(8, 8, 8, ${alpha})`;
  }
};

const syncHdBadge = () => {
  const badge = document.getElementById('p-hd-badge');
  const eff = getEffectiveQualityOption();
  badge.hidden = !eff?.hd;
};

const playedBarEl = document.getElementById('player-played');
const scrubberBarEl = document.getElementById('player-scrubber');
const timePillEl = document.getElementById('p-time');
const chapterLabelEl = document.querySelector('#p-chapter span');
const progressBarEl = document.getElementById('player-progress');
let lastChapterTime = -1;

const syncProgress = () => {
  const pct = totalSec > 0 ? Math.min(100, (playerState.elapsed / totalSec) * 100) : 0;
  playedBarEl.style.width = `${pct}%`;
  scrubberBarEl.style.left = `${pct}%`;
  timePillEl.textContent = `${formatTime(playerState.elapsed)} / ${formatTime(totalSec)}`;
  progressBarEl.setAttribute('aria-valuenow', String(Math.floor(playerState.elapsed)));
  const currentCh = getCurrentChapter();
  if (currentCh.time !== lastChapterTime) {
    lastChapterTime = currentCh.time;
    chapterLabelEl.textContent = currentCh.title;
    if (playerState.chaptersOpen) {
      chaptersPanel.querySelectorAll('[data-chp-seek]').forEach((row) => {
        row.classList.toggle('is-active', Number(row.dataset.chpSeek) === currentCh.time);
      });
    }
  }
};

const realVideoEl = playerShell.querySelector('#player-video');
const codecWarnEl = playerShell.querySelector('#player-codec-warn');
const bufferedEl = playerShell.querySelector('.player-progress-buffered');

let controlsIdleTimer = 0;
function showPlayerControls() {
  playerShell.classList.remove('is-controls-hidden');
  clearTimeout(controlsIdleTimer);
  const settingsOpen = !playerShell.querySelector('#p-settings-menu')?.hidden;
  const isPlaying = playerShell.classList.contains('is-playing');
  if (isPlaying && !settingsOpen) {
    controlsIdleTimer = window.setTimeout(() => {
      const stillOpen = !playerShell.querySelector('#p-settings-menu')?.hidden;
      if (playerShell.classList.contains('is-playing') && !stillOpen) {
        playerShell.classList.add('is-controls-hidden');
      }
    }, 2600);
  }
}

playerShell.addEventListener('mousemove', showPlayerControls);
playerShell.addEventListener('mousedown', showPlayerControls);
playerShell.addEventListener('touchstart', showPlayerControls, { passive: true });
playerShell.addEventListener('keydown', showPlayerControls);
playerShell.addEventListener('mouseleave', () => {
  clearTimeout(controlsIdleTimer);
  const settingsOpen = !playerShell.querySelector('#p-settings-menu')?.hidden;
  if (playerShell.classList.contains('is-playing') && !settingsOpen) {
    playerShell.classList.add('is-controls-hidden');
  }
});

const syncQualityLoop = () => {
  const eff = getEffectiveQualityOption();
  const targetH = eff?.height || playerState.nativeHeight;
  if (playerState.quality === 'Auto' || targetH >= playerState.nativeHeight) {
    delete playerShell.dataset.qualityTier;
  } else {
    playerShell.dataset.qualityTier = `${targetH}p`;
  }
};
syncQualityLoop();

const seekTo = (nextSec) => {
  const clamped = Math.max(0, Math.min(totalSec, nextSec));
  playerState.elapsed = clamped;
  if (realVideoEl && !realVideoFailed && Number.isFinite(realVideoEl.duration) && realVideoEl.duration > 0) {
    realVideoEl.currentTime = clamped;
  }
  syncProgress();
};

if (realVideoEl) {
  realVideoEl.volume = Math.max(0, Math.min(1, playerState.volume / 100));
  realVideoEl.muted = playerState.isMuted;
  realVideoEl.playbackRate = playerState.speed;

  realVideoEl.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(realVideoEl.duration) && realVideoEl.duration > 0) {
      totalSec = realVideoEl.duration;
      document.getElementById('player-progress')?.setAttribute('aria-valuemax', String(Math.floor(totalSec)));
      CHAPTERS[1].time = Math.round(totalSec * 0.28);
      CHAPTERS[2].time = Math.round(totalSec * 0.48);
      CHAPTERS[3].time = Math.round(totalSec * 0.64);
      syncProgress();
    }
    if (realVideoEl.videoHeight > 0) {
      playerState.nativeHeight = realVideoEl.videoHeight;
      const eff = getAvailableQualities().find((q) => q.id === playerState.quality);
      if (!eff) {
        playerState.quality = 'Auto';
        appState.player.quality = 'Auto';
      }
      syncHdBadge();
      if (playerState.settingsOpen) renderPlayerSettings('none');
    }
    playerShell.classList.add('has-real-video');
  }, { signal });

  realVideoEl.addEventListener('loadeddata', () => syncQualityLoop(), { signal });
  realVideoEl.addEventListener('seeked', () => syncQualityLoop(), { signal });

  realVideoEl.addEventListener('timeupdate', () => {
    if (!realVideoFailed) {
      playerState.elapsed = realVideoEl.currentTime || 0;
      syncProgress();
    }
  }, { signal });

  realVideoEl.addEventListener('progress', () => {
    if (!bufferedEl || !realVideoEl.buffered || realVideoEl.buffered.length === 0 || !totalSec) return;
    const end = realVideoEl.buffered.end(realVideoEl.buffered.length - 1);
    bufferedEl.style.width = `${Math.min(100, (end / totalSec) * 100)}%`;
  }, { signal });

  const triggerAutoplayNext = () => {
    if (!playerState.autoplayOn || playerState.sleepTimer === 'end') return;
    if (activePlaylist && activePlaylist.items.length > 1) {
      goToPlaylistOffset(1);
      return;
    }
    const nextVid = videos.find((v) => v.id !== video.id);
    if (nextVid) {
      navigate(`./watch.html?v=${encodeURIComponent(nextVid.id)}`);
    }
  };

  realVideoEl.addEventListener('ended', () => {
    setPlaying(false, { flash: false });
    if (playerState.sleepTimer === 'end') {
      playerState.sleepTimer = 'Off';
      showToast('Sleep timer paused playback at end of video');
      return;
    }
    triggerAutoplayNext();
  }, { signal });

  realVideoEl.addEventListener('error', () => {
    realVideoFailed = true;
    hasRealVideo = false;
    playerShell.classList.remove('has-real-video');
    if (codecWarnEl) {
      codecWarnEl.hidden = false;
      codecWarnEl.textContent = "This browser can't decode this video codec natively. Try Safari/Chrome or re-encode as H.264 .mp4.";
    }
  }, { signal });
}

const restartPlayInterval = () => {
  clearInterval(playTimer);
  if (!playerState.isPlaying) return;
  appState.player.playbackSpeed = playerState.speed;
  if (hasRealVideo && realVideoEl && !realVideoFailed) {
    realVideoEl.playbackRate = playerState.speed;
    return;
  }
  const tickMs = Math.max(100, Math.round(1000 / Math.max(0.25, playerState.speed)));
  playTimer = setInterval(() => {
    playerState.elapsed += 1;
    if (playerState.elapsed >= totalSec) {
      playerState.elapsed = totalSec;
      setPlaying(false);
      if (playerState.sleepTimer === 'end') {
        playerState.sleepTimer = 'Off';
        showToast('Sleep timer paused playback at end of video');
      } else {
        triggerAutoplayNext();
      }
    }
    syncProgress();
  }, tickMs);
};

let bezelTimer = null;
const flashBezel = (svgIcon) => {
  const el = document.getElementById('player-bezel-flash');
  if (!el) return;
  el.innerHTML = svgIcon;
  el.classList.remove('is-flashing');
  void el.offsetWidth;
  el.classList.add('is-flashing');
  clearTimeout(bezelTimer);
  bezelTimer = setTimeout(() => el.classList.remove('is-flashing'), 560);
};

const syncAmbientGlow = () => {
  const glow = document.getElementById('player-ambient-glow');
  if (glow) glow.classList.toggle('is-active', Boolean(playerState.ambientMode));
};
syncAmbientGlow();

const setPlaying = (next, { flash = true } = {}) => {
  playerState.isPlaying = next;
  playerShell.classList.toggle('is-playing', playerState.isPlaying);
  showPlayerControls();
  document.getElementById('p-play').innerHTML = playerState.isPlaying ? icons.pauseSolid : icons.playSolid;
  document.getElementById('p-play').setAttribute('aria-label', playerState.isPlaying ? 'Pause (k)' : 'Play (k)');
  document.getElementById('player-center-badge').innerHTML = playerState.isPlaying ? icons.pauseSolid : icons.playSolid;
  if (flash) flashBezel(playerState.isPlaying ? icons.playSolid : icons.pauseSolid);
  // Sync real <video> element if present
  const videoEl = playerShell.querySelector('video');
  if (videoEl && !realVideoFailed) {
    videoEl.playbackRate = playerState.speed;
    if (playerState.isPlaying) {
      videoEl.play?.().catch(() => {
        if (!realVideoFailed) showToast('Playback blocked or format unsupported by browser');
      });
    } else {
      videoEl.pause?.();
    }
  }
  restartPlayInterval();
  syncQualityLoop();
};

const scheduleSleepTimer = (optId) => {
  clearTimeout(sleepTimeout);
  sleepTimeout = null;
  playerState.sleepTimer = optId;
  const opt = SLEEP_OPTIONS.find((o) => o.id === optId);
  if (opt && opt.minutes > 0) {
    sleepTimeout = setTimeout(() => {
      setPlaying(false);
      playerState.sleepTimer = 'Off';
      showToast('Sleep timer paused playback');
    }, opt.minutes * 60 * 1000);
    showToast(`Sleep timer set for ${opt.label}`);
  } else if (optId === 'end') {
    showToast('Sleep timer set to end of video');
  }
};

// ---------------------------------------------------------------------------
// Volume Control — Strictly collapsed by default; hover expands, leave collapses
// Clicking mute toggles audio WITHOUT locking slider expanded
// ---------------------------------------------------------------------------

const volPill = document.getElementById('p-volume-pill');
const muteBtn = document.getElementById('p-mute');
const volSlider = document.getElementById('p-volume');

const setVolumeExpanded = (expanded) => {
  playerState.volumeExpanded = Boolean(expanded);
  volPill.classList.toggle('is-expanded', playerState.volumeExpanded);
};

const syncAudioUi = () => {
  appState.player.muted = playerState.isMuted;
  appState.player.volume = Math.max(0, Math.min(1, playerState.volume / 100));
  const effectiveVol = playerState.isMuted ? 0 : playerState.volume;
  volSlider.value = String(effectiveVol);
  volSlider.setAttribute('aria-valuetext', effectiveVol === 0 ? 'Muted' : `${effectiveVol}%`);
  volSlider.style.setProperty('--vol-pct', `${effectiveVol}%`);
  muteBtn.setAttribute('aria-label', effectiveVol === 0 ? 'Unmute (m)' : 'Mute (m)');
  muteBtn.innerHTML =
    effectiveVol === 0
      ? icons.volumeMute
      : effectiveVol < 50
        ? icons.volumeLow
        : icons.volumeHigh;
  const videoEl = playerShell.querySelector('video');
  if (videoEl) {
    videoEl.muted = playerState.isMuted;
    videoEl.volume = Math.max(0, Math.min(1, playerState.volume / 100));
  }
};

// Explicitly collapsed on initial load
setVolumeExpanded(false);
syncAudioUi();

volPill.addEventListener('pointerenter', () => setVolumeExpanded(true));
volPill.addEventListener('pointerleave', () => {
  if (document.activeElement !== volSlider) setVolumeExpanded(false);
});
volSlider.addEventListener('focus', () => setVolumeExpanded(true));
volSlider.addEventListener('blur', () => {
  if (!volPill.matches(':hover')) setVolumeExpanded(false);
});

muteBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  if (playerState.isMuted || playerState.volume === 0) {
    playerState.isMuted = false;
    playerState.volume = playerState.lastNonZeroVolume > 0 ? playerState.lastNonZeroVolume : 80;
  } else {
    playerState.lastNonZeroVolume = playerState.volume;
    playerState.isMuted = true;
  }
  syncAudioUi();
  flashBezel(playerState.isMuted ? icons.volumeMute : icons.volumeHigh);
  // Remove button focus ring click persistence so it never locks open
  muteBtn.blur();
});

volSlider.addEventListener('input', () => {
  const nextVal = Math.max(0, Math.min(100, Number(volSlider.value)));
  playerState.volume = nextVal;
  if (nextVal > 0) {
    playerState.lastNonZeroVolume = nextVal;
    playerState.isMuted = false;
  } else {
    playerState.isMuted = true;
  }
  syncAudioUi();
});

document.getElementById('player-surface').addEventListener('click', () => setPlaying(!playerState.isPlaying));
document.getElementById('p-play').addEventListener('click', () => setPlaying(!playerState.isPlaying));

document.getElementById('p-chapter').addEventListener('click', () => {
  playerState.chaptersOpen = !playerState.chaptersOpen;
  document.getElementById('p-chapter').setAttribute('aria-expanded', String(playerState.chaptersOpen));
  renderChaptersPanel();
});

const autoplayBtn = document.getElementById('p-autoplay');
const syncAutoplayUi = () => {
  autoplayBtn.classList.toggle('is-off', !playerState.autoplayOn);
  autoplayBtn.setAttribute('aria-pressed', String(playerState.autoplayOn));
  autoplayBtn.setAttribute('data-tooltip', playerState.autoplayOn ? 'Autoplay is on' : 'Autoplay is off');
};
syncAutoplayUi();

autoplayBtn.addEventListener('click', () => {
  playerState.autoplayOn = !playerState.autoplayOn;
  appState.player.autoplay = playerState.autoplayOn;
  syncAutoplayUi();
  showToast(`Auto-play is ${playerState.autoplayOn ? 'on' : 'off'}`);
});

document.getElementById('p-cc').addEventListener('click', () => {
  playerState.subtitles = playerState.subtitles === 'Off' ? 'English' : 'Off';
  syncCcBanner();
  if (playerState.settingsOpen) renderPlayerSettings();
});

document.getElementById('p-mini').addEventListener('click', () => {
  showToast('Miniplayer is currently unavailable');
});

// ---------------------------------------------------------------------------
// Player Settings Menu & Submenus (never mutates setting when opening category)
// ---------------------------------------------------------------------------

const psMenu = document.getElementById('player-settings-menu');
const psTrigger = document.getElementById('p-settings');

let psTransitionTimer = null;

const setSettingsOpen = (open, resetSubmenu = true) => {
  playerState.settingsOpen = Boolean(open);
  if (!playerState.settingsOpen && resetSubmenu) playerState.activeSubmenu = null;
  clearTimeout(psTransitionTimer);
  psMenu.style.transition = '';
  psMenu.style.width = '';
  psMenu.style.height = '';
  psMenu.hidden = !playerState.settingsOpen;
  psTrigger.classList.toggle('is-settings-open', playerState.settingsOpen);
  psTrigger.setAttribute('aria-expanded', String(playerState.settingsOpen));
  if (playerState.settingsOpen) {
    psMenu.classList.remove('is-opening');
    void psMenu.offsetWidth;
    psMenu.classList.add('is-opening');
    renderPlayerSettings('none');
  }
};

const applyPlaybackSpeed = (speed) => {
  const clamped = Math.max(0.25, Math.min(2, Math.round(speed * 20) / 20));
  playerState.speed = clamped;
  const videoEl = playerShell.querySelector('video');
  if (videoEl) videoEl.playbackRate = clamped;
  restartPlayInterval();
  syncQualityLoop();
};

const submenuHeader = (title, actionLabel = '', actionId = '') => `
  <div class="ps-header">
    <button type="button" class="ps-back-btn" data-ps-back>
      ${icons.chevronLeft}
      <span>${title}</span>
    </button>
    ${actionLabel ? `<button type="button" class="ps-header-action" id="${actionId}">${actionLabel}</button>` : ''}
  </div>
`;

const optionRow = ({ attr, value, label, selected, hd = false }) => `
  <button type="button" class="ps-row ps-row-option${selected ? ' is-selected' : ''}" role="menuitemradio" aria-checked="${selected}" ${attr}="${value}">
    <span class="ps-check-slot" aria-hidden="true">${selected ? icons.check : ''}</span>
    <span class="ps-option-label"><span>${label}</span>${hd ? '<span class="ps-sup-hd">HD</span>' : ''}</span>
  </button>
`;

const renderPlayerSettings = (direction = 'none') => {
  const sub = playerState.activeSubmenu;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shouldAnimate = !reducedMotion && !psMenu.hidden && direction !== 'none';

  // Snapshot starting dimensions before swapping submenu content
  const prevRect = shouldAnimate ? psMenu.getBoundingClientRect() : null;
  const prevW = prevRect ? Math.round(prevRect.width) : 0;
  const prevH = prevRect ? Math.round(prevRect.height) : 0;

  clearTimeout(psTransitionTimer);
  psMenu.style.transition = '';
  psMenu.style.width = '';
  psMenu.style.height = '';
  psMenu.scrollTop = 0;

  if (sub === 'audio') {
    const original = AUDIO_TRACKS.filter((t) => t.section === 'original');
    const dubbed = AUDIO_TRACKS.filter((t) => t.section === 'auto');
    psMenu.innerHTML = `
      ${submenuHeader('Audio track')}
      ${original.map((t) => optionRow({ attr: 'data-audio', value: t.id, label: t.label, selected: playerState.audioTrack === t.id })).join('')}
      <div class="ps-section-label">Auto-dubbed</div>
      ${dubbed.map((t) => optionRow({ attr: 'data-audio', value: t.id, label: t.label, selected: playerState.audioTrack === t.id })).join('')}
    `;
    psMenu.querySelectorAll('[data-audio]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        playerState.audioTrack = btn.dataset.audio;
        playerState.activeSubmenu = null;
        renderPlayerSettings('back');
      });
    });
  } else if (sub === 'subtitles') {
    psMenu.innerHTML = `
      ${submenuHeader('Subtitles/CC', 'Options', 'ps-sub-options-btn')}
      ${SUBTITLE_OPTIONS.map((o) => optionRow({ attr: 'data-subtitle', value: o.id, label: o.label, selected: playerState.subtitles === o.id })).join('')}
    `;
    psMenu.querySelector('#ps-sub-options-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      playerState.activeSubmenu = 'subtitles-options';
      renderPlayerSettings('forward');
    });
    psMenu.querySelectorAll('[data-subtitle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        playerState.subtitles = btn.dataset.subtitle;
        syncCcBanner();
        playerState.activeSubmenu = null;
        renderPlayerSettings('back');
      });
    });
  } else if (sub === 'subtitles-options') {
    psMenu.innerHTML = `
      ${submenuHeader('Subtitle options')}
      <div class="ps-section-label">Font size</div>
      ${['75%', '100%', '125%'].map((sz) => optionRow({ attr: 'data-sub-size', value: sz, label: sz, selected: playerState.subtitleFontSize === sz })).join('')}
      <div class="ps-section-label">Background opacity</div>
      ${['50%', '80%', '100%'].map((op) => optionRow({ attr: 'data-sub-opacity', value: op, label: op, selected: playerState.subtitleBgOpacity === op })).join('')}
    `;
    psMenu.querySelectorAll('[data-sub-size]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        playerState.subtitleFontSize = btn.dataset.subSize;
        syncCcBanner();
        renderPlayerSettings('none');
      });
    });
    psMenu.querySelectorAll('[data-sub-opacity]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        playerState.subtitleBgOpacity = btn.dataset.subOpacity;
        syncCcBanner();
        renderPlayerSettings('none');
      });
    });
  } else if (sub === 'sleep') {
    psMenu.innerHTML = `
      ${submenuHeader('Sleep timer')}
      ${SLEEP_OPTIONS.map((o) => optionRow({ attr: 'data-sleep', value: o.id, label: o.label, selected: playerState.sleepTimer === o.id })).join('')}
    `;
    psMenu.querySelectorAll('[data-sleep]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        scheduleSleepTimer(btn.dataset.sleep);
        playerState.activeSubmenu = null;
        renderPlayerSettings('back');
      });
    });
  } else if (sub === 'speed') {
    const pct = ((playerState.speed - 0.25) / (2 - 0.25)) * 100;
    const primaryChips = [1, 1.25, 1.5, 2];
    const fineChips = [0.25, 0.5, 0.75, 1.75];
    psMenu.innerHTML = `
      ${submenuHeader('Playback speed')}
      <div class="ps-speed-panel">
        <div class="ps-speed-readout" id="ps-speed-readout">${playerState.speed.toFixed(2)}x</div>
        <div class="ps-speed-slider-row">
          <button type="button" class="ps-speed-step-btn" id="ps-speed-minus" aria-label="Decrease speed" ${playerState.speed <= 0.25 ? 'disabled' : ''}>−</button>
          <input type="range" class="ps-speed-range" id="ps-speed-range" min="0.25" max="2" step="0.05" value="${playerState.speed}" style="--spd-pct:${pct}%" aria-label="Playback speed" aria-valuetext="${Math.abs(playerState.speed - 1) < 0.01 ? 'Normal (1.00x)' : `${playerState.speed.toFixed(2)}x`}" />
          <button type="button" class="ps-speed-step-btn" id="ps-speed-plus" aria-label="Increase speed" ${playerState.speed >= 2 ? 'disabled' : ''}>+</button>
        </div>
        <div class="ps-speed-chips">
          ${primaryChips.map((val) => `
            <div class="ps-speed-chip-wrap">
              <button type="button" class="ps-speed-chip${Math.abs(playerState.speed - val) < 0.01 ? ' is-active' : ''}" data-speed="${val}">${val === 1 ? '1.0' : val}</button>
              ${val === 1 ? '<span class="ps-speed-sublabel">Normal</span>' : ''}
            </div>`).join('')}
        </div>
        <div class="ps-speed-chips">
          ${fineChips.map((val) => `
            <button type="button" class="ps-speed-chip${Math.abs(playerState.speed - val) < 0.01 ? ' is-active' : ''}" data-speed="${val}">${val}x</button>`).join('')}
        </div>
      </div>
    `;

    const rangeEl = psMenu.querySelector('#ps-speed-range');
    const readoutEl = psMenu.querySelector('#ps-speed-readout');
    const minusEl = psMenu.querySelector('#ps-speed-minus');
    const plusEl = psMenu.querySelector('#ps-speed-plus');

    const updateSpeedUiLive = () => {
      const p = ((playerState.speed - 0.25) / (2 - 0.25)) * 100;
      const spdText = `${playerState.speed.toFixed(2)}x`;
      readoutEl.textContent = spdText;
      rangeEl.value = String(playerState.speed);
      rangeEl.setAttribute('aria-valuetext', Math.abs(playerState.speed - 1) < 0.01 ? 'Normal (1.00x)' : spdText);
      rangeEl.style.setProperty('--spd-pct', `${p}%`);
      minusEl.disabled = playerState.speed <= 0.25;
      plusEl.disabled = playerState.speed >= 2;
      psMenu.querySelectorAll('[data-speed]').forEach((chip) => {
        chip.classList.toggle('is-active', Math.abs(playerState.speed - Number(chip.dataset.speed)) < 0.01);
      });
    };

    rangeEl.addEventListener('input', (e) => {
      e.stopPropagation();
      applyPlaybackSpeed(Number(rangeEl.value));
      updateSpeedUiLive();
    });
    minusEl.addEventListener('click', (e) => {
      e.stopPropagation();
      applyPlaybackSpeed(playerState.speed - 0.25);
      updateSpeedUiLive();
    });
    plusEl.addEventListener('click', (e) => {
      e.stopPropagation();
      applyPlaybackSpeed(playerState.speed + 0.25);
      updateSpeedUiLive();
    });
    psMenu.querySelectorAll('[data-speed]').forEach((chip) => {
      chip.addEventListener('click', (e) => {
        e.stopPropagation();
        applyPlaybackSpeed(Number(chip.dataset.speed));
        updateSpeedUiLive();
      });
    });
  } else if (sub === 'quality') {
    const availableQualities = getAvailableQualities();
    psMenu.innerHTML = `
      ${submenuHeader('Quality')}
      ${availableQualities.map((q) => optionRow({ attr: 'data-quality', value: q.id, label: q.label, selected: playerState.quality === q.id, hd: q.hd })).join('')}
    `;
    psMenu.querySelectorAll('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        playerState.quality = btn.dataset.quality;
        appState.player.quality = playerState.quality;
        syncHdBadge();
        syncQualityLoop();
        playerState.activeSubmenu = null;
        renderPlayerSettings('back');
      });
    });
  } else {
    // Main Settings Menu — exact 8 rows, icons, order & Auto (<nativeHeight> HD) formatting
    const toggleRow = (iconHtml, key, label) => `
      <button type="button" class="ps-row" role="switch" aria-checked="${playerState[key]}" data-ps-toggle="${key}">
        <span class="ps-row-lead">${iconHtml}<span>${label}</span></span>
        <span class="ps-switch" aria-hidden="true"></span>
      </button>`;
    const navRow = (iconHtml, target, label, valHtml) => `
      <button type="button" class="ps-row" data-ps-open="${target}" aria-haspopup="true">
        <span class="ps-row-lead">${iconHtml}<span>${label}</span></span>
        <span class="ps-val"><span>${valHtml}</span>${icons.psChevronRight}</span>
      </button>`;

    const audioMeta = AUDIO_TRACKS.find((t) => t.id === playerState.audioTrack);
    const sleepMeta = SLEEP_OPTIONS.find((s) => s.id === playerState.sleepTimer);
    const availableQualities = getAvailableQualities();
    const topQuality = availableQualities.find((q) => q.height > 0) || QUALITY_OPTIONS[2];
    const qualityMeta = availableQualities.find((q) => q.id === playerState.quality);
    const qualityDisplay =
      playerState.quality === 'Auto'
        ? `Auto (${topQuality.label}${topQuality.hd ? '<sup>HD</sup>' : ''})`
        : qualityMeta
          ? `${qualityMeta.label}${qualityMeta.hd ? '<sup>HD</sup>' : ''}`
          : 'Auto';

    psMenu.innerHTML = [
      toggleRow(icons.psStableVolume, 'stableVolume', 'Stable volume'),
      toggleRow(icons.psVoiceBoost, 'voiceBoost', 'Voice boost'),
      toggleRow(icons.psAmbientMode, 'ambientMode', 'Ambient mode'),
      navRow(icons.psAudioTrack, 'audio', 'Audio track', audioMeta ? audioMeta.label : 'English (US) original'),
      navRow(icons.psSubtitles, 'subtitles', 'Subtitles/CC', playerState.subtitles),
      navRow(icons.psSleepTimer, 'sleep', 'Sleep timer', sleepMeta ? sleepMeta.label : 'Off'),
      navRow(icons.psSpeed, 'speed', 'Playback speed', formatSpeedSummary(playerState.speed)),
      navRow(icons.psQuality, 'quality', 'Quality', qualityDisplay),
    ].join('');

    psMenu.querySelectorAll('[data-ps-toggle]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const k = btn.dataset.psToggle;
        playerState[k] = !playerState[k];
        if (k === 'ambientMode') {
          appState.player.ambientMode = playerState[k];
          syncAmbientGlow();
        }
        renderPlayerSettings('none');
      });
    });

    psMenu.querySelectorAll('[data-ps-open]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        playerState.activeSubmenu = btn.dataset.psOpen;
        renderPlayerSettings('forward');
      });
    });
  }

  psMenu.querySelector('[data-ps-back]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    playerState.activeSubmenu = playerState.activeSubmenu === 'subtitles-options' ? 'subtitles' : null;
    renderPlayerSettings('back');
  });

  // Wrap rendered nodes (preserving listeners) & run visible FLIP width/height morph
  if (shouldAnimate) {
    const inner = document.createElement('div');
    inner.className = `ps-view-inner ${direction === 'forward' ? 'is-slide-forward' : 'is-slide-back'}`;
    while (psMenu.firstChild) inner.append(psMenu.firstChild);
    psMenu.append(inner);

    const nextRect = psMenu.getBoundingClientRect();
    const nextW = Math.round(nextRect.width);
    const nextH = Math.round(nextRect.height);

    if (prevW && prevH && (Math.abs(nextW - prevW) > 1 || Math.abs(nextH - prevH) > 1)) {
      psMenu.style.transition = 'none';
      psMenu.style.width = `${prevW}px`;
      psMenu.style.height = `${prevH}px`;
      void psMenu.offsetWidth; // force layout commit at starting frame
      psMenu.style.transition = 'width 240ms cubic-bezier(0.2, 0, 0, 1), height 240ms cubic-bezier(0.2, 0, 0, 1)';
      psMenu.style.width = `${nextW}px`;
      psMenu.style.height = `${nextH}px`;
      psTransitionTimer = window.setTimeout(() => {
        psMenu.style.transition = '';
        psMenu.style.width = '';
        psMenu.style.height = '';
      }, 270);
    }
  }
};

// Prevent clicks inside settings menu from triggering outside-click dismissal
psMenu.addEventListener('click', (e) => e.stopPropagation());

// Keyboard arrow navigation (Up/Down/Home/End) inside settings menu + focus restore
psMenu.addEventListener('keydown', (e) => {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  const items = [...psMenu.querySelectorAll('button:not(:disabled)')];
  if (items.length === 0) return;
  const idx = items.indexOf(document.activeElement);
  const nextIdx =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? items.length - 1
        : (idx + (e.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
  e.preventDefault();
  e.stopPropagation();
  items[nextIdx].focus({ preventScroll: true });
});

psTrigger.addEventListener('click', (e) => {
  e.stopPropagation();
  setSettingsOpen(!playerState.settingsOpen, true);
});

psTrigger.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown' && !playerState.settingsOpen) {
    e.preventDefault();
    setSettingsOpen(true, true);
    psMenu.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }
});

document.addEventListener('click', (e) => {
  if (playerState.settingsOpen && !psMenu.contains(e.target) && !psTrigger.contains(e.target)) {
    setSettingsOpen(false, true);
  }
}, { signal });

document.getElementById('p-theatre').addEventListener('click', () => {
  playerState.theatreMode = !playerState.theatreMode;
  storage.setTheatreMode(playerState.theatreMode);
  syncTheatre();
});

document.getElementById('p-full').addEventListener('click', () => {
  if (!document.fullscreenElement) playerShell.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
});

const progressEl = document.getElementById('player-progress');
const hoverFillEl = document.getElementById('player-hover-fill');
const seekPreviewEl = document.getElementById('player-seek-preview');
const seekTimeEl = document.getElementById('player-seek-time');
const seekChapterEl = document.getElementById('player-seek-chapter');
const seekCanvasEl = document.getElementById('player-seek-canvas');
const seekImgEl = document.getElementById('player-seek-img');
const seekCtx = seekCanvasEl?.getContext('2d', { alpha: false }) || null;

let previewVideoEl = null;
let pendingPreviewSec = null;

function ensurePreviewVideo() {
  if (previewVideoEl || !video.videoUrl) return previewVideoEl;
  previewVideoEl = document.createElement('video');
  previewVideoEl.src = video.videoUrl;
  previewVideoEl.muted = true;
  previewVideoEl.playsInline = true;
  previewVideoEl.preload = 'metadata';
  previewVideoEl.addEventListener('loadedmetadata', () => {
    if (pendingPreviewSec !== null) {
      const next = pendingPreviewSec;
      pendingPreviewSec = null;
      try { previewVideoEl.currentTime = next; } catch {}
    }
  }, { signal });
  previewVideoEl.addEventListener('seeked', () => {
    if (seekCanvasEl && seekCtx && previewVideoEl.readyState >= 2 && previewVideoEl.videoWidth > 0) {
      seekCtx.drawImage(previewVideoEl, 0, 0, seekCanvasEl.width, seekCanvasEl.height);
      seekCanvasEl.hidden = false;
      if (seekImgEl) seekImgEl.hidden = true;
    }
    if (pendingPreviewSec !== null && Math.abs(previewVideoEl.currentTime - pendingPreviewSec) > 0.6) {
      const next = pendingPreviewSec;
      pendingPreviewSec = null;
      try { previewVideoEl.currentTime = next; } catch {}
    } else {
      pendingPreviewSec = null;
    }
  }, { signal });
  return previewVideoEl;
}

progressEl.addEventListener('pointerenter', () => {
  ensurePreviewVideo();
});

progressEl.addEventListener('pointermove', (e) => {
  const pv = ensurePreviewVideo();
  const r = progressEl.getBoundingClientRect();
  const ratio = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
  const hoverSec = ratio * totalSec;
  hoverFillEl.style.width = `${ratio * 100}%`;
  seekPreviewEl.hidden = false;
  seekTimeEl.textContent = formatTime(hoverSec);
  let chMatch = CHAPTERS[0];
  for (const ch of CHAPTERS) {
    if (hoverSec >= ch.time) chMatch = ch;
  }
  seekChapterEl.textContent = chMatch.title;
  const clampedPct = Math.max(8, Math.min(92, ratio * 100));
  seekPreviewEl.style.left = `${clampedPct}%`;

  if (pv) {
    if (pv.readyState < 1 || pv.seeking) {
      pendingPreviewSec = hoverSec;
    } else if (Math.abs(pv.currentTime - hoverSec) > 0.45) {
      try { pv.currentTime = hoverSec; } catch {}
    }
  }
});
progressEl.addEventListener('pointerleave', () => {
  hoverFillEl.style.width = '0%';
  seekPreviewEl.hidden = true;
});
progressEl.addEventListener('click', (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  seekTo(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * totalSec);
});

document.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') {
    if (playerState.settingsOpen) {
      setSettingsOpen(false, true);
      psTrigger.focus({ preventScroll: true });
    }
    return;
  }
  if (e.key === 'ArrowLeft') {
    e.preventDefault();
    seekTo(playerState.elapsed - 5);
    flashBezel(icons.rewind10);
    return;
  }
  if (e.key === 'ArrowRight') {
    e.preventDefault();
    seekTo(playerState.elapsed + 5);
    flashBezel(icons.forward10);
    return;
  }
  if (e.key === '<' || e.key === '>') {
    const speeds = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
    const idx = speeds.findIndex((s) => Math.abs(s - playerState.speed) < 0.01);
    const cur = idx >= 0 ? idx : 3;
    const nextIdx = e.key === '>' ? Math.min(speeds.length - 1, cur + 1) : Math.max(0, cur - 1);
    applyPlaybackSpeed(speeds[nextIdx]);
    showToast(`Playback speed: ${formatSpeedSummary(playerState.speed)}`);
    if (playerState.settingsOpen) renderPlayerSettings('none');
    return;
  }
  const k = e.key.toLowerCase();
  if (k === 'k' || (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON')) {
    e.preventDefault();
    setPlaying(!playerState.isPlaying);
  } else if (k === 'j') {
    seekTo(playerState.elapsed - 10);
    flashBezel(icons.rewind10);
  } else if (k === 'l') {
    seekTo(playerState.elapsed + 10);
    flashBezel(icons.forward10);
  } else if (k === 'm') {
    if (playerState.isMuted || playerState.volume === 0) {
      playerState.isMuted = false;
      playerState.volume = playerState.lastNonZeroVolume > 0 ? playerState.lastNonZeroVolume : 80;
    } else {
      playerState.lastNonZeroVolume = playerState.volume;
      playerState.isMuted = true;
    }
    syncAudioUi();
    flashBezel(playerState.isMuted ? icons.volumeMute : icons.volumeHigh);
  } else if (k === 'c') {
    playerState.subtitles = playerState.subtitles === 'Off' ? 'English' : 'Off';
    syncCcBanner();
    if (playerState.settingsOpen) renderPlayerSettings();
  } else if (k === 't') {
    playerState.theatreMode = !playerState.theatreMode;
    storage.setTheatreMode(playerState.theatreMode);
    syncTheatre();
  } else if (k === 'f') {
    if (!document.fullscreenElement) playerShell.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  } else if (/^[0-9]$/.test(k)) {
    seekTo((Number(k) / 10) * totalSec);
  }
}, { signal });

syncCcBanner();
syncHdBadge();

// ---------------------------------------------------------------------------
// Metadata, Mainstage 40px Action Row & Description
// ---------------------------------------------------------------------------

const metaEl = document.getElementById('watch-meta');
let likeBase = 48200;
let isLiked = storage.isLiked(video.id);
let isDisliked = storage.isDisliked(video.id);
let isSub = storage.isSubscribed(video.channelId);
let inWatchLater = storage.getWatchLater().includes(video.id);
let descExpanded = false;

const fmtCount = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n));

// Safe rich text helper turning timestamps (e.g. 0:45 or 01:24) into seek buttons
function parseTimestampSeconds(stamp) {
  const parts = stamp.split(':').map(Number);
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function appendRichTimestampText(container, text) {
  const re = /\b(?:\d{1,2}:)?[0-5]?\d:[0-5]\d\b/g;
  let lastIdx = 0;
  let match;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIdx) {
      container.append(document.createTextNode(text.slice(lastIdx, match.index)));
    }
    const sec = parseTimestampSeconds(match[0]);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'yt-timestamp-link';
    btn.textContent = match[0];
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      seekTo(sec);
      flashBezel(icons.playSolid);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    container.append(btn);
    lastIdx = re.lastIndex;
  }
  if (lastIdx < text.length) {
    container.append(document.createTextNode(text.slice(lastIdx)));
  }
}

function openShareModal() {
  document.getElementById('yt-share-dialog')?.remove();
  const dlg = document.createElement('dialog');
  dlg.id = 'yt-share-dialog';
  dlg.className = 'yt-modal-dialog yt-share-dialog';

  const acct = getAccountById(storage.getActiveAccountId());
  const baseUrl = new URL(`./watch.html?v=${encodeURIComponent(video.id)}`, window.location.href);
  const startSec = Math.floor(playerState.elapsed);
  const buildUrl = (includeStart) => {
    const u = new URL(baseUrl.href);
    if (includeStart && startSec > 0) u.searchParams.set('t', String(startSec));
    else u.searchParams.delete('t');
    return u.href;
  };

  const shareItems = [
    {
      id: 'embed',
      label: 'Embed',
      cls: 'is-embed',
      svg: `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="none" stroke="#606060" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" d="m8.5 7.5-4.5 4.5 4.5 4.5m7-9 4.5 4.5-4.5 4.5"/></svg>`,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      cls: 'is-wa',
      svg: `<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="#ffffff" d="M12.04 3.5a8.45 8.45 0 0 0-7.24 12.82L3.5 20.5l4.32-1.26A8.46 8.46 0 1 0 12.04 3.5Zm0 15.44a6.94 6.94 0 0 1-3.54-.97l-.25-.15-2.56.75.77-2.49-.16-.26a6.96 6.96 0 1 1 5.74 3.12Zm3.82-5.2c-.21-.1-1.24-.61-1.43-.68-.19-.07-.33-.1-.47.1-.14.21-.54.68-.66.82-.12.14-.24.16-.45.05-.21-.1-.88-.32-1.67-1.03-.62-.55-1.04-1.23-1.16-1.44-.12-.21-.01-.32.09-.42.09-.09.21-.24.31-.36.1-.12.14-.21.21-.35.07-.14.03-.26-.02-.36-.05-.1-.47-1.14-.65-1.56-.17-.41-.34-.35-.47-.36h-.4c-.14 0-.36.05-.55.26-.19.21-.72.7-.72 1.71 0 1 .74 1.98.84 2.11.1.14 1.45 2.21 3.51 3.1.49.21.87.34 1.17.43.49.16.94.13 1.29.08.39-.06 1.24-.51 1.41-1 .17-.49.17-.9.12-1-.05-.09-.19-.14-.4-.24Z"/></svg>`,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      cls: 'is-fb',
      svg: `<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="#ffffff" d="M13.5 21v-8.1h2.7l.4-3.1h-3.1V7.8c0-.9.25-1.5 1.55-1.5h1.65V3.5c-.3-.04-1.27-.12-2.41-.12-2.39 0-4.02 1.45-4.02 4.13v2.3H7.6v3.1h2.67V21h3.23Z"/></svg>`,
    },
    {
      id: 'x',
      label: 'X',
      cls: 'is-x',
      svg: `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="#ffffff" d="M17.85 3.5h3.07l-6.7 7.66L22.1 20.5h-6.17l-4.83-6.32L5.57 20.5H2.5l7.17-8.2L2.1 3.5h6.33l4.36 5.77L17.85 3.5Zm-1.08 15.16h1.7L7.5 5.25H5.68l11.09 13.41Z"/></svg>`,
    },
    {
      id: 'messages',
      label: 'Messages',
      cls: 'is-msg',
      svg: `<svg viewBox="0 0 24 24" width="32" height="32" aria-hidden="true"><path fill="#3b78f5" d="M12 4.5C7 4.5 3 7.85 3 12c0 2.13 1.07 4.05 2.78 5.42-.14 1.05-.6 2.18-1.15 2.86-.09.12-.01.3.14.28 1.5-.19 3-.79 4.03-1.45.99.26 2.06.39 3.2.39 5 0 9-3.35 9-7.5s-4-7.5-9-7.5Z"/></svg>`,
    },
    {
      id: 'email',
      label: 'Email',
      cls: 'is-email',
      svg: `<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="#ffffff" d="M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Zm0 2 8 5 8-5H4Zm0 8h16V9.7l-7.47 4.67a1 1 0 0 1-1.06 0L4 9.7V16Z"/></svg>`,
    },
    {
      id: 'reddit',
      label: 'Reddit',
      cls: 'is-reddit',
      svg: `<svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path fill="#ffffff" d="M19.8 12.1a2.1 2.1 0 0 0-3.55-1.5c-1.14-.8-2.66-1.32-4.35-1.38l.74-3.48 2.42.51a1.5 1.5 0 1 0 .16-.75l-2.7-.57a.4.4 0 0 0-.47.3l-.83 3.9c-1.72.05-3.27.56-4.43 1.38a2.1 2.1 0 1 0-2.32 3.43 4.2 4.2 0 0 0-.05.64c0 3.04 3.4 5.5 7.58 5.5s7.58-2.46 7.58-5.5c0-.21-.02-.43-.06-.64a2.1 2.1 0 0 0 .28-1.74ZM8.5 13.75a1.25 1.25 0 1 1 2.5 0 1.25 1.25 0 0 1-2.5 0Zm6.94 3.3c-.86.86-2.49.92-3.44.92s-2.58-.06-3.44-.92a.4.4 0 0 1 .56-.56c.54.54 1.69.73 2.88.73s2.34-.19 2.88-.73a.4.4 0 0 1 .56.56Zm-.19-2.05a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Z"/></svg>`,
    },
    {
      id: 'pinterest',
      label: 'Pinterest',
      cls: 'is-pin',
      svg: `<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path fill="#ffffff" d="M12.04 3C6.8 3 4 6.72 4 10.22c0 2.13 1.15 4.02 2.9 4.72.27.11.41.06.47-.17l.37-1.48c.04-.16.02-.25-.1-.4-.53-.65-.9-1.85-.9-2.97 0-2.87 2.15-5.64 5.8-5.64 3.16 0 5.38 2.15 5.38 5.23 0 3.48-1.76 5.9-4.05 5.9-1.26 0-2.2-.1-1.9-2.29.36-1.52 1.06-3.16 1.06-4.26 0-.98-.53-1.8-1.62-1.8-1.28 0-2.32 1.33-2.32 3.1 0 1.13.38 1.9.38 1.9l-1.5 6.38c-.45 1.9-.07 4.23-.04 4.46.02.14.19.17.27.07.11-.14 1.56-1.93 2.05-3.71l.65-2.5c.35.67 1.36 1.23 2.44 1.23 3.21 0 5.52-2.95 5.52-6.62C20.06 6.23 16.72 3 12.04 3Z"/></svg>`,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      cls: 'is-in',
      svg: `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#ffffff" d="M6.94 8.5H3.56V19h3.38V8.5ZM5.25 3.5a1.96 1.96 0 1 0 0 3.92 1.96 1.96 0 0 0 0-3.92ZM20.44 12.97c0-3.1-1.66-4.72-4.14-4.72-1.88 0-2.72 1.03-3.19 1.76V8.5H9.74c.05.97 0 10.5 0 10.5h3.37v-5.86c0-.32.02-.64.12-.86.26-.64.84-1.3 1.82-1.3 1.29 0 1.81.98 1.81 2.42V19h3.38l.2-6.03Z"/></svg>`,
    },
  ];

  dlg.innerHTML = `
    <button type="button" class="icon-btn yt-share-close" aria-label="Close">${icons.close}</button>
    <div class="yt-share-post-sec">
      <div class="yt-share-post-heading">Share in a post</div>
      <button type="button" class="yt-share-create-post-btn" id="yt-share-create-post">Create post</button>
      <div class="yt-share-subs-note">${acct.subscribersLabel || 'No subscribers'}</div>
    </div>
    <div class="yt-share-divider"></div>
    <div class="yt-share-main-sec">
      <div class="yt-share-heading">Share</div>
      <div class="yt-share-carousel-wrap">
        <button type="button" class="yt-share-arrow is-left" id="yt-share-prev" aria-label="Scroll left" hidden>${icons.chevronLeft}</button>
        <div class="yt-share-targets" id="yt-share-scroller">
          ${shareItems
            .map(
              (item) => `
            <button type="button" class="yt-share-target" data-st="${item.id}">
              <span class="yt-share-orb ${item.cls}">${item.svg}</span>
              <span>${item.label}</span>
            </button>`,
            )
            .join('')}
        </div>
        <button type="button" class="yt-share-arrow is-right" id="yt-share-next" aria-label="Scroll right">${icons.chevronRight}</button>
      </div>
      <div class="yt-share-url-row">
        <input type="text" id="yt-share-url" readonly aria-label="Video link" />
        <button type="button" class="yt-share-copy-btn" id="yt-share-copy">Copy</button>
      </div>
    </div>
    <div class="yt-share-divider"></div>
    <label class="yt-share-start-row">
      <input type="checkbox" id="yt-share-start-cb" />
      <span class="yt-share-start-label">Start at</span>
      <span class="yt-share-start-time" id="yt-share-start-time">${formatTime(startSec)}</span>
    </label>
  `;

  document.body.append(dlg);

  const scroller = dlg.querySelector('#yt-share-scroller');
  const prevBtn = dlg.querySelector('#yt-share-prev');
  const nextBtn = dlg.querySelector('#yt-share-next');
  const syncArrows = () => {
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    prevBtn.hidden = scroller.scrollLeft <= 4;
    nextBtn.hidden = maxScroll <= 4 || scroller.scrollLeft >= maxScroll - 4;
  };
  prevBtn.addEventListener('click', () => scroller.scrollBy({ left: -240, behavior: 'smooth' }));
  nextBtn.addEventListener('click', () => scroller.scrollBy({ left: 240, behavior: 'smooth' }));
  scroller.addEventListener('scroll', syncArrows, { passive: true });

  const urlInput = dlg.querySelector('#yt-share-url');
  const startCb = dlg.querySelector('#yt-share-start-cb');
  const startTimeEl = dlg.querySelector('#yt-share-start-time');
  urlInput.value = buildUrl(false);
  startCb.addEventListener('change', () => {
    urlInput.value = buildUrl(startCb.checked);
    startTimeEl.classList.toggle('is-active', startCb.checked);
  });

  dlg.querySelector('#yt-share-create-post').addEventListener('click', () => {
    dlg.close();
    navigate(`./channel.html?c=${encodeURIComponent(acct.channelId || acct.id)}`);
  });

  dlg.querySelector('#yt-share-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(urlInput.value); } catch {}
    showToast('Link copied to clipboard');
  });

  dlg.querySelectorAll('[data-st]').forEach((b) => {
    b.addEventListener('click', () => {
      if (b.dataset.st === 'embed') {
        const snippet = `<iframe width="560" height="315" src="${urlInput.value}" title="${video.title}" allowfullscreen></iframe>`;
        navigator.clipboard?.writeText?.(snippet).catch(() => {});
        showToast('Embed code copied to clipboard');
      } else {
        navigator.clipboard?.writeText?.(urlInput.value).catch(() => {});
        showToast('Share link copied to clipboard');
      }
    });
  });

  dlg.querySelector('.yt-share-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
  requestAnimationFrame(syncArrows);
}

function openSaveToPlaylistModal(anchorBtn) {
  document.getElementById('yt-save-pl-popover')?.remove();
  const pop = document.createElement('div');
  pop.id = 'yt-save-pl-popover';
  pop.className = 'yt-save-pl-popover';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', 'Save to');

  let showCreate = false;
  const closePop = () => {
    pop.remove();
    document.removeEventListener('pointerdown', onOutside, true);
    document.removeEventListener('keydown', onEsc);
  };
  const onOutside = (e) => {
    if (!pop.contains(e.target) && !anchorBtn?.contains(e.target)) closePop();
  };
  const onEsc = (e) => {
    if (e.key === 'Escape') closePop();
  };

  const renderList = () => {
    const wlIds = storage.getWatchLater();
    const inWL = wlIds.includes(video.id);
    const wlThumb = wlIds.map(getVideoById).find((v) => v?.thumbnail)?.thumbnail || '';
    const customLists = storage.getCustomPlaylists();

    pop.innerHTML = `
      <div class="yt-save-pl-head">Save to...</div>
      <div class="yt-save-pl-list">
        <button type="button" class="yt-save-pl-item" data-pl-wl="1" aria-pressed="${inWL}">
          <span class="yt-save-pl-thumb">${wlThumb ? `<img src="${wlThumb}" alt="" />` : ''}</span>
          <span class="yt-save-pl-info">
            <span class="yt-save-pl-title">Watch later</span>
            <span class="yt-save-pl-vis">Private</span>
          </span>
          <span class="yt-save-pl-mark">${inWL ? icons.watchBookmarkFilled : icons.watchBookmarkOutline}</span>
        </button>
        ${customLists.map((pl) => {
          const saved = (pl.videoIds || []).includes(video.id);
          const plThumb = (pl.videoIds || []).map(getVideoById).find((v) => v?.thumbnail)?.thumbnail || '';
          return `
            <button type="button" class="yt-save-pl-item" data-pl-id="${pl.id}" aria-pressed="${saved}">
              <span class="yt-save-pl-thumb">${plThumb ? `<img src="${plThumb}" alt="" />` : ''}</span>
              <span class="yt-save-pl-info">
                <span class="yt-save-pl-title"></span>
                <span class="yt-save-pl-vis">${pl.visibility || 'Private'}</span>
              </span>
              <span class="yt-save-pl-mark">${saved ? icons.watchBookmarkFilled : icons.watchBookmarkOutline}</span>
            </button>
          `;
        }).join('')}
      </div>
      ${showCreate ? `
        <form class="yt-save-pl-create" id="yt-save-pl-form">
          <label class="yt-modal-field">
            <span>Name</span>
            <input type="text" id="yt-new-pl-name" placeholder="Enter playlist name..." required maxlength="80" />
          </label>
          <label class="yt-modal-field">
            <span>Privacy</span>
            <select id="yt-new-pl-vis">
              <option value="Private">Private</option>
              <option value="Public">Public</option>
            </select>
          </label>
          <div class="yt-modal-actions">
            <button type="button" class="yt-pill-btn secondary" id="yt-new-pl-cancel">Cancel</button>
            <button type="submit" class="yt-pill-btn primary">Create</button>
          </div>
        </form>
      ` : `
        <div class="yt-save-pl-foot">
          <button type="button" class="yt-save-pl-new-pill" id="yt-save-pl-new-btn">${icons.plus}<span>New playlist</span></button>
        </div>
      `}
    `;

    customLists.forEach((pl, idx) => {
      const titles = pop.querySelectorAll('[data-pl-id] .yt-save-pl-title');
      if (titles[idx]) titles[idx].textContent = pl.title;
    });

    pop.querySelector('[data-pl-wl]').addEventListener('click', () => {
      inWatchLater = storage.toggleWatchLater(video.id);
      renderMeta();
      renderList();
      showToast(inWatchLater ? 'Saved to Watch later' : 'Removed from Watch later');
    });

    pop.querySelectorAll('[data-pl-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const added = storage.toggleVideoInPlaylist(btn.dataset.plId, video.id);
        renderList();
        showToast(added ? 'Saved to playlist' : 'Removed from playlist');
      });
    });

    pop.querySelector('#yt-save-pl-new-btn')?.addEventListener('click', () => {
      showCreate = true;
      renderList();
      pop.querySelector('#yt-new-pl-name')?.focus();
    });

    pop.querySelector('#yt-new-pl-cancel')?.addEventListener('click', () => {
      showCreate = false;
      renderList();
    });

    pop.querySelector('#yt-save-pl-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = pop.querySelector('#yt-new-pl-name').value.trim();
      const vis = pop.querySelector('#yt-new-pl-vis').value;
      if (!name) return;
      storage.createCustomPlaylist(name, vis, video.id);
      showCreate = false;
      renderList();
      showToast(`Created "${name}"`);
    });
  };

  document.body.append(pop);
  renderList();

  if (anchorBtn) {
    const r = anchorBtn.getBoundingClientRect();
    const pRect = pop.getBoundingClientRect();
    const left = Math.max(8, Math.min(window.innerWidth - pRect.width - 12, r.right - pRect.width));
    const top = Math.max(8, r.top - pRect.height - 10);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  setTimeout(() => {
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onEsc);
  }, 0);
}

const renderMeta = () => {
  const likesCount = likeBase + (isLiked ? 1 : 0);
  const ownerAvatar = video.avatars?.[0] || getChannelById(video.channelId)?.avatar || '';
  const notifPref = storage.getChannelNotifPref(video.channelId);
  const bellIcon = notifPref === 'all' ? icons.bellRing : notifPref === 'none' ? icons.bellOff : icons.bellFilled;

  metaEl.innerHTML = `
    <h1 class="watch-title"></h1>
    <div class="watch-top-row">
      <div class="watch-owner">
        <a class="watch-owner-avatar${ownerAvatar ? '' : ' avatar-placeholder'}" href="./channel.html?c=${encodeURIComponent(video.channelId)}" aria-label="${video.channelName}">${ownerAvatar ? `<img src="${ownerAvatar}" alt="" />` : ''}</a>
        <div class="watch-owner-info">
          <a class="watch-owner-name" href="./channel.html?c=${encodeURIComponent(video.channelId)}">
            <span></span>
            ${video.verified ? `<span class="channel-verified">${icons.verified}</span>` : ''}
          </a>
          <span class="watch-owner-subs">${isSub ? '1.21m subscribers' : '1.2m subscribers'}</span>
        </div>
        <div class="watch-owner-btns">
          <button type="button" id="w-join-btn" class="join-btn">Join</button>
          <div class="watch-sub-wrap">
            <button type="button" id="w-sub-btn" class="subscribe-btn${isSub ? ' is-subscribed has-bell' : ''}" aria-haspopup="${isSub ? 'menu' : 'false'}" aria-expanded="false">
              ${isSub ? `${bellIcon}<span>Subscribed</span>${icons.chevronDown}` : 'Subscribe'}
            </button>
            ${isSub ? `
              <div id="w-sub-menu" class="sort-menu watch-sub-menu" hidden>
                <button type="button" class="ps-row${notifPref === 'all' ? ' is-active' : ''}" data-sub-pref="all">${icons.bellRing}<span>All</span></button>
                <button type="button" class="ps-row${notifPref === 'personalized' ? ' is-active' : ''}" data-sub-pref="personalized">${icons.bellFilled}<span>Personalised</span></button>
                <button type="button" class="ps-row${notifPref === 'none' ? ' is-active' : ''}" data-sub-pref="none">${icons.bellOff}<span>None</span></button>
                <button type="button" class="ps-row" data-sub-pref="unsub">${icons.close}<span>Unsubscribe</span></button>
              </div>
            ` : ''}
          </div>
        </div>
      </div>
      <div class="watch-actions">
        <div class="like-segment">
          <button type="button" id="w-like-btn" class="like-btn" aria-pressed="${isLiked}">
            ${isLiked ? icons.thumbsUpFilled : icons.watchLikeOutline}
            <span>${fmtCount(likesCount)}</span>
          </button>
          <span class="like-divider" aria-hidden="true"></span>
          <button type="button" id="w-dislike-btn" class="dislike-btn" aria-label="Dislike" aria-pressed="${isDisliked}">
            ${isDisliked ? icons.thumbsDownFilled : icons.watchDislikeOutline}
          </button>
        </div>
        <button type="button" id="w-share-btn" class="watch-action-circle" aria-label="Share" data-tooltip="Share" data-tooltip-pos="top">${icons.watchShareOutline}</button>
        <button type="button" id="w-ask-btn" class="watch-action-circle" aria-label="Ask" data-tooltip="Ask" data-tooltip-pos="top">${icons.watchSparkleFilled}</button>
        <button type="button" id="w-save-btn" class="watch-action-circle" aria-label="Save to playlist" data-tooltip="${inWatchLater ? 'Saved' : 'Save'}" data-tooltip-pos="top">${inWatchLater ? icons.check : icons.watchBookmarkOutline}</button>
        <div class="watch-more-wrap">
          <button type="button" id="w-more-btn" class="watch-action-circle" aria-label="More actions" data-tooltip="More" data-tooltip-pos="top" data-tooltip-align="end">${icons.watchMoreHoriz}</button>
          <div id="w-more-menu" class="sort-menu" style="right:0;left:auto;width:180px;" hidden>
            <button type="button" class="ps-row" data-wm="download">${icons.download}<span>Download</span></button>
            <button type="button" class="ps-row" data-wm="report">${icons.flag}<span>Report</span></button>
          </div>
        </div>
      </div>
    </div>
    <div class="watch-description${descExpanded ? '' : ' is-collapsed'}" id="watch-description">
      <div class="watch-desc-stats"><span>${(video.views || '128k').toLowerCase()} ${video.views === '1' ? 'view' : 'views'}</span>${video.uploadedAt ? `<span>${video.uploadedAt}</span>` : ''}</div>
      <p class="watch-desc-body${descExpanded ? '' : ' is-collapsed'}" id="watch-desc-body"></p>
      <button type="button" id="w-desc-toggle" class="watch-desc-toggle">${descExpanded ? 'Show less' : '...more'}</button>
    </div>
  `;
  metaEl.querySelector('.watch-title').textContent = video.title;
  metaEl.querySelector('.watch-owner-name span').textContent = video.channelName;
  const descBody = metaEl.querySelector('#watch-desc-body');
  const rawDesc = `${video.description || `${video.title}\n\n#${(video.categories?.[0] || 'YouTube').replace(/\s+/g, '')}`}\n\n0:00 ${CHAPTERS[0].title} · ${formatTime(CHAPTERS[1]?.time || 30)} ${CHAPTERS[1]?.title || 'Main section'}`;
  appendRichTimestampText(descBody, rawDesc);

  metaEl.querySelector('#w-join-btn').addEventListener('click', () => {
    showToast('Channel memberships are currently unavailable');
  });
  const subBtn = metaEl.querySelector('#w-sub-btn');
  const subMenu = metaEl.querySelector('#w-sub-menu');
  subBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!isSub) {
      isSub = storage.toggleSubscribe(video.channelId);
      showToast(`Subscribed to ${video.channelName}`);
      renderMeta();
      return;
    }
    if (subMenu) {
      subMenu.hidden = !subMenu.hidden;
      subBtn.setAttribute('aria-expanded', String(!subMenu.hidden));
    }
  });
  subMenu?.querySelectorAll('[data-sub-pref]').forEach((b) => {
    b.addEventListener('click', () => {
      const pref = b.dataset.subPref;
      if (pref === 'unsub') {
        isSub = storage.toggleSubscribe(video.channelId);
        showToast(`Unsubscribed from ${video.channelName}`);
      } else {
        storage.setChannelNotifPref(video.channelId, pref);
        showToast(`Notifications set to ${pref}`);
      }
      renderMeta();
    });
  });
  metaEl.querySelector('#w-like-btn').addEventListener('click', () => {
    isLiked = storage.toggleLike(video.id);
    if (isLiked) isDisliked = false;
    renderMeta();
  });
  metaEl.querySelector('#w-dislike-btn').addEventListener('click', () => {
    isDisliked = storage.toggleDislike(video.id);
    if (isDisliked) isLiked = false;
    renderMeta();
  });
  metaEl.querySelector('#w-share-btn').addEventListener('click', () => openShareModal());
  metaEl.querySelector('#w-ask-btn').addEventListener('click', () => {
    showToast('Ask assistant requires an online connection');
  });
  metaEl.querySelector('#w-save-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    openSaveToPlaylistModal(e.currentTarget);
  });
  const wmBtn = metaEl.querySelector('#w-more-btn');
  const wmMenu = metaEl.querySelector('#w-more-menu');
  wmBtn.addEventListener('click', (e) => { e.stopPropagation(); wmMenu.hidden = !wmMenu.hidden; });
  wmMenu.querySelectorAll('[data-wm]').forEach((b) => {
    b.addEventListener('click', () => {
      wmMenu.hidden = true;
      showToast(b.dataset.wm === 'download' ? 'Downloads are currently unavailable' : 'Report submitted');
    });
  });
  metaEl.querySelector('#w-desc-toggle').addEventListener('click', (e) => {
    e.stopPropagation();
    descExpanded = !descExpanded;
    renderMeta();
  });
  const descBox = metaEl.querySelector('#watch-description');
  if (!descExpanded) {
    descBox.addEventListener('click', () => {
      descExpanded = true;
      renderMeta();
    });
  }
};
renderMeta();

// Close floating watch menus (#w-more-menu, #w-sub-menu, #c-sort-menu) on outside click or Escape
document.addEventListener('click', (e) => {
  const wmMenu = document.getElementById('w-more-menu');
  if (wmMenu && !wmMenu.hidden && !wmMenu.contains(e.target) && !e.target.closest('#w-more-btn')) {
    wmMenu.hidden = true;
  }
  const subMenu = document.getElementById('w-sub-menu');
  if (subMenu && !subMenu.hidden && !subMenu.contains(e.target) && !e.target.closest('#w-sub-btn')) {
    subMenu.hidden = true;
  }
  const sMenu = document.getElementById('c-sort-menu');
  if (sMenu && !sMenu.hidden && !sMenu.contains(e.target) && !e.target.closest('#c-sort-btn')) {
    sMenu.hidden = true;
  }
}, { signal });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const wmMenu = document.getElementById('w-more-menu');
  if (wmMenu) wmMenu.hidden = true;
  const subMenu = document.getElementById('w-sub-menu');
  if (subMenu) subMenu.hidden = true;
  const sMenu = document.getElementById('c-sort-menu');
  if (sMenu) sMenu.hidden = true;
}, { signal });

// ---------------------------------------------------------------------------
// Comments Section with exact Top / Newest dropdown
// ---------------------------------------------------------------------------

const commentsEl = document.getElementById('watch-comments');
const DEFAULT_COMMENTS = [];
let sortMode = 'top';
const openReplyThreads = new Set();
const activeReplyForms = new Set();

const renderComments = () => {
  const userComments = storage.getCommentsForVideo(video.id);
  const all = [...userComments, ...DEFAULT_COMMENTS];
  const sorted = sortMode === 'newest' ? all : [...all].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.likes || 0) - (a.likes || 0));
  const likedSet = new Set(storage.getCommentLikes());
  const dislikedSet = new Set(storage.getCommentDislikes());
  const repliesById = storage.getCommentReplies(video.id);
  const ownerAvatar = video.avatars?.[0] || getChannelById(video.channelId)?.avatar || '';

  commentsEl.innerHTML = `
    <div class="comments-header">
      <h2 class="comments-count">${all.length} Comments</h2>
      <div class="comments-sort-wrap">
        <button type="button" id="c-sort-btn" class="comments-sort-btn">${icons.sort}<span>Sort by</span></button>
        <div id="c-sort-menu" class="sort-menu" hidden>
          <button type="button" class="sort-menu-item${sortMode === 'top' ? ' is-active' : ''}" data-sort="top">
            <span class="sort-menu-title">Top</span>
            <span class="sort-menu-sub">Show featured comments</span>
          </button>
          <button type="button" class="sort-menu-item${sortMode === 'newest' ? ' is-active' : ''}" data-sort="newest">
            <span class="sort-menu-title">Newest</span>
            <span class="sort-menu-sub">Show recent comments, including potential spam</span>
          </button>
        </div>
      </div>
    </div>
    <form class="comment-composer" id="comment-form">
      <img class="comment-composer-avatar" src="${getAccountById(storage.getActiveAccountId()).avatar}" alt="" width="40" height="40" />
      <div class="comment-composer-body">
        <input id="comment-input" class="comment-input" type="text" placeholder="Add a comment…" autocomplete="off" />
        <div class="comment-composer-actions" id="comment-actions" hidden>
          <button type="button" id="comment-cancel" class="yt-pill-btn secondary">Cancel</button>
          <button type="submit" class="yt-pill-btn primary">Comment</button>
        </div>
      </div>
    </form>
    <div class="comment-list" id="comment-list"></div>
  `;

  const sBtn = commentsEl.querySelector('#c-sort-btn');
  const sMenu = commentsEl.querySelector('#c-sort-menu');
  sBtn.addEventListener('click', (e) => { e.stopPropagation(); sMenu.hidden = !sMenu.hidden; });
  sMenu.querySelectorAll('[data-sort]').forEach((item) => {
    item.addEventListener('click', () => {
      sortMode = item.dataset.sort;
      renderComments();
    });
  });

  const cInput = commentsEl.querySelector('#comment-input');
  const cActions = commentsEl.querySelector('#comment-actions');
  cInput.addEventListener('focus', () => { cActions.hidden = false; });
  commentsEl.querySelector('#comment-cancel').addEventListener('click', () => {
    cInput.value = ''; cActions.hidden = true;
  });
  commentsEl.querySelector('#comment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = cInput.value.trim();
    if (!text) return;
    const acct = getAccountById(storage.getActiveAccountId());
    storage.addComment(video.id, {
      id: `u-${Date.now()}`,
      author: acct.handle,
      time: 'Just now',
      text,
      likes: 0,
    });
    renderComments();
    showToast('Comment posted');
  });

  const list = commentsEl.querySelector('#comment-list');
  sorted.forEach((c) => {
    const cid = c.id;
    const liked = likedSet.has(cid);
    const disliked = dislikedSet.has(cid);
    const count = (c.likes || 0) + (liked ? 1 : 0);
    const mergedReplies = [...(c.replies || []), ...(repliesById[cid] || [])];
    const repliesOpen = openReplyThreads.has(cid);
    const replyFormOpen = activeReplyForms.has(cid);

    const row = document.createElement('div');
    row.className = 'comment-row';
    row.innerHTML = `
      <span class="comment-avatar avatar-placeholder" aria-hidden="true"></span>
      <div class="comment-body">
        ${c.pinned ? `<div class="comment-pinned">${icons.pin}<span>Pinned by ${video.channelName}</span></div>` : ''}
        <div class="comment-meta">
          <span class="comment-author"></span>
          <span class="comment-time"></span>
        </div>
        <p class="comment-text"></p>
        <div class="comment-actions">
          <button type="button" class="comment-action-btn${liked ? ' is-active' : ''}" data-c-like="${cid}" aria-pressed="${liked}">${liked ? icons.thumbsUpFilled : icons.likedVideos}<span>${count || ''}</span></button>
          <button type="button" class="comment-action-btn${disliked ? ' is-active' : ''}" data-c-dislike="${cid}" aria-label="Dislike comment" aria-pressed="${disliked}">${disliked ? icons.thumbsDownFilled : icons.thumbsDown}</button>
          ${c.hearted ? `<span class="comment-heart-badge" title="Loved by ${video.channelName}">${ownerAvatar ? `<img src="${ownerAvatar}" alt="" />` : ''}<span class="comment-heart-dot">${icons.heartFilled}</span></span>` : ''}
          <button type="button" class="comment-action-btn" data-c-reply="${cid}">Reply</button>
        </div>
        ${replyFormOpen ? `
          <form class="comment-reply-form" data-rf="${cid}">
            <input type="text" class="comment-input" placeholder="Add a reply..." required autocomplete="off" />
            <div class="comment-composer-actions">
              <button type="button" class="yt-pill-btn secondary" data-rf-cancel="${cid}">Cancel</button>
              <button type="submit" class="yt-pill-btn primary">Reply</button>
            </div>
          </form>
        ` : ''}
        ${mergedReplies.length > 0 ? `
          <button type="button" class="comment-replies-toggle" data-rt="${cid}">
            ${repliesOpen ? icons.chevronUp : icons.chevronDown}
            <span>${mergedReplies.length} ${mergedReplies.length === 1 ? 'reply' : 'replies'}</span>
          </button>
          ${repliesOpen ? `<div class="comment-replies-list"></div>` : ''}
        ` : ''}
      </div>
    `;
    row.querySelector('.comment-author').textContent = c.author;
    row.querySelector('.comment-time').textContent = c.time;
    appendRichTimestampText(row.querySelector('.comment-text'), c.text);

    row.querySelector('[data-c-like]').addEventListener('click', () => {
      storage.toggleCommentLike(cid);
      renderComments();
    });
    row.querySelector('[data-c-dislike]').addEventListener('click', () => {
      storage.toggleCommentDislike(cid);
      renderComments();
    });
    row.querySelector('[data-c-reply]').addEventListener('click', () => {
      activeReplyForms.add(cid);
      renderComments();
      commentsEl.querySelector(`[data-rf="${cid}"] input`)?.focus();
    });
    row.querySelector('[data-rf-cancel]')?.addEventListener('click', () => {
      activeReplyForms.delete(cid);
      renderComments();
    });
    row.querySelector('[data-rf]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = e.currentTarget.querySelector('input').value.trim();
      if (!val) return;
      const acct = getAccountById(storage.getActiveAccountId());
      storage.addCommentReply(video.id, cid, {
        id: `r-${Date.now()}`,
        author: acct.handle,
        time: 'Just now',
        text: val,
      });
      activeReplyForms.delete(cid);
      openReplyThreads.add(cid);
      renderComments();
      showToast('Reply posted');
    });
    row.querySelector('[data-rt]')?.addEventListener('click', () => {
      if (openReplyThreads.has(cid)) openReplyThreads.delete(cid);
      else openReplyThreads.add(cid);
      renderComments();
    });
    const rList = row.querySelector('.comment-replies-list');
    if (rList) {
      mergedReplies.forEach((rep) => {
        const repEl = document.createElement('div');
        repEl.className = 'comment-reply-row';
        repEl.innerHTML = `
          <span class="comment-avatar is-sm avatar-placeholder" aria-hidden="true"></span>
          <div class="comment-body">
            <div class="comment-meta">
              <span class="comment-author"></span>
              <span class="comment-time"></span>
            </div>
            <p class="comment-text"></p>
          </div>
        `;
        repEl.querySelector('.comment-author').textContent = rep.author;
        repEl.querySelector('.comment-time').textContent = rep.time;
        appendRichTimestampText(repEl.querySelector('.comment-text'), rep.text);
        rList.append(repEl);
      });
    }
    list.append(row);
  });
};
renderComments();

// ---------------------------------------------------------------------------
// Right Column — "In this video" Chapters Panel + Up Next Column
// ---------------------------------------------------------------------------

const secondaryEl = document.getElementById('watch-secondary');
const chaptersPanel = document.createElement('section');
chaptersPanel.id = 'chapters-panel';
chaptersPanel.className = 'chapters-panel';
chaptersPanel.setAttribute('aria-label', 'In this video');
chaptersPanel.hidden = true;

let transcriptFilter = '';

function renderChaptersPanel() {
  chaptersPanel.hidden = !playerState.chaptersOpen;
  if (!playerState.chaptersOpen) return;

  const activeCh = getCurrentChapter();
  const transcriptLines = CHAPTERS.map((ch, idx) => ({
    time: ch.time,
    text: idx === 0
      ? `Welcome back to ${video.channelName}. Let's dive into ${video.title}.`
      : idx === CHAPTERS.length - 1
        ? `Wrapping up ${ch.title.toLowerCase()} — check the description for links and playlists.`
        : `Moving into ${ch.title.toLowerCase()} and breaking down the key highlights here.`,
  }));
  const q = transcriptFilter.trim().toLowerCase();
  const filteredLines = transcriptLines.filter((l) => !q || l.text.toLowerCase().includes(q));

  chaptersPanel.innerHTML = `
    <div class="chp-header">
      <h2>In this video</h2>
      <button type="button" class="icon-btn" id="chp-close" aria-label="Close chapters">${icons.close}</button>
    </div>
    <div class="chp-tabs" role="tablist">
      <button type="button" class="chp-tab${playerState.chaptersTab === 'chapters' ? ' is-active' : ''}" data-chp-tab="chapters">Chapters</button>
      <button type="button" class="chp-tab${playerState.chaptersTab === 'transcript' ? ' is-active' : ''}" data-chp-tab="transcript">Transcript</button>
    </div>
    ${playerState.chaptersTab === 'chapters' ? `
      <div class="chp-subhead">
        <span>These chapters are auto-generated</span>
        <button type="button" class="icon-btn" id="chp-more" aria-label="Chapters options">${icons.moreDots}</button>
      </div>
      <div class="chp-list">
        ${CHAPTERS.map((ch) => `
          <button type="button" class="chp-row${ch.time === activeCh.time ? ' is-active' : ''}" data-chp-seek="${ch.time}">
            <span class="chp-thumb">${video.thumbnail ? `<img src="${video.thumbnail}" alt="" fetchpriority="low" loading="lazy" />` : ''}</span>
            <span class="chp-info">
              <span class="chp-title">${ch.title}</span>
              <span class="chp-time">${formatTime(ch.time)}</span>
            </span>
          </button>`).join('')}
      </div>
    ` : `
      <div class="chp-tr-search-wrap">
        <input type="search" id="chp-tr-search" class="chp-tr-search" placeholder="Search in video" aria-label="Search transcript" />
      </div>
      <div class="chp-tr-list">
        ${filteredLines.length === 0 ? `<div class="chp-transcript">No matching lines found.</div>` : filteredLines.map((l) => `
          <button type="button" class="chp-tr-row" data-chp-seek="${l.time}">
            <span class="chp-tr-time">${formatTime(l.time)}</span>
            <span class="chp-tr-text"></span>
          </button>
        `).join('')}
      </div>
    `}
  `;

  if (playerState.chaptersTab === 'transcript') {
    const trInput = chaptersPanel.querySelector('#chp-tr-search');
    if (trInput) {
      trInput.value = transcriptFilter;
      trInput.addEventListener('input', (e) => {
        transcriptFilter = e.target.value;
        const pos = e.target.selectionStart;
        renderChaptersPanel();
        const nextIn = chaptersPanel.querySelector('#chp-tr-search');
        if (nextIn) {
          nextIn.focus();
          try { nextIn.setSelectionRange(pos, pos); } catch {}
        }
      });
    }
    filteredLines.forEach((l, idx) => {
      const span = chaptersPanel.querySelectorAll('.chp-tr-text')[idx];
      if (span) span.textContent = l.text;
    });
  }

  chaptersPanel.querySelector('#chp-close').addEventListener('click', () => {
    playerState.chaptersOpen = false;
    document.getElementById('p-chapter').setAttribute('aria-expanded', 'false');
    renderChaptersPanel();
  });
  chaptersPanel.querySelectorAll('[data-chp-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      playerState.chaptersTab = btn.dataset.chpTab;
      renderChaptersPanel();
    });
  });
  chaptersPanel.querySelector('#chp-more')?.addEventListener('click', () => {
    showToast('Chapters are generated from video duration');
  });
  chaptersPanel.querySelectorAll('[data-chp-seek]').forEach((btn) => {
    btn.addEventListener('click', () => {
      seekTo(Number(btn.dataset.chpSeek));
      flashBezel(icons.playSolid);
    });
  });
}

let upNextFilter = 'All';

const goToPlaylistOffset = (delta) => {
  if (!activePlaylist || !activePlaylist.items.length) return;
  const curIdx = activePlaylist.items.findIndex((i) => i.id === video.id);
  const safeIdx = curIdx >= 0 ? curIdx : 0;
  let nextIdx;
  if (playlistShuffled && activePlaylist.items.length > 1) {
    do {
      nextIdx = Math.floor(Math.random() * activePlaylist.items.length);
    } while (nextIdx === safeIdx);
  } else {
    nextIdx = (safeIdx + delta + activePlaylist.items.length) % activePlaylist.items.length;
  }
  const targetItem = activePlaylist.items[nextIdx];
  if (targetItem) {
    navigate(`./watch.html?v=${encodeURIComponent(targetItem.id)}&list=${encodeURIComponent(activePlaylist.id)}`);
  }
};

playerShell.querySelector('#p-prev')?.addEventListener('click', (e) => {
  e.stopPropagation();
  goToPlaylistOffset(-1);
});
playerShell.querySelector('#p-next')?.addEventListener('click', (e) => {
  e.stopPropagation();
  goToPlaylistOffset(1);
});

const renderPlaylistQueuePanel = () => {
  if (!activePlaylist) return null;

  if (!playlistPanelOpen) {
    const collapsed = document.createElement('section');
    collapsed.className = 'watch-playlist-collapsed';
    collapsed.innerHTML = `
      <div class="wpl-collapsed-text">
        <strong>${activePlaylist.title}</strong>
        <span>${activePlaylist.owner}</span>
      </div>
      <button type="button" class="icon-btn" id="wpl-reopen-btn" aria-label="Expand playlist">${icons.chevronDown}</button>
    `;
    collapsed.querySelector('#wpl-reopen-btn').addEventListener('click', () => {
      playlistPanelOpen = true;
      renderUpNext();
    });
    return collapsed;
  }

  const curIdx = Math.max(0, activePlaylist.items.findIndex((i) => i.id === video.id));
  const panel = document.createElement('section');
  panel.className = 'watch-playlist-panel';
  panel.setAttribute('aria-label', `${activePlaylist.title} queue`);
  panel.innerHTML = `
    <div class="wpl-header">
      <div class="wpl-head-top">
        <a class="wpl-title" href="${activePlaylist.fullHref}">${activePlaylist.title}</a>
        <button type="button" class="icon-btn wpl-close-btn" id="wpl-close-btn" aria-label="Close playlist">${icons.close}</button>
      </div>
      <div class="wpl-sub">
        <span class="wpl-privacy">${icons.lockSmall}<span>${activePlaylist.privacy}</span></span>
        <span class="wpl-owner">${activePlaylist.owner}</span>
        <span class="wpl-count">- ${curIdx + 1}/${activePlaylist.items.length}</span>
      </div>
      <div class="wpl-actions">
        <div class="wpl-actions-left">
          <button type="button" class="icon-btn wpl-toggle${playlistShuffled ? ' is-active' : ''}" id="wpl-shuffle-btn" aria-label="Shuffle playlist" aria-pressed="${playlistShuffled}">${icons.shuffle}</button>
          <button type="button" class="icon-btn wpl-toggle${playlistLoop ? ' is-active' : ''}" id="wpl-loop-btn" aria-label="Loop playlist" aria-pressed="${playlistLoop}">${icons.repeatLoop}</button>
        </div>
        <button type="button" class="icon-btn" id="wpl-more-btn" aria-label="Playlist options">${icons.moreDots}</button>
      </div>
    </div>
    <div class="wpl-list" id="wpl-list"></div>
  `;

  panel.querySelector('#wpl-close-btn').addEventListener('click', () => {
    playlistPanelOpen = false;
    renderUpNext();
  });
  panel.querySelector('#wpl-shuffle-btn').addEventListener('click', () => {
    playlistShuffled = !playlistShuffled;
    showToast(playlistShuffled ? 'Shuffle is on' : 'Shuffle is off');
    renderUpNext();
  });
  panel.querySelector('#wpl-loop-btn').addEventListener('click', () => {
    playlistLoop = !playlistLoop;
    showToast(playlistLoop ? 'Loop playlist is on' : 'Loop playlist is off');
    renderUpNext();
  });
  panel.querySelector('#wpl-more-btn').addEventListener('click', () => {
    navigate(activePlaylist.fullHref);
  });

  const listNode = panel.querySelector('#wpl-list');
  activePlaylist.items.forEach((item, idx) => {
    const isCurrent = item.id === video.id;
    const row = document.createElement('a');
    row.className = `wpl-item${isCurrent ? ' is-active' : ''}`;
    row.href = `./watch.html?v=${encodeURIComponent(item.id)}&list=${encodeURIComponent(activePlaylist.id)}`;
    row.innerHTML = `
      <span class="wpl-idx">${isCurrent ? icons.playSolid : idx + 1}</span>
      <div class="wpl-thumb">
        ${item.thumbnail ? `<img src="${item.thumbnail}" alt="" loading="lazy" />` : ''}
        <span class="wpl-badge">${item.duration || '4:12'}</span>
      </div>
      <div class="wpl-meta">
        <span class="wpl-item-title"></span>
        <span class="wpl-item-channel"></span>
      </div>
    `;
    row.querySelector('.wpl-item-title').textContent = item.title;
    row.querySelector('.wpl-item-channel').textContent = item.channelName || '';
    listNode.append(row);
  });

  return panel;
};

const renderUpNext = () => {
  const candidates = videos.filter((v) => v.id !== video.id);
  const filtered =
    upNextFilter === 'Related'
      ? candidates.filter((v) => v.categories.some((c) => video.categories.includes(c)))
      : candidates;
  const displayList = filtered.length > 0 ? filtered : candidates;

  secondaryEl.innerHTML = '';
  const playlistPanel = renderPlaylistQueuePanel();
  if (playlistPanel) secondaryEl.append(playlistPanel);
  secondaryEl.append(chaptersPanel);

  const upNextWrap = document.createElement('div');
  upNextWrap.style.display = 'flex';
  upNextWrap.style.flexDirection = 'column';
  upNextWrap.style.gap = '12px';
  upNextWrap.innerHTML = `
    <div class="watch-chips-wrap">
      <div class="watch-chips" id="watch-chips">
        ${['All', 'From the series', 'Related', 'For you', 'Recently uploaded']
          .map((chip) => `<button type="button" class="watch-chip${chip === upNextFilter ? ' is-active' : ''}" data-chip="${chip}">${chip}</button>`)
          .join('')}
      </div>
      <div class="watch-chips-arrow">
        <button type="button" id="watch-chips-next" aria-label="Next suggestions">${icons.chevronRight}</button>
      </div>
    </div>
    <div class="upnext-list" id="upnext-list"></div>
  `;
  secondaryEl.append(upNextWrap);

  upNextWrap.querySelector('#watch-chips-next')?.addEventListener('click', () => {
    upNextWrap.querySelector('#watch-chips').scrollBy({ left: 160, behavior: 'smooth' });
  });

  secondaryEl.querySelectorAll('.watch-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      upNextFilter = btn.dataset.chip;
      renderUpNext();
    });
  });

  const list = secondaryEl.querySelector('#upnext-list');
  displayList.forEach((v, idx) => {
    const card = document.createElement('div');
    card.className = 'upnext-card';
    card.innerHTML = `
      <a class="upnext-thumb" href="./watch.html?v=${encodeURIComponent(v.id)}" aria-label="${v.title}">
        ${v.thumbnail ? `<img src="${v.thumbnail}" alt=""${idx >= 4 ? ' loading="lazy"' : ''} decoding="async" />` : ''}
        <span class="upnext-badge${v.isLive ? ' is-live' : ''}">${v.duration}</span>
      </a>
      <div class="upnext-meta">
        <h3 class="upnext-title"><a href="./watch.html?v=${encodeURIComponent(v.id)}"></a></h3>
        <span class="upnext-channel"><span></span>${v.verified ? `<span class="channel-verified">${icons.verified}</span>` : ''}</span>
        <span class="upnext-stats">${v.isLive ? (v.views || '').toLowerCase() : `${icons.playOutlineSmall}<span>${(v.views || 'Playlist').toLowerCase()}${v.uploadedAt ? ` &nbsp;${v.uploadedAt}` : ''}</span>`}</span>
      </div>
      <button type="button" class="icon-btn upnext-more" aria-label="Save to Watch Later">${icons.moreDots}</button>
    `;
    card.querySelector('.upnext-title a').textContent = v.title;
    card.querySelector('.upnext-channel span').textContent = v.channelName;
    if (v.videoUrl && !v.isMix) {
      const thumbEl = card.querySelector('.upnext-thumb');
      attachVideoHoverPreview(thumbEl, thumbEl, v.videoUrl);
    }
    card.querySelector('.upnext-more').addEventListener('click', () => {
      const added = storage.toggleWatchLater(v.id);
      showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
    });
    list.append(card);
  });
};
renderUpNext();

  return {
    unmount() {
      ac.abort();
      clearInterval(playTimer);
      clearTimeout(sleepTimeout);
      clearTimeout(bezelTimer);
      if (previewVideoEl) {
        previewVideoEl.src = '';
        previewVideoEl.load?.();
      }
      document.getElementById('yt-share-dialog')?.remove();
      document.getElementById('yt-save-pl-popover')?.remove();
      document.body.classList.remove('watch-page', 'theatre-mode');
    },
  };
}
