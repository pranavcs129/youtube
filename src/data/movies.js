/**
 * Movies & TV destination page dataset derived dynamically from `videos`.
 */

import { videos } from './videos.js';
import { channelDirectory } from './channels.js';

const movieVideos = videos.filter((v) =>
  Array.isArray(v.categories) && v.categories.some((c) => /trailers|thrillers|cinema|movies/i.test(c)),
);

export const moviesHeroSlides = movieVideos.slice(0, 5).map((v) => ({
  id: v.id,
  title: v.title,
  channel: v.channelName,
  rating: 'U/A13+',
  synopsis: `${v.channelName} • ${v.views || '0'} views • ${v.uploadedAt || 'Recently uploaded'}`,
  ctaLabel: 'Watch now',
  thumbnail: v.thumbnail,
}));

export const primetimeChannels = channelDirectory.map((ch) => ({
  id: ch.id,
  name: ch.name,
  avatar: ch.avatar,
}));

export const movieShelves = movieVideos.length
  ? [
      {
        id: 'trailers-and-features',
        title: 'Trailers & Featured',
        items: movieVideos.map((v) => ({
          id: v.id,
          title: v.title,
          channelId: v.channelId,
          channelName: v.channelName,
          duration: v.duration,
          thumbnail: v.thumbnail,
          badgeText: v.uploadedAt || '',
        })),
      },
    ]
  : [];

export const liveMovieStreams = [];
