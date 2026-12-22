/**
 * YouTube Desktop Settings Page Controller
 * Implements all 8 reference tabs with localStorage persistence and reused header/profile menu.
 */

import '../css/settings.css';
import { icons } from './icons.js';
import { getAccountById } from '../data/channels.js';
import { storage } from './storage.js';
import { showToast } from './toast.js';
import {
  settingsIllustrations,
  connectedAppLogos,
} from './settingsIllustrations.js';

let navNavigate = null;
let navReplace = null;
let navEl = null;
let panelEl = null;
let scrimEl = null;

const TABS = [
  { id: 'account', label: 'Account' },
  { id: 'time', label: 'Time management' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'playback', label: 'Playback and performance' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'connected', label: 'Connected apps' },
  { id: 'billing', label: 'Billing and payments' },
  { id: 'advanced', label: 'Advanced settings' },
];

const DEFAULT_SETTINGS = {
  shortsLimit: false,
  desktopNotifs: false,
  notifSubscriptions: true,
  notifRecommended: true,
  notifChannelActivity: true,
  notifCommentActivity: true,
  notifMentions: true,
  notifReusing: true,
  notifPromotional: true,
  emailAll: true,
  emailProductUpdates: false,
  emailPremium: false,
  emailCreatorUpdates: false,
  emailBrandPartnerships: false,
  emailVideoLinking: true,
  emailFamilyCentre: false,
  emailLanguage: 'English (US)',
  infoCards: true,
  videoPreviews: true,
  subsPrivate: false,
  allowMentions: false,
  liveChatLeaderboard: true,
  liveChatSuperChat: true,
  quickPurchase: false,
  connectedApps: {},
};

const CONNECTED_APPS = [
  {
    id: 'activision',
    name: 'Activision ID',
    desc: 'Connect accounts and watch approved events and videos for a chance to win in-game rewards',
  },
  {
    id: 'battlenet',
    name: 'Battle.net',
    desc: 'Connect accounts and watch approved events and videos for a chance to win in-game rewards',
  },
  {
    id: 'ea',
    name: 'Electronic Arts',
    desc: 'Connect accounts and watch approved events and videos for a chance to win in-game rewards',
  },
  {
    id: 'epic',
    name: 'Epic Games',
    desc: 'Connect accounts and watch approved events and videos for a chance to win in-game rewards',
  },
  {
    id: 'espn',
    name: 'ESPN',
    desc: 'Connect accounts to track your fantasy scores while watching NFL games and stream live sports in the ESPN app',
  },
  {
    id: 'garena',
    name: 'Garena',
    desc: 'Connect accounts and watch approved events and videos for a chance to win in-game rewards',
  },
];

const USER_ID = 'JAU8MPq8HoWnrthmbizq6g';
const CHANNEL_ID = 'UCJAU8MPq8HoWnrthmbizq6g';

const stored = storage.getSettingsState({});
const state = {
  ...DEFAULT_SETTINGS,
  ...stored,
  connectedApps: { ...(stored.connectedApps || {}) },
};

function saveState() {
  storage.setSettingsState(state);
}

function getActiveAccount() {
  const acct = getAccountById(storage.getActiveAccountId());
  return {
    ...acct,
    displayEmail:
      acct.id === 'pranav-cs' ? 'pranavcs129@gmail.com' : acct.email,
  };
}

// ---------------------------------------------------------------------------
// Reusable DOM builders
// ---------------------------------------------------------------------------

function makeHero({ eyebrow, title, subtitles = [], illustration = '' }) {
  const frag = document.createDocumentFragment();

  const ey = document.createElement('p');
  ey.className = 'st-eyebrow';
  ey.textContent = eyebrow;
  frag.append(ey);

  const hero = document.createElement('div');
  hero.className = 'st-hero';

  const text = document.createElement('div');
  text.className = 'st-hero-text';

  const h2 = document.createElement('h2');
  h2.className = 'st-hero-title';
  h2.textContent = title;
  text.append(h2);

  subtitles.forEach((line) => {
    const p = document.createElement('p');
    p.className = 'st-hero-subtitle';
    if (typeof line === 'string') p.textContent = line;
    else p.append(line);
    text.append(p);
  });

  hero.append(text);

  if (illustration) {
    const ill = document.createElement('div');
    ill.className = 'st-hero-illustration';
    ill.innerHTML = illustration;
    hero.append(ill);
  }

  frag.append(hero);

  const hr = document.createElement('hr');
  hr.className = 'st-divider';
  frag.append(hr);

  return frag;
}

