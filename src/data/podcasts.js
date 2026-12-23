/**
 * Podcasts destination page dataset derived dynamically from `videos`.
 */

import { videos } from './videos.js';

const podcastVideos = videos.filter((v) =>
  Array.isArray(v.categories) && v.categories.includes('Podcasts'),
);

export const podcastShowShelves = podcastVideos.length
  ? [
      {
        id: 'podcast-episodes',
        title: 'Podcasts',
        hasShowAll: false,
        shows: podcastVideos.map((v) => ({
          id: v.id,
          title: v.title,
          host: v.channelName,
          verified: Boolean(v.verified),
          updated: v.uploadedAt || 'Updated recently',
          cover: v.thumbnail,
          episodesCount: 1,
          episodeIds: [v.id],
        })),
      },
    ]
  : [];

export const livePodcastVideos = [];

export function getPodcastShowById(showId) {
  for (const shelf of podcastShowShelves) {
    const found = shelf.shows.find((s) => s.id === showId);
    if (found) return found;
  }
  return null;
}
