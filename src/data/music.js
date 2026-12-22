/**
 * Music destination page dataset built from our local music tracks, mixes,
 * acoustic shorts, and film soundtracks.
 */

export const musicChannelMeta = {
  id: 'yt-music-channel',
  name: 'Music',
  subscribersBase: '128m subscribers',
};

/** Featured slides in the hero carousel (matched to our current music items) */
export const heroSlideIds = [
  'alaakaa-nightfall',
  'kaattirulil-maayan',
  'midnight-terrace-unplugged',
  'mix-her-acoustic',
  'mix-late-night-lofi',
];

/** Playlist shelves displayed under the Home tab */
export const musicShelves = [
  {
    id: 'this-year',
    title: 'This year in music',
    playlists: [
      {
        id: 'pl-hits-2026',
        title: 'Hits of 2026',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-01.jpg',
        accent: '#b4483c',
        trackIds: [
          'alaakaa-nightfall',
          'kaattirulil-maayan',
          'midnight-terrace-unplugged',
          'mix-her-acoustic',
          'mix-late-night-lofi',
        ],
      },
      {
        id: 'pl-tamil-hits-2026',
        title: 'Tamil Cinema Hitlist',
        author: 'Tala Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-10.jpg',
        accent: '#c46f38',
        trackIds: [
          'alaakaa-nightfall',
          'vaanam-1998-teaser',
          'midnight-terrace-unplugged',
          'short-titanium-sling',
        ],
      },
      {
        id: 'pl-malayalam-hits-2026',
        title: 'Malayalam Hits 2026',
        author: 'Deccan Sound South',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-06.jpg',
        accent: '#99362e',
        trackIds: [
          'kaattirulil-maayan',
          'athimanoharam-trailer',
          'alaakaa-nightfall',
          'mix-her-acoustic',
        ],
      },
      {
        id: 'pl-indian-pop-2026',
        title: 'Indian Pop Hitlist',
        author: 'Indigo Records',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-11.jpg',
        accent: '#8a5c3c',
        trackIds: [
          'midnight-terrace-unplugged',
          'alaakaa-nightfall',
          'mix-her-acoustic',
          'short-uk-acoustic',
        ],
      },
      // Extra playlists shown on "Show more"
      {
        id: 'pl-nightfall-anthems',
        title: 'Nightfall & Stage Anthems',
        author: 'Tala Music',
        updated: 'Updated today',
        cover: './assets/shorts/s-05.jpg',
        accent: '#7a4438',
        trackIds: [
          'alaakaa-nightfall',
          'short-titanium-sling',
          'kaattirulil-maayan',
        ],
      },
      {
        id: 'pl-acoustic-sessions',
        title: 'Unplugged & Studio Mixes',
        author: 'Indigo Records',
        updated: 'Updated today',
        cover: './assets/shorts/s-04.jpg',
        accent: '#4a5d6e',
        trackIds: [
          'midnight-terrace-unplugged',
          'short-uk-acoustic',
          'mix-her-acoustic',
        ],
      },
      {
        id: 'pl-indie-discovery',
        title: 'Indie Discovery 2026',
        author: 'Maya Wells, JVNE',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-04.jpg',
        accent: '#6f7c58',
        trackIds: [
          'mix-her-acoustic',
          'midnight-terrace-unplugged',
          'mix-late-night-lofi',
        ],
      },
      {
        id: 'pl-midnight-coding',
        title: 'Late Night Focus & Beats',
        author: 'Drift Signal',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-12.jpg',
        accent: '#2f6579',
        trackIds: [
          'mix-late-night-lofi',
          'mix-her-acoustic',
          'midnight-terrace-unplugged',
        ],
      },
    ],
  },
  {
    id: 'biggest-hits',
    title: "Today's biggest hits",
    playlists: [
      {
        id: 'pl-south-hitlist',
        title: 'South India Hitlist',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-01.jpg',
        accent: '#a9483b',
        trackIds: [
          'alaakaa-nightfall',
          'kaattirulil-maayan',
          'athimanoharam-trailer',
          'vaanam-1998-teaser',
        ],
      },
      {
        id: 'pl-deccan-fire',
        title: 'Deccan Sound Fire',
        author: 'Deccan Sound South',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-06.jpg',
        accent: '#8d2d25',
        trackIds: [
          'kaattirulil-maayan',
          'alaakaa-nightfall',
          'midnight-terrace-unplugged',
        ],
      },
      {
        id: 'pl-ipop-certified',
        title: 'I-Pop Hits!',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-11.jpg',
        accent: '#805338',
        trackIds: [
          'midnight-terrace-unplugged',
          'alaakaa-nightfall',
          'mix-her-acoustic',
          'short-uk-acoustic',
        ],
      },
      {
        id: 'pl-cinema-themes',
        title: 'Cinema Soundtrack Certified',
        author: 'Melodi Malayalam',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-07.jpg',
        accent: '#88653c',
        trackIds: [
          'athimanoharam-trailer',
          'vaanam-1998-teaser',
          'kaattirulil-maayan',
          'alaakaa-nightfall',
        ],
      },
      {
        id: 'pl-live-stage-sessions',
        title: 'Live Studio & Stage Picks',
        author: 'Indigo Records',
        updated: 'Updated today',
        cover: './assets/shorts/s-04.jpg',
        accent: '#506478',
        trackIds: [
          'midnight-terrace-unplugged',
          'short-uk-acoustic',
          'alaakaa-nightfall',
        ],
      },
      {
        id: 'pl-lofi-architecture',
        title: 'Late Night Synth & Lo-Fi',
        author: 'Drift Signal',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-12.jpg',
        accent: '#2c5f75',
        trackIds: [
          'mix-late-night-lofi',
          'mix-her-acoustic',
          'short-tram-rain',
        ],
      },
      {
        id: 'pl-festival-nights',
        title: 'Festival Nightfall Hits',
        author: 'Tala Music',
        updated: 'Updated today',
        cover: './assets/shorts/s-05.jpg',
        accent: '#8b4339',
        trackIds: [
          'alaakaa-nightfall',
          'short-titanium-sling',
          'kaattirulil-maayan',
        ],
      },
      {
        id: 'pl-acoustic-essentials',
        title: 'Acoustic Essentials',
        author: 'Maya Wells, JVNE',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-04.jpg',
        accent: '#6f7d58',
        trackIds: [
          'mix-her-acoustic',
          'midnight-terrace-unplugged',
          'short-uk-acoustic',
        ],
      },
    ],
  },
  {
    id: 'international-2026',
    title: 'International & Indie Hits of 2026',
    playlists: [
      {
        id: 'pl-indie-pop-2026',
        title: 'Pop & Indie Hits 2026',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-04.jpg',
        accent: '#6d7a57',
        trackIds: [
          'mix-her-acoustic',
          'midnight-terrace-unplugged',
          'mix-late-night-lofi',
          'short-uk-acoustic',
        ],
      },
      {
        id: 'pl-electronic-chill-2026',
        title: 'Chill & Lo-Fi Hits 2026',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-12.jpg',
        accent: '#2c6076',
        trackIds: [
          'mix-late-night-lofi',
          'mix-her-acoustic',
          'short-tram-rain',
        ],
      },
      {
        id: 'pl-live-acoustic-2026',
        title: 'Acoustic Live Hits 2026',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/shorts/s-04.jpg',
        accent: '#54697d',
        trackIds: [
          'short-uk-acoustic',
          'midnight-terrace-unplugged',
          'mix-her-acoustic',
        ],
      },
      {
        id: 'pl-midnight-festival-2026',
        title: 'Midnight & Festive Hits',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/shorts/s-05.jpg',
        accent: '#8c4438',
        trackIds: [
          'alaakaa-nightfall',
          'short-titanium-sling',
          'kaattirulil-maayan',
        ],
      },
    ],
  },
  {
    id: 'global-hits',
    title: "Today's Global Hits",
    playlists: [
      {
        id: 'pl-the-hit-list',
        title: 'The Hit List',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-01.jpg',
        accent: '#a9483b',
        trackIds: [
          'alaakaa-nightfall',
          'kaattirulil-maayan',
          'midnight-terrace-unplugged',
          'mix-her-acoustic',
          'mix-late-night-lofi',
        ],
      },
      {
        id: 'pl-on-everything-mix',
        title: 'Ambient Soundscapes & Beats',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-12.jpg',
        accent: '#2c6076',
        trackIds: [
          'mix-late-night-lofi',
          'mix-her-acoustic',
          'short-tram-rain',
        ],
      },
      {
        id: 'pl-unplugged-certified',
        title: 'Studio Unplugged Certified',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-11.jpg',
        accent: '#805338',
        trackIds: [
          'midnight-terrace-unplugged',
          'short-uk-acoustic',
          'mix-her-acoustic',
        ],
      },
      {
        id: 'pl-cinema-hotlist',
        title: 'Cinema Scores Hotlist',
        author: 'YouTube Music',
        updated: 'Updated today',
        cover: './assets/thumbnails/v-06.jpg',
        accent: '#8d2d25',
        trackIds: [
          'kaattirulil-maayan',
          'alaakaa-nightfall',
          'athimanoharam-trailer',
          'vaanam-1998-teaser',
        ],
      },
    ],
  },
];