function makeSectionHead(title, desc = null) {
  const div = document.createElement('div');
  div.className = 'st-section-head';
  const h3 = document.createElement('h3');
  h3.className = 'st-section-title';
  h3.textContent = title;
  div.append(h3);
  if (desc) {
    const p = document.createElement('p');
    p.className = 'st-section-desc';
    if (typeof desc === 'string') p.textContent = desc;
    else p.append(desc);
    div.append(p);
  }
  return div;
}

function makeRow(label, content, tight = false) {
  const row = document.createElement('div');
  row.className = 'st-row';

  const lbl = document.createElement('div');
  lbl.className = 'st-row-label';
  lbl.textContent = label;

  const ctrl = document.createElement('div');
  ctrl.className = tight ? 'st-row-control tight' : 'st-row-control';
  if (Array.isArray(content)) ctrl.append(...content);
  else ctrl.append(content);

  row.append(lbl, ctrl);
  return row;
}

function makeActionLink(label, onClick, inline = false) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = inline ? 'st-link inline' : 'st-link';
  btn.textContent = label;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}

function makeToggle({ key, title, descNodes, onChange }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'st-toggle-item';
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', String(Boolean(state[key])));

  const sw = document.createElement('span');
  sw.className = 'st-toggle-switch';
  sw.innerHTML = `<span class="st-toggle-thumb"></span>`;

  const body = document.createElement('span');
  body.className = 'st-toggle-text';

  const t = document.createElement('span');
  t.className = 'st-toggle-title';
  t.textContent = title;
  body.append(t);

  if (descNodes) {
    const d = document.createElement('span');
    d.className = 'st-toggle-desc';
    if (typeof descNodes === 'string') d.textContent = descNodes;
    else d.append(...(Array.isArray(descNodes) ? descNodes : [descNodes]));
    body.append(d);
  }

  btn.append(sw, body);
  btn.addEventListener('click', () => {
    state[key] = !state[key];
    btn.setAttribute('aria-checked', String(state[key]));
    saveState();
    if (onChange) onChange(state[key]);
    else showToast(`${title}: ${state[key] ? 'On' : 'Off'}`);
  });

  return btn;
}

function offlineNote(label) {
  return () => showToast(`${label} is currently unavailable`);
}

// ---------------------------------------------------------------------------
// Tab Renderers
// ---------------------------------------------------------------------------

let activeTab = 'account';

function switchTab(tabId, { syncHistory = true } = {}) {
  const valid = TABS.find((t) => t.id === tabId) ? tabId : 'account';
  activeTab = valid;
  if (syncHistory) {
    navReplace?.(`./settings.html?tab=${encodeURIComponent(valid)}`, { preserveScroll: true });
  }
  document.title = `${TABS.find((t) => t.id === valid).label} — Settings — YouTube`;
  document.body.classList.remove('settings-drawer-open');
  if (scrimEl) scrimEl.hidden = true;
  renderNav();
  renderPanel();
  window.scrollTo({ top: 0 });
}

