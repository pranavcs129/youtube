/**
 * Lightweight localStorage persistence layer.
 * Safely guards against storage quota or restricted-mode errors.
 */

const PREFIX = 'yt_clone_v1_';

const DEFAULT_WATCH_LATER = [
  'quadrillion-carrots',
  'short-lighting-test',
  'micro-fab-lab',
  'alaakaa-nightfall',
  'eclipse-protocol-explained',
  'kaattirulil-maayan',
  'athimanoharam-trailer',
  'short-consistency',
  'retro-train-sim',
  'vaanam-1998-teaser',
  'midnight-terrace-unplugged',
  'short-armor-build',
];

const DEFAULT_LIKED_VIDEOS = [
  'alaakaa-nightfall',
  'kaattirulil-maayan',
  'midnight-terrace-unplugged',
  'athimanoharam-trailer',
  'micro-fab-lab',
  'eclipse-protocol-explained',
  'short-lighting-test',
  'short-uk-acoustic',
];

function read(key, fallback) {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Ignore storage errors in restricted offline contexts.
  }
}

export const storage = {
  getSidebarCollapsed: () => Boolean(read('sidebar_collapsed', false)),
  setSidebarCollapsed: (val) => write('sidebar_collapsed', Boolean(val)),

  getSubsExpanded: () => Boolean(read('subs_expanded', false)),
  setSubsExpanded: (val) => write('subs_expanded', Boolean(val)),

  getActiveCategory: () => read('active_category', 'All'),
  setActiveCategory: (cat) => write('active_category', cat),

  getWatchLater() {
    const raw = read('watch_later', null);
    return Array.isArray(raw) ? raw : [...DEFAULT_WATCH_LATER];
  },
  setWatchLater(ids) {
    write('watch_later', Array.isArray(ids) ? ids : []);
  },
  toggleWatchLater(videoId) {
    const list = new Set(this.getWatchLater());
    const added = !list.has(videoId);
    if (added) list.add(videoId);
    else list.delete(videoId);
    write('watch_later', [...list]);
    return added;
  },

  getSavedVideos: () => read('saved_videos', []),
  toggleSavedVideo(videoId) {
    const list = new Set(read('saved_videos', []));
    const added = !list.has(videoId);
    if (added) list.add(videoId);
    else list.delete(videoId);
    write('saved_videos', [...list]);
    return added;
  },

  getHiddenVideos: () => read('hidden_videos', []),
  hideVideo(videoId) {
    const list = new Set(read('hidden_videos', []));
    list.add(videoId);
    write('hidden_videos', [...list]);
  },
  unhideVideo(videoId) {
    const list = new Set(read('hidden_videos', []));
    list.delete(videoId);
    write('hidden_videos', [...list]);
  },

  getSearchHistory: () => read('search_history', []),
  addSearchQuery(query) {
    const trimmed = query.trim();
    if (!trimmed) return;
    const prev = read('search_history', []).filter(
      (item) => item.toLowerCase() !== trimmed.toLowerCase(),
    );
    write('search_history', [trimmed, ...prev].slice(0, 8));
  },
  removeSearchQuery(query) {
    const next = read('search_history', []).filter((item) => item !== query);
    write('search_history', next);
  },

  getUnreadCleared: () => Boolean(read('notifications_read', false)),
  setUnreadCleared: (val) => write('notifications_read', Boolean(val)),

  // Profile / account dropdown preferences
  getActiveAccountId: () => read('active_account_id', 'pranav-cs'),
  setActiveAccountId: (id) => write('active_account_id', id),

  getAppearance: () => read('appearance', 'device'),
  setAppearance: (mode) => write('appearance', mode),

  getDisplayLanguage: () => read('display_language', 'en-GB'),
  setDisplayLanguage: (lang) => write('display_language', lang),

  getRestrictedMode: () => Boolean(read('restricted_mode', false)),
  setRestrictedMode: (enabled) => write('restricted_mode', Boolean(enabled)),

  getLocationCode: () => read('location_code', 'IN'),
  setLocationCode: (code) => write('location_code', code),

  // Settings page state
  getSettingsState: (fallback = {}) => read('settings_state', fallback),
  setSettingsState: (state) => write('settings_state', state),

  // Watch, Search, Channel & Library persistent interactions
  getLikedVideos() {
    const raw = read('liked_videos', null);
    return Array.isArray(raw) ? raw : [...DEFAULT_LIKED_VIDEOS];
  },
  isLiked(videoId) {
    return this.getLikedVideos().includes(videoId);
  },
  toggleLike(videoId) {
    const likes = new Set(this.getLikedVideos());
    const dislikes = new Set(read('disliked_videos', []));
    const added = !likes.has(videoId);
    if (added) {
      likes.add(videoId);
      dislikes.delete(videoId);
    } else {
      likes.delete(videoId);
    }
    write('liked_videos', [...likes]);
    write('disliked_videos', [...dislikes]);
    return added;
  },

  getDislikedVideos: () => read('disliked_videos', []),
  isDisliked(videoId) {
    return read('disliked_videos', []).includes(videoId);
  },
  toggleDislike(videoId) {
    const likes = new Set(this.getLikedVideos());
    const dislikes = new Set(read('disliked_videos', []));
    const added = !dislikes.has(videoId);
    if (added) {
      dislikes.add(videoId);
      likes.delete(videoId);
    } else {
      dislikes.delete(videoId);
    }
    write('liked_videos', [...likes]);
    write('disliked_videos', [...dislikes]);
    return added;
  },

  getSubscribedChannels: () => read('subscribed_channels', [
    'aedits', 'af-world', 'af-vlogs', 'aizi-channel', 'akhil-nrd',
    'akhilsha-ansar', 'akshay-vlogs', 'tala-music', 'kettoo',
    'framecut-media', 'deccan-sound', 'silicon-atlas',
  ]),
  isSubscribed(channelId) {
    return this.getSubscribedChannels().includes(channelId);
  },
  toggleSubscribe(channelId) {
    const subs = new Set(this.getSubscribedChannels());
    const added = !subs.has(channelId);
    if (added) subs.add(channelId);
    else subs.delete(channelId);
    const next = [...subs];
    write('subscribed_channels', next);
    window.dispatchEvent(new CustomEvent('yt:subscriptions-updated', { detail: next }));
    return added;
  },

  getHistoryPaused: () => Boolean(read('history_paused', false)),
  setHistoryPaused: (val) => write('history_paused', Boolean(val)),

  getWatchHistory() {
    const raw = read('watch_history', null);
    if (Array.isArray(raw)) return raw;
    const now = Date.now();
    const DAY = 86_400_000;
    return [
      { id: 'alaakaa-nightfall', watchedAt: now - 3600_000, progressPct: 68, desc: 'Alaakaa Nightfall (Tamil) Video Song featuring Kaavya, Arjun Dev & Sanjana Raj in 4K.' },
      { id: 'short-lighting-test', watchedAt: now - 7200_000, progressPct: 100 },
      { id: 'micro-fab-lab', watchedAt: now - 10_800_000, progressPct: 45 },
      { id: 'quadrillion-carrots', watchedAt: now - 14_400_000, progressPct: 88 },
      { id: 'kaattirulil-maayan', watchedAt: now - DAY - 3600_000, progressPct: 100 },
      { id: 'eclipse-protocol-explained', watchedAt: now - DAY - 7200_000, progressPct: 52 },
      { id: 'athimanoharam-trailer', watchedAt: now - DAY - 10_800_000, progressPct: 95 },
      { id: 'short-consistency', watchedAt: now - 2 * DAY - 1800_000 },
      { id: 'short-armor-build', watchedAt: now - 2 * DAY - 3600_000 },
      { id: 'short-uk-acoustic', watchedAt: now - 2 * DAY - 5400_000 },
      { id: 'short-titanium-sling', watchedAt: now - 2 * DAY - 7200_000 },
      { id: 'short-tram-rain', watchedAt: now - 2 * DAY - 9000_000 },
      { id: 'retro-train-sim', watchedAt: now - 2 * DAY - 10_800_000, progressPct: 74 },
      { id: 'midnight-terrace-unplugged', watchedAt: now - 2 * DAY - 14_400_000, progressPct: 100 },
    ];
  },
  setWatchHistory(entries) {
    write('watch_history', Array.isArray(entries) ? entries : []);
  },
  addToHistory(videoId) {
    if (!videoId || this.getHistoryPaused()) return;
    const prev = this.getWatchHistory().filter((item) => item.id !== videoId);
    write('watch_history', [{ id: videoId, watchedAt: Date.now(), progressPct: 15 }, ...prev].slice(0, 60));
  },
  clearHistory() {
    write('watch_history', []);
  },

  getCommentsForVideo(videoId) {
    const all = read('comments_by_video', {});
    return Array.isArray(all[videoId]) ? all[videoId] : [];
  },
  addComment(videoId, comment) {
    const all = read('comments_by_video', {});
    const list = Array.isArray(all[videoId]) ? all[videoId] : [];
    all[videoId] = [comment, ...list];
    write('comments_by_video', all);
    return all[videoId];
  },

  getTheatreMode: () => Boolean(read('theatre_mode', false)),
  setTheatreMode: (enabled) => write('theatre_mode', Boolean(enabled)),

  // Own-channel community posts & community space toggle
  getCommunityEnabled: () => Boolean(read('community_enabled', false)),
  setCommunityEnabled: (enabled) => write('community_enabled', Boolean(enabled)),

  getChannelPosts() {
    const raw = read('channel_posts', null);
    if (raw && typeof raw === 'object') {
      return {
        published: Array.isArray(raw.published) ? raw.published : [],
        scheduled: Array.isArray(raw.scheduled) ? raw.scheduled : [],
        archived: Array.isArray(raw.archived) ? raw.archived : [],
      };
    }
    return { published: [], scheduled: [], archived: [] };
  },
  addChannelPost(bucket, post) {
    const data = this.getChannelPosts();
    const target = bucket === 'scheduled' || bucket === 'archived' ? bucket : 'published';
    data[target] = [post, ...data[target]];
    write('channel_posts', data);
    return data;
  },
  deleteChannelPost(bucket, postId) {
    const data = this.getChannelPosts();
    const target = bucket === 'scheduled' || bucket === 'archived' ? bucket : 'published';
    data[target] = data[target].filter((p) => p.id !== postId);
    write('channel_posts', data);
    return data;
  },

  // Custom user playlists
  getCustomPlaylists() {
    const raw = read('custom_playlists', []);
    return Array.isArray(raw) ? raw : [];
  },
  createCustomPlaylist(name, visibility = 'Private', firstVideoId = null) {
    const trimmed = String(name || '').trim();
    if (!trimmed) return null;
    const list = this.getCustomPlaylists();
    const pl = {
      id: `cpl-${Date.now()}`,
      title: trimmed,
      visibility: visibility === 'Public' ? 'Public' : 'Private',
      videoIds: firstVideoId ? [firstVideoId] : [],
      createdAt: Date.now(),
    };
    write('custom_playlists', [pl, ...list]);
    return pl;
  },
  deleteCustomPlaylist(playlistId) {
    const next = this.getCustomPlaylists().filter((pl) => pl.id !== playlistId);
    write('custom_playlists', next);
    return next;
  },
  toggleVideoInPlaylist(playlistId, videoId) {
    const list = this.getCustomPlaylists();
    let added = false;
    const next = list.map((pl) => {
      if (pl.id !== playlistId) return pl;
      const set = new Set(pl.videoIds || []);
      if (set.has(videoId)) {
        set.delete(videoId);
        added = false;
      } else {
        set.add(videoId);
        added = true;
      }
      return { ...pl, videoIds: [...set] };
    });
    write('custom_playlists', next);
    return added;
  },

  // Persistent Mini Queue
  getQueue() {
    const raw = read('queue_ids', []);
    return Array.isArray(raw) ? raw : [];
  },
  setQueue(ids) {
    const clean = [...new Set(Array.isArray(ids) ? ids : [])];
    write('queue_ids', clean);
    window.dispatchEvent(new CustomEvent('yt:queue-updated', { detail: clean }));
    return clean;
  },
  addToQueue(videoId) {
    if (!videoId) return [];
    const cur = this.getQueue();
    if (!cur.includes(videoId)) cur.push(videoId);
    return this.setQueue(cur);
  },
  removeFromQueue(videoId) {
    return this.setQueue(this.getQueue().filter((id) => id !== videoId));
  },
  clearQueue() {
    return this.setQueue([]);
  },

  // Notifications state
  getDismissedNotifications() {
    const raw = read('dismissed_notifs', []);
    return Array.isArray(raw) ? raw : [];
  },
  dismissNotification(id) {
    const set = new Set(this.getDismissedNotifications());
    set.add(id);
    write('dismissed_notifs', [...set]);
  },
  getReadNotifications() {
    const raw = read('read_notifs', []);
    return Array.isArray(raw) ? raw : [];
  },
  markNotificationRead(id) {
    const set = new Set(this.getReadNotifications());
    set.add(id);
    write('read_notifs', [...set]);
  },

  // Per-channel subscription notification mode ('all' | 'personalized' | 'none')
  getChannelNotifPref(channelId) {
    const map = read('channel_notif_prefs', {});
    return map[channelId] || 'personalized';
  },
  setChannelNotifPref(channelId, mode) {
    const map = read('channel_notif_prefs', {});
    map[channelId] = mode;
    write('channel_notif_prefs', map);
  },

  // Comment likes, dislikes, and threaded replies
  getCommentLikes() {
    const raw = read('comment_likes', []);
    return Array.isArray(raw) ? raw : [];
  },
  toggleCommentLike(commentId) {
    const likes = new Set(this.getCommentLikes());
    const dislikes = new Set(this.getCommentDislikes());
    const added = !likes.has(commentId);
    if (added) {
      likes.add(commentId);
      dislikes.delete(commentId);
    } else {
      likes.delete(commentId);
    }
    write('comment_likes', [...likes]);
    write('comment_dislikes', [...dislikes]);
    return added;
  },
  getCommentDislikes() {
    const raw = read('comment_dislikes', []);
    return Array.isArray(raw) ? raw : [];
  },
  toggleCommentDislike(commentId) {
    const likes = new Set(this.getCommentLikes());
    const dislikes = new Set(this.getCommentDislikes());
    const added = !dislikes.has(commentId);
    if (added) {
      dislikes.add(commentId);
      likes.delete(commentId);
    } else {
      dislikes.delete(commentId);
    }
    write('comment_likes', [...likes]);
    write('comment_dislikes', [...dislikes]);
    return added;
  },
  getCommentReplies(videoId) {
    const all = read('comment_replies', {});
    const vMap = all[videoId];
    return vMap && typeof vMap === 'object' ? vMap : {};
  },
  addCommentReply(videoId, commentId, reply) {
    const all = read('comment_replies', {});
    if (!all[videoId]) all[videoId] = {};
    const list = Array.isArray(all[videoId][commentId]) ? all[videoId][commentId] : [];
    all[videoId][commentId] = [...list, reply];
    write('comment_replies', all);
    return all[videoId][commentId];
  },

  // Uploaded drafts ("Your videos" / Create modal)
  getUploadedDrafts() {
    const raw = read('uploaded_drafts', []);
    return Array.isArray(raw) ? raw : [];
  },
  addUploadedDraft(draft) {
    const list = this.getUploadedDrafts();
    const next = [draft, ...list];
    write('uploaded_drafts', next);
    return next;
  },
  deleteUploadedDraft(id) {
    const next = this.getUploadedDrafts().filter((d) => d.id !== id);
    write('uploaded_drafts', next);
    return next;
  },
};