export const musicPosts = [
  {
    id: 'post-tala-1',
    author: 'Music',
    avatarBadge: true,
    time: '2 hours ago',
    text: 'New 4K official music video from Tala Music — "Alaakaa Nightfall" is leading this week\'s Hits of 2026.',
    videoId: 'alaakaa-nightfall',
    likes: '42k',
    comments: '1.8k',
  },
  {
    id: 'post-deccan-2',
    author: 'Music',
    avatarBadge: true,
    time: '1 day ago',
    text: 'Dark orchestral grooves meet modern cinema visuals in "Kaattirulil – Maayan - Chapter 1" by Deccan Sound South.',
    videoId: 'kaattirulil-maayan',
    likes: '18k',
    comments: '940',
  },
  {
    id: 'post-indigo-3',
    author: 'Music',
    avatarBadge: true,
    time: '5 days ago',
    text: 'Ananya Rao strips things back for an intimate late-evening session on "Midnight Terrace (Unplugged)".',
    videoId: 'midnight-terrace-unplugged',
    likes: '31k',
    comments: '1.2k',
  },
];

export function getMusicPlaylistById(playlistId) {
  for (const shelf of musicShelves) {
    const found = shelf.playlists.find((p) => p.id === playlistId);
    if (found) return found;
  }
  return null;
}