function renderAccountTab() {
  const acct = getActiveAccount();
  const frag = document.createDocumentFragment();

  frag.append(
    makeHero({
      eyebrow: 'Account',
      title: 'Choose how you appear and what you see on YouTube',
      subtitles: [`Signed in as ${acct.displayEmail}`],
      illustration: settingsIllustrations.account,
    }),
  );

  frag.append(
    makeSectionHead(
      'Your YouTube channel',
      'This is your public presence on YouTube. You need a channel to upload your own videos, comment on videos or create playlists.',
    ),
  );

  const channelWrap = document.createElement('div');
  const chRow = document.createElement('div');
  chRow.className = 'st-channel-row';
  const chAvatar = document.createElement('img');
  chAvatar.className = 'st-channel-avatar';
  chAvatar.src = acct.avatar;
  chAvatar.alt = acct.name;
  chAvatar.width = 56;
  chAvatar.height = 56;
  const chName = document.createElement('span');
  chName.className = 'st-channel-name';
  chName.textContent = acct.name;
  chRow.append(chAvatar, chName);

  const linkStack = document.createElement('div');
  linkStack.className = 'st-link-stack';
  linkStack.append(
    makeActionLink('Channel status and features', offlineNote('Channel status and features')),
    makeActionLink('Create a new channel', offlineNote('Channel creation')),
    makeActionLink('View advanced settings', () => switchTab('advanced')),
  );
  channelWrap.append(chRow, linkStack);
  frag.append(makeRow('Your channel', channelWrap));

  const hr = document.createElement('hr');
  hr.className = 'st-divider compact';
  frag.append(hr);

  frag.append(
    makeSectionHead(
      'Your account',
      'You sign in to YouTube with your Google Account',
    ),
  );

  const gDesc = document.createElement('p');
  gDesc.className = 'st-helper';
  gDesc.textContent = 'You will be redirected to your Google Account page';
  frag.append(
    makeRow(
      'Google Account',
      [makeActionLink('View or change your Google Account settings', offlineNote('Google Account')), gDesc],
      true,
    ),
  );

  const fDesc = document.createElement('p');
  fDesc.className = 'st-helper';
  fDesc.textContent = 'Tools to connect parents, kids and teens on YouTube';
  frag.append(
    makeRow(
      'Family Centre',
      [makeActionLink("Manage kids' profiles and features for teens", offlineNote('Family Centre')), fDesc],
      true,
    ),
  );

  const memLine = document.createElement('p');
  memLine.className = 'st-helper';
  memLine.append(
    'No membership | ',
    makeActionLink('Get YouTube Premium', offlineNote('YouTube Premium'), true),
  );
  frag.append(makeRow('Membership', memLine, true));

  return frag;
}

function renderTimeTab() {
  const frag = document.createDocumentFragment();
  frag.append(
    makeHero({
      eyebrow: 'Time management',
      title: 'Manage your time on YouTube',
    }),
  );

  frag.append(
    makeRow(
      'Daily limits',
      makeToggle({
        key: 'shortsLimit',
        title: 'Shorts Feed',
        descNodes: 'Set how much time you can scroll on Shorts each day',
      }),
    ),
  );
  return frag;
}

