/**
 * Local channel catalog and sidebar subscription list.
 * Local channel and account catalog data.
 */

export const availableAccounts = [
  {
    id: 'pranav-cs',
    name: 'PRANAV C S',
    handle: '@pranavcs129',
    email: 'pranavcs129@gmail.com',
    avatar: './assets/avatars/user-avatar.svg',
    channelId: 'pranav-cs',
    regionCode: 'IN',
    subscribersLabel: 'No subscribers',
  },
];

export const currentUser = availableAccounts[0];

export function getAccountById(id) {
  return availableAccounts.find((acct) => acct.id === id) || availableAccounts[0];
}

export const subscriptions = [
  {
    id: 'aedits',
    name: 'Aedits',
    handle: '@aedits',
    avatar: './assets/avatars/ch-aedits.svg',
    unread: false,
    verified: false,
  },
  {
    id: 'af-world',
    name: 'AF WORLD by AF…',
    fullName: 'AF WORLD by Afsal',
    handle: '@afworldbyafsal',
    avatar: './assets/avatars/ch-af-world.svg',
    unread: true,
    verified: false,
  },
  {
    id: 'af-vlogs',
    name: 'AF WORLD VLOGS',
    handle: '@afworldvlogs',
    avatar: './assets/avatars/ch-af-vlogs.svg',
    unread: false,
    verified: false,
  },
  {
    id: 'aizi-channel',
    name: 'AiZi CHANNEL',
    handle: '@aizichannel',
    avatar: './assets/avatars/ch-aizi.svg',
    unread: false,
    verified: false,
  },
  {
    id: 'akhil-nrd',
    name: 'Akhil Nrd',
    handle: '@akhilnrd',
    avatar: './assets/avatars/ch-akhil-nrd.svg',
    unread: true,
    verified: true,
  },
  {
    id: 'akhilsha-ansar',
    name: 'Akhilsha Ansar',
    handle: '@akhilshaansar',
    avatar: './assets/avatars/ch-akhilsha.svg',
    unread: false,
    verified: false,
  },
  {
    id: 'akshay-vlogs',
    name: 'AKSHAY- VLOGG…',
    fullName: 'AKSHAY VLOGS',
    handle: '@akshayvlogs',
    avatar: './assets/avatars/ch-akshay.svg',
    unread: true,
    verified: false,
  },
  // Revealed when user clicks "Show more"
  {
    id: 'tala-music',
    name: 'Tala Music',
    handle: '@talamusic',
    avatar: './assets/avatars/ch-tala.svg',
    unread: true,
    verified: true,
  },
  {
    id: 'kettoo',
    name: 'Kettoo',
    handle: '@kettoo',
    avatar: './assets/avatars/ch-kettoo.svg',
    unread: false,
    verified: true,
  },
  {
    id: 'framecut-media',
    name: 'Framecut Media',
    handle: '@framecutmedia',
    avatar: './assets/avatars/ch-framecut.svg',
    unread: true,
    verified: true,
  },
  {
    id: 'deccan-sound',
    name: 'Deccan Sound South',
    handle: '@deccansoundsouth',
    avatar: './assets/avatars/ch-deccan.svg',
    unread: false,
    verified: true,
  },
  {
    id: 'silicon-atlas',
    name: 'Silicon Atlas',
    handle: '@siliconatlas',
    avatar: './assets/avatars/ch-silicon.svg',
    unread: false,
    verified: true,
  },
];

export const channelDirectory = [
  ...subscriptions,
  {
    id: 'ifl',
    name: 'MG Indian Football League',
    handle: '@mgifl',
    avatar: './assets/avatars/ch-ifl.svg',
    verified: true,
  },
  {
    id: 'maya-wells',
    name: 'Maya Wells',
    handle: '@mayawells',
    avatar: './assets/avatars/ch-maya.svg',
    verified: true,
  },
  {
    id: 'melodi-malayalam',
    name: 'Melodi Malayalam',
    handle: '@melodimalayalam',
    avatar: './assets/avatars/ch-melodi.svg',
    verified: true,
  },
  {
    id: 'voxel-yard',
    name: 'Voxel Yard',
    handle: '@voxelyard',
    avatar: './assets/avatars/ch-voxel.svg',
    verified: true,
  },
  {
    id: 'kaveri-pictures',
    name: 'Kaveri Pictures',
    handle: '@kaveripictures',
    avatar: './assets/avatars/ch-kaveri.svg',
    verified: true,
  },
  {
    id: 'indigo-records',
    name: 'Indigo Records',
    handle: '@indigorecords',
    avatar: './assets/avatars/ch-indigo.svg',
    verified: true,
  },
  {
    id: 'drift-signal',
    name: 'Drift Signal',
    handle: '@driftsignal',
    avatar: './assets/avatars/ch-drift.svg',
    verified: false,
  },
  {
    id: 'freeofhope',
    name: 'freeofhope',
    handle: '@freeofhope',
    avatar: './assets/avatars/bg.jpg',
    verified: false,
  },
];

export function getChannelById(id) {
  return (
    channelDirectory.find((ch) => ch.id === id) ||
    availableAccounts.find((acct) => acct.channelId === id || acct.id === id) ||
    null
  );
}

export const INITIAL_VISIBLE_SUBSCRIPTIONS = 7;

