/**
 * Local channel catalog and account directory.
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

export const subscriptions = [];

export const channelDirectory = [
  {
    id: 'divo-music',
    name: 'Divo Music',
    handle: '@divomusic',
    avatar: './assets/avatars/diva%20music.jpeg',
    verified: true,
  },
  {
    id: 'sony-music',
    name: 'Sony Music',
    handle: '@sonymusic',
    avatar: './assets/avatars/sony%20music.png',
    verified: true,
  },
  {
    id: 'marvel-entertainment',
    name: 'Marvel Entertainment',
    handle: '@marvel',
    avatar: './assets/avatars/marval%20entertaiment.jpeg',
    verified: true,
  },
  {
    id: 'warner-bros',
    name: 'Warner Bros. Pictures',
    handle: '@warnerbros',
    avatar: './assets/avatars/warner%20bros.jpeg',
    verified: true,
  },
  {
    id: 'red-chillies',
    name: 'Red Chillies Entertainment',
    handle: '@redchillies',
    avatar: './assets/avatars/red%20chillies%20entertaiment.jpeg',
    verified: true,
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