function renderNotificationsTab() {
  const acct = getActiveAccount();
  const frag = document.createDocumentFragment();

  frag.append(
    makeHero({
      eyebrow: 'Notifications',
      title: 'Choose when and how to be notified',
      subtitles: ["Select push and email notifications that you'd like to receive"],
      illustration: settingsIllustrations.notifications,
    }),
  );

  frag.append(makeSectionHead('General', 'Manage your mobile and desktop notifications'));

  frag.append(
    makeRow(
      'Desktop notifications',
      makeToggle({
        key: 'desktopNotifs',
        title: 'Get notifications in this browser',
        descNodes: "Receive notifications on your computer, even if you're not watching YouTube",
      }),
    ),
  );

  const subLink = makeActionLink("channels that I'm subscribed to", () => {
    navNavigate?.('./channel.html?section=subscriptions');
  }, true);

  frag.append(
    makeRow('Your preferences', [
      makeToggle({
        key: 'notifSubscriptions',
        title: 'Subscriptions',
        descNodes: ['Notify me about activity from the ', subLink],
      }),
      makeToggle({
        key: 'notifRecommended',
        title: 'Recommended videos',
        descNodes: 'Notify me of videos that I might like based on what I watch',
      }),
      makeToggle({
        key: 'notifChannelActivity',
        title: 'Activity on my channel',
        descNodes: 'Notify me about comments and other activity on my channel or videos',
      }),
      makeToggle({
        key: 'notifCommentActivity',
        title: 'Activity on my comments',
        descNodes: 'Notify me about replies, likes and other activity on my comments, and activity on my posts on other channels',
      }),
      makeToggle({
        key: 'notifMentions',
        title: 'Mentions',
        descNodes: 'Notify me when others mention my channel',
      }),
      makeToggle({
        key: 'notifReusing',
        title: 'Others reusing my content',
        descNodes: 'Notify me when others share, remix or respond to my content on their channels',
      }),
      makeToggle({
        key: 'notifPromotional',
        title: 'Promotional content and offerings',
        descNodes: 'Notify me of promotional content and offerings, like members-only perks',
      }),
    ]),
  );

  const hr = document.createElement('hr');
  hr.className = 'st-divider compact';
  frag.append(hr);

  const emailDesc = document.createDocumentFragment();
  emailDesc.append(
    `Your emails are sent to ${acct.displayEmail}. To unsubscribe from an email, click the 'Unsubscribe' link at the bottom of it. `,
    makeActionLink('Learn more', offlineNote('Email help'), true),
    ' about emails from YouTube.',
  );
  frag.append(makeSectionHead('Email notifications', emailDesc));

  const emailList = document.createElement('div');
  emailList.className = 'st-row-control';
  emailList.append(
    makeToggle({
      key: 'emailAll',
      title: 'Get all emails',
      descNodes: 'You may still receive emails regarding your account, required service announcements, legal notifications and privacy matters',
    }),
  );

  const addSub = (label, toggles) => {
    const h = document.createElement('h4');
    h.className = 'st-subhead';
    h.textContent = label;
    emailList.append(h, ...toggles);
  };

  addSub('Your preferences', [
    makeToggle({
      key: 'emailProductUpdates',
      title: 'General product updates',
      descNodes: 'Announcements and recommendations',
    }),
  ]);
  addSub('Memberships', [
    makeToggle({
      key: 'emailPremium',
      title: 'YouTube Premium',
      descNodes: 'Announcements, updates and recommendations from YouTube Premium and YouTube Music Premium',
    }),
  ]);
  addSub('Your channel', [
    makeToggle({
      key: 'emailCreatorUpdates',
      title: 'Creator updates and announcements',
      descNodes: 'Product announcements, creator events and personalised tips to grow your YouTube channel',
    }),
    makeToggle({
      key: 'emailBrandPartnerships',
      title: 'Brand partnerships',
      descNodes: 'Sponsorship offers from brands',
    }),
    makeToggle({
      key: 'emailVideoLinking',
      title: 'Video linking requests from brands',
      descNodes: 'Notifications when brands ask to feature your videos in ads or view campaign stats',
    }),
  ]);
  addSub('Family Centre', [
    makeToggle({
      key: 'emailFamilyCentre',
      title: 'Product updates for YouTube and YouTube Kids',
      descNodes: "By turning on this setting, you're opting in to emails with recommended content, tips and product updates for families",
    }),
  ]);

  const langHeading = document.createElement('h4');
  langHeading.className = 'st-subhead';
  langHeading.textContent = 'Language';

  const selectWrap = document.createElement('div');
  selectWrap.className = 'st-select-wrap';
  const selectLabel = document.createElement('label');
  selectLabel.className = 'st-select-label';
  selectLabel.htmlFor = 'st-email-lang';
  selectLabel.textContent = 'Email language';
  const select = document.createElement('select');
  select.id = 'st-email-lang';
  select.className = 'st-select';
  ['English (US)', 'English (UK)', 'English (India)', 'മലയാളം', 'தமிழ்', 'हिन्दी'].forEach((lang) => {
    const opt = document.createElement('option');
    opt.value = lang;
    opt.textContent = lang;
    opt.selected = state.emailLanguage === lang;
    select.append(opt);
  });
  select.addEventListener('change', () => {
    state.emailLanguage = select.value;
    saveState();
    showToast(`Email language set to ${select.value}`);
  });
  const chev = document.createElement('span');
  chev.className = 'st-select-chevron';
  chev.innerHTML = icons.chevronDown;
  selectWrap.append(selectLabel, select, chev);

  const langNote = document.createElement('p');
  langNote.className = 'st-helper small';
  langNote.textContent = 'This setting applies to emails only';

  emailList.append(langHeading, selectWrap, langNote);
  frag.append(emailList);
  return frag;
}

