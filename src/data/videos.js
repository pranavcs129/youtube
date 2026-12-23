/**
 * Structured local homepage dataset.
 * Add `videoUrl` (H.264/AAC `.mp4`) to any entry to enable real `<video>` playback,
 * automatic resolution capping, GPU quality scaling, seek-bar frame previews, and card hover previews.
 */

export const categories = [
  'All',
  'Music',
  'Gaming',
  'Mixes',
  'Tamil Cinema',
  'Music industry',
  'Indian pop music',
  'Malayalam cinema',
  'Trailers',
  'Thrillers',
  'Technology',
  'Live',
  'Film criticisms',
  'Podcasts',
  'Recently uploaded',
];

export const videos = [
  {
    id: 'fa-fa-fa',
    title: 'FA FA FA - Official Video Song',
    channelId: 'divo-music',
    channelName: 'Divo Music',
    verified: true,
    avatars: ['./assets/avatars/diva%20music.jpeg'],
    thumbnail: './assets/thumbnails/fa%20fa%20fa.jpeg',
    videoUrl: './assets/videos/' + encodeURIComponent('O.M - FA FA FA Video Song (Telugu) _ Dhanush _ Mammootty _ Sai Pallavi _ Rajkumar _ Sai Abhyankkar(1080P_HD).mp4'),
    duration: '3:42',
    badgeType: 'music',
    views: '4.2m',
    uploadedAt: '3 days ago',
    ambientColor: 'rgba(154, 42, 42, 0.3)',
    categories: ['Music', 'Tamil Cinema', 'Indian pop music', 'Recently uploaded'],
    rowGroup: 'primary',
  },
  {
    id: 'avengers-doomsday',
    title: 'Avengers: Doomsday | Official Teaser Trailer',
    channelId: 'marvel-entertainment',
    channelName: 'Marvel Entertainment',
    verified: true,
    avatars: ['./assets/avatars/marval%20entertaiment.jpeg'],
    thumbnail: './assets/thumbnails/doomsday.jpeg',
    videoUrl: './assets/videos/' + encodeURIComponent('Avengers_ Doomsday _ Final Trailer _ In Theaters December 18(1080P_HD)_1.mp4'),
    duration: '2:24',
    badgeType: 'duration',
    views: '28m',
    uploadedAt: '1 day ago',
    ambientColor: 'rgba(42, 98, 72, 0.3)',
    categories: ['Trailers', 'Thrillers', 'Recently uploaded'],
    rowGroup: 'primary',
  },
  {
    id: 'pesamale',
    title: 'Pesamale - Official Video Song',
    channelId: 'sony-music',
    channelName: 'Sony Music',
    verified: true,
    avatars: ['./assets/avatars/sony%20music.png'],
    thumbnail: './assets/thumbnails/pesamale.jpeg',
    duration: '4:05',
    badgeType: 'music',
    views: '6.8m',
    uploadedAt: '5 days ago',
    ambientColor: 'rgba(96, 78, 128, 0.28)',
    categories: ['Music', 'Tamil Cinema', 'Indian pop music'],
    rowGroup: 'primary',
  },
  {
    id: 'om-trailer',
    title: 'OM - Official Trailer',
    channelId: 'divo-music',
    channelName: 'Divo Music',
    verified: true,
    avatars: ['./assets/avatars/diva%20music.jpeg'],
    thumbnail: './assets/thumbnails/om%20trailer.jpeg',
    videoUrl: './assets/videos/' + encodeURIComponent('O.M - Trailer (Telugu) _ Dhanush _ Mammootty _ Sai Pallavi _ Sreeleela _ Rajkumar _ Sai Abhyankkar(1080P_HD).mp4'),
    duration: '2:18',
    badgeType: 'duration',
    views: '3.1m',
    uploadedAt: '6 days ago',
    ambientColor: 'rgba(130, 68, 44, 0.28)',
    categories: ['Trailers', 'Tamil Cinema', 'Thrillers'],
    rowGroup: 'primary',
  },
  {
    id: 'dune-3',
    title: 'Dune: Part Three | Official Trailer',
    channelId: 'warner-bros',
    channelName: 'Warner Bros. Pictures',
    verified: true,
    avatars: ['./assets/avatars/warner%20bros.jpeg'],
    thumbnail: './assets/thumbnails/dune%20three.jpeg',
    videoUrl: './assets/videos/' + encodeURIComponent('Dune_ Part Three _ Final Trailer(1080P_HD).mp4'),
    duration: '2:31',
    badgeType: 'duration',
    views: '19m',
    uploadedAt: '2 days ago',
    ambientColor: 'rgba(148, 108, 62, 0.28)',
    categories: ['Trailers', 'Thrillers', 'Recently uploaded'],
    rowGroup: 'primary',
  },
  {
    id: 'godzilla-kong-supernova',
    title: 'Godzilla x Kong: Supernova | Official Trailer',
    channelId: 'warner-bros',
    channelName: 'Warner Bros. Pictures',
    verified: true,
    avatars: ['./assets/avatars/warner%20bros.jpeg'],
    thumbnail: './assets/thumbnails/supernova.jpeg',
    videoUrl: './assets/videos/' + encodeURIComponent('Godzilla x Kong_ Supernova _ Official Teaser Trailer(1080P_HD).mp4'),
    duration: '2:15',
    badgeType: 'duration',
    views: '14m',
    uploadedAt: '4 days ago',
    ambientColor: 'rgba(64, 96, 148, 0.3)',
    categories: ['Trailers', 'Thrillers'],
    rowGroup: 'primary',
  },
  {
    id: 'king',
    title: 'King | Official Announcement',
    channelId: 'red-chillies',
    channelName: 'Red Chillies Entertainment',
    verified: true,
    avatars: ['./assets/avatars/red%20chillies%20entertaiment.jpeg'],
    thumbnail: './assets/thumbnails/king.jpeg',
    videoUrl: './assets/videos/' + encodeURIComponent('KING _ Official Hindi Trailer _ Shah Rukh Khan _ Siddharth Anand _ In cinemas 24.12.26(1080P_HD).mp4'),
    duration: '1:54',
    badgeType: 'duration',
    views: '11m',
    uploadedAt: '1 wk ago',
    ambientColor: 'rgba(136, 52, 46, 0.3)',
    categories: ['Trailers', 'Thrillers'],
    rowGroup: 'primary',
  },
];

export const shorts = [];

export const sampleNotifications = [];

export function getVideoById(id) {
  return videos.find((v) => v.id === id) || shorts.find((s) => s.id === id) || null;
}

export function getVideosByCategory(category = 'All', hiddenIds = []) {
  const hidden = new Set(hiddenIds);
  const visible = videos.filter((v) => !hidden.has(v.id));
  if (!category || category === 'All') return visible;
  return visible.filter((v) => Array.isArray(v.categories) && v.categories.includes(category));
}
