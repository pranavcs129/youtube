/**
 * Gaming destination page dataset derived dynamically from `videos`.
 */

import { videos } from './videos.js';

const gamingVideos = videos.filter((v) =>
  Array.isArray(v.categories) && v.categories.includes('Gaming'),
);

export const gamingHeroSlides = gamingVideos.slice(0, 4).map((v) => ({
  id: v.id,
  title: v.title,
  channelName: v.channelName,
  avatar: v.avatars?.[0] || '',
  metaLine: `${v.views || '0'} • ${v.uploadedAt || ''}`,
  ctaLabel: 'Watch now',
  thumbnail: v.thumbnail,
}));

export const featuredGamingVideos = gamingVideos;
export const featuredGamingShorts = [];
export const topLiveGames = [];
export const recommendedGamingVideos = gamingVideos;