function renderPlaybackTab() {
  const frag = document.createDocumentFragment();

  frag.append(
    makeHero({
      eyebrow: 'Playback and performance',
      title: 'Control your video viewing experience',
      illustration: settingsIllustrations.playback,
    }),
  );

  frag.append(makeSectionHead('Language', 'Language settings apply to your account'));

  const langDesc = document.createElement('p');
  langDesc.className = 'st-helper small';
  langDesc.append(
    'Languages in which you want to watch your videos. ',
    makeActionLink('Learn more', offlineNote('Preferred languages help'), true),
  );
  frag.append(
    makeRow(
      'Preferred languages',
      [makeActionLink('Add or edit languages', offlineNote('Language editor')), langDesc],
      true,
    ),
  );

  const hr = document.createElement('hr');
  hr.className = 'st-divider compact';
  frag.append(hr);

  frag.append(makeSectionHead('Playback', 'Playback settings apply to this browser only'));

  const cbRow = document.createElement('div');
  cbRow.className = 'st-checkbox-row';
  const cbBtn = document.createElement('button');
  cbBtn.type = 'button';
  cbBtn.className = 'st-checkbox-btn';
  cbBtn.setAttribute('role', 'checkbox');
  cbBtn.setAttribute('aria-checked', String(state.infoCards));
  cbBtn.innerHTML = `<span class="st-checkbox-box">${state.infoCards ? icons.check : ''}</span><span>Show in-video info cards</span>`;
  cbBtn.addEventListener('click', () => {
    state.infoCards = !state.infoCards;
    cbBtn.setAttribute('aria-checked', String(state.infoCards));
    cbBtn.querySelector('.st-checkbox-box').innerHTML = state.infoCards ? icons.check : '';
    saveState();
    showToast(`In-video info cards ${state.infoCards ? 'enabled' : 'disabled'}`);
  });
  const helpBtn = document.createElement('button');
  helpBtn.type = 'button';
  helpBtn.className = 'st-checkbox-help';
  helpBtn.setAttribute('aria-label', 'Info cards help');
  helpBtn.innerHTML = icons.help;
  helpBtn.addEventListener('click', () => {
    showToast('Info cards are clickable panels shown during playback');
  });
  cbRow.append(cbBtn, helpBtn);

  frag.append(makeRow('Info cards', cbRow));
  frag.append(
    makeRow(
      'Browsing',
      makeToggle({
        key: 'videoPreviews',
        title: 'Video previews',
        descNodes: 'Video previews will play when you hover over thumbnails',
      }),
    ),
  );

  return frag;
}

function renderPrivacyTab() {
  const frag = document.createDocumentFragment();

  const sub2 = document.createDocumentFragment();
  sub2.append(
    'Review ',
    makeActionLink('YouTube Terms of Service', offlineNote('Terms of Service'), true),
    ' and ',
    makeActionLink('Google Privacy Policy', offlineNote('Privacy Policy'), true),
  );

  frag.append(
    makeHero({
      eyebrow: 'Privacy',
      title: 'Manage what you share on YouTube',
      subtitles: ['Choose who can see your subscriptions', sub2],
      illustration: settingsIllustrations.privacy,
    }),
  );

  frag.append(
    makeRow(
      'Subscriptions',
      makeToggle({
        key: 'subsPrivate',
        title: 'Keep all my subscriptions private',
        descNodes: [
          "Your subscriptions won't be visible to others, unless you use features that make them public. ",
          makeActionLink('Learn more', offlineNote('Subscription privacy'), true),
          ' about what could make your subscriptions visible or manage your subscriptions ',
          makeActionLink('here', () => { navNavigate?.('./channel.html?section=subscriptions'); }, true),
          '.',
        ],
      }),
    ),
  );

  frag.append(
    makeRow(
      'Mentions',
      makeToggle({
        key: 'allowMentions',
        title: 'Allow users to mention me',
        descNodes: [
          'Anyone can mention you in video titles, video descriptions, posts and comments. Manage the notification settings for mentions ',
          makeActionLink('here', () => switchTab('notifications'), true),
          '.',
        ],
      }),
    ),
  );

  frag.append(
    makeRow('Live chat', [
      makeToggle({
        key: 'liveChatLeaderboard',
        title: 'Top fans leaderboard and levels',
        descNodes: [
          'Earn experience points (XP) to rank on top fans leaderboards and unlock level emoji. Turning this off removes your leaderboard participation and any unlocked emoji. ',
          makeActionLink('Learn more', offlineNote('Top fans leaderboard'), true),
        ],
      }),
      makeToggle({
        key: 'liveChatSuperChat',
        title: 'Super Chat and Super Stickers celebrations',
        descNodes: [
          'Super Chat and Super Stickers purchase milestones will be publicly announced in live chat. ',
          makeActionLink('Learn more', offlineNote('Super Chat celebrations'), true),
        ],
      }),
    ]),
  );

  const adsText = document.createElement('p');
  adsText.className = 'st-helper small';
  adsText.append(
    'You may see ads on YouTube based on general factors, like the topic of a video. The ads that you see may also depend on your choices on ',
    makeActionLink('My Ad Centre', offlineNote('My Ad Centre'), true),
    '. To learn more about how ads work for family accounts with children, visit the ',
    makeActionLink('Google for Families Help Centre', offlineNote('Families Help Centre'), true),
    '.',
  );
  frag.append(makeRow('Ads on YouTube', adsText));

  return frag;
}

