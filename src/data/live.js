/**
 * Live destination page dataset derived dynamically from `videos`.
 */

import { videos } from './videos.js';

const liveVideos = videos.filter(
  (v) => v.isLive || (Array.isArray(v.categories) && v.categories.includes('Live')),
);

export const liveHeroSlides = liveVideos.slice(0, 4).map((v) => ({
  id: v.id,
  title: v.title,
  channelId: v.channelId,
  channelName: v.channelName,
  avatar: v.avatars?.[0] || '',
  badgeLabel: 'LIVE',
  watching: v.views || 'Live',
  ctaLabel: 'Watch live',
  thumbnail: v.thumbnail,
}));

export const liveShelves = liveVideos.length
  ? [{ id: 'live-now', title: 'Live now', items: liveVideos }]
  : [];
