/**
 * Local channel catalog and account directory.
 * Add real channels to `channelDirectory` as you upload them.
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

export const channelDirectory = [];

export function getChannelById(id) {
  return (
    channelDirectory.find((ch) => ch.id === id) ||
    availableAccounts.find((acct) => acct.channelId === id || acct.id === id) ||
    null
  );
}

export const INITIAL_VISIBLE_SUBSCRIPTIONS = 7;