function renderConnectedTab() {
  const frag = document.createDocumentFragment();

  const sub2 = document.createDocumentFragment();
  sub2.append(
    makeActionLink('See all sites authorised to access your Google Account', offlineNote('Authorised sites'), true),
  );

  frag.append(
    makeHero({
      eyebrow: 'Connected apps',
      title: 'Expand your experience',
      subtitles: ['Connect YouTube with other apps and watch more easily', sub2],
      illustration: settingsIllustrations.connected,
    }),
  );

  const list = document.createElement('div');
  list.className = 'st-apps-list';

  CONNECTED_APPS.forEach((app) => {
    const isConnected = Boolean(state.connectedApps[app.id]);
    const row = document.createElement('div');
    row.className = 'st-app-row';

    const logo = document.createElement('div');
    logo.className = 'st-app-logo';
    logo.innerHTML = connectedAppLogos[app.id];

    const body = document.createElement('div');
    body.className = 'st-app-body';
    const name = document.createElement('p');
    name.className = 'st-app-name';
    name.textContent = app.name;
    const desc = document.createElement('p');
    desc.className = 'st-app-desc';
    desc.textContent = app.desc;
    body.append(name, desc);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = isConnected ? 'st-outline-btn is-connected' : 'st-outline-btn';
    btn.textContent = isConnected ? 'Connected' : 'Connect';
    btn.addEventListener('click', () => {
      state.connectedApps[app.id] = !state.connectedApps[app.id];
      const now = state.connectedApps[app.id];
      btn.classList.toggle('is-connected', now);
      btn.textContent = now ? 'Connected' : 'Connect';
      saveState();
      showToast(now ? `Connected ${app.name} locally` : `Disconnected ${app.name}`);
    });

    row.append(logo, body, btn);
    list.append(row);
  });

  frag.append(list);
  return frag;
}

function renderBillingTab() {
  const frag = document.createDocumentFragment();
  frag.append(
    makeHero({
      eyebrow: 'Billing and payments',
      title: 'Choose how you make purchases on YouTube',
    }),
  );

  const row = document.createElement('div');
  row.className = 'st-row-inline';

  const copy = document.createElement('div');
  const title = document.createElement('p');
  title.className = 'st-app-name';
  const desc = document.createElement('p');
  desc.className = 'st-app-desc';
  const learn = makeActionLink('Learn more about purchase verification', offlineNote('Purchase verification'));
  learn.style.display = 'inline-block';
  learn.style.marginTop = '4px';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'st-outline-btn';

  const sync = () => {
    title.textContent = state.quickPurchase
      ? 'Quick purchase is enabled.'
      : 'Quick purchase is disabled.';
    desc.textContent = state.quickPurchase
      ? 'You can complete eligible YouTube purchases without extra verification prompts'
      : 'You will be asked to verify your account for all YouTube purchases';
    btn.textContent = state.quickPurchase ? 'Disable' : 'Enable';
    btn.classList.toggle('is-connected', state.quickPurchase);
  };
  sync();

  btn.addEventListener('click', () => {
    state.quickPurchase = !state.quickPurchase;
    saveState();
    sync();
    showToast(`Quick purchase ${state.quickPurchase ? 'enabled' : 'disabled'}`);
  });

  copy.append(title, desc, learn);
  row.append(copy, btn);
  frag.append(row);
  return frag;
}

function makeCopyField(value, label) {
  const field = document.createElement('div');
  field.className = 'st-id-field';

  const span = document.createElement('span');
  span.className = 'st-id-value';
  span.textContent = value;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'st-copy-btn';
  btn.textContent = 'Copy';
  btn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(value);
      showToast(`${label} copied to clipboard`);
    } catch {
      showToast(`${label}: ${value}`);
    }
  });

  field.append(span, btn);
  return field;
}

