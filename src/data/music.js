/**
 * Music destination page dataset derived dynamically from `videos`.
 */

import { videos } from './videos.js';

export const musicChannelMeta = {
  id: 'yt-music-channel',
  name: 'Music',
  subscribersBase: '128m subscribers',
};

const musicVideos = videos.filter((v) =>
  Array.isArray(v.categories) && v.categories.some((c) => /music|indian pop/i.test(c)),
);

export const heroSlideIds = musicVideos.map((v) => v.id);

export const musicShelves = musicVideos.length
  ? [
      {
        id: 'music-uploads',
        title: 'Music videos',
        playlists: [
          {
            id: 'pl-music-latest',
            title: 'Latest Music',
            author: 'YouTube Music',
            updated: 'Updated today',
            cover: musicVideos[0]?.thumbnail || '',
            accent: '#b4483c',
            trackIds: musicVideos.map((v) => v.id),
          },
        ],
      },
    ]
  : [];

export const musicPosts = [];

export function getMusicPlaylistById(playlistId) {
  for (const shelf of musicShelves) {
    const found = shelf.playlists.find((pl) => pl.id === playlistId);
    if (found) return found;
  }
  return null;
}