function renderAdvancedTab() {
  const frag = document.createDocumentFragment();
  frag.append(
    makeHero({
      eyebrow: 'Advanced settings',
      title: 'Set up YouTube exactly how you want it',
      illustration: settingsIllustrations.advanced,
    }),
  );

  frag.append(makeRow('User ID', makeCopyField(USER_ID, 'User ID')));
  frag.append(makeRow('Channel ID', makeCopyField(CHANNEL_ID, 'Channel ID')));

  const makeLinkRow = (rowLabel, linkText, helperText) => {
    const p = document.createElement('p');
    p.className = 'st-helper small';
    p.textContent = helperText;
    return makeRow(
      rowLabel,
      [makeActionLink(linkText, offlineNote(linkText)), p],
      true,
    );
  };

  frag.append(
    makeLinkRow(
      'Move channel',
      'Move channel to a brand account',
      'You can move your channel to a brand account',
    ),
    makeLinkRow(
      'Hide channel',
      'Hide your channel',
      'No one else will be able to find your channel or watch your videos',
    ),
    makeLinkRow(
      'Delete channel',
      'Delete channel',
      "Deleting your YouTube channel won't close your Google Account",
    ),
  );

  return frag;
}

function renderNav() {
  navEl.innerHTML = '';
  TABS.forEach((tab) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'settings-nav-btn';
    if (tab.id === activeTab) {
      btn.classList.add('is-active');
      btn.setAttribute('aria-current', 'page');
    }
    btn.textContent = tab.label;
    btn.addEventListener('click', () => switchTab(tab.id));
    navEl.append(btn);
  });
}

function renderPanel() {
  panelEl.innerHTML = '';
  let node;
  switch (activeTab) {
    case 'time':
      node = renderTimeTab();
      break;
    case 'notifications':
      node = renderNotificationsTab();
      break;
    case 'playback':
      node = renderPlaybackTab();
      break;
    case 'privacy':
      node = renderPrivacyTab();
      break;
    case 'connected':
      node = renderConnectedTab();
      break;
    case 'billing':
      node = renderBillingTab();
      break;
    case 'advanced':
      node = renderAdvancedTab();
      break;
    default:
      node = renderAccountTab();
  }
  panelEl.append(node);
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

export function mount(outlet, { params, navigate, replace, setCustomToggle }) {
  navNavigate = navigate;
  navReplace = replace;
  document.body.classList.add('settings-page');
  outlet.innerHTML = `
    <div id="settings-scrim" class="settings-scrim" hidden></div>
    <aside id="settings-sidebar" class="settings-sidebar" aria-label="Settings sections">
      <h1 class="settings-sidebar-heading">Settings</h1>
      <nav id="settings-nav" class="settings-nav" aria-label="Settings tabs"></nav>
    </aside>
    <main id="settings-content" class="settings-main" tabindex="-1">
      <div id="settings-panel" class="settings-panel"></div>
    </main>
  `;

  navEl = outlet.querySelector('#settings-nav');
  panelEl = outlet.querySelector('#settings-panel');
  scrimEl = outlet.querySelector('#settings-scrim');

  scrimEl.addEventListener('click', () => {
    document.body.classList.remove('settings-drawer-open');
    scrimEl.hidden = true;
  });

  setCustomToggle?.(() => {
    if (window.innerWidth <= 960) {
      const open = !document.body.classList.contains('settings-drawer-open');
      document.body.classList.toggle('settings-drawer-open', open);
      scrimEl.hidden = !open;
    } else {
      navigate('./index.html');
    }
  });

  const initialTab = params?.get('tab') || 'account';
  switchTab(initialTab, { syncHistory: false });

  return {
    update({ params: nextParams }) {
      const nextTab = nextParams?.get('tab') || 'account';
      if (nextTab !== activeTab) {
        switchTab(nextTab, { syncHistory: false });
      }
      return true;
    },
    unmount() {
      setCustomToggle?.(null);
      document.body.classList.remove('settings-page', 'settings-drawer-open');
      navEl = null;
      panelEl = null;
      scrimEl = null;
    },
  };
}

