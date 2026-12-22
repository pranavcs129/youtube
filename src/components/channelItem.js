/**
 * Reusable sidebar subscription channel item renderer.
 * Renders a subscribed channel row inside the left navigation sidebar.
 */

export function createChannelItem(channel) {
  const link = document.createElement('a');
  link.className = 'sidebar-item channel-item';
  link.href = `./channel.html?c=${encodeURIComponent(channel.id)}`;
  link.title = channel.fullName || channel.name;

  const avatar = document.createElement('img');
  avatar.className = 'channel-item-avatar';
  avatar.src = channel.avatar;
  avatar.alt = '';
  avatar.width = 24;
  avatar.height = 24;
  avatar.loading = 'lazy';

  const label = document.createElement('span');
  label.className = 'sidebar-item-label';
  label.textContent = channel.name;

  link.append(avatar, label);

  if (channel.unread) {
    const dot = document.createElement('span');
    dot.className = 'channel-unread-dot';
    dot.setAttribute('aria-label', 'New content');
    link.append(dot);
  }

  return link;
}
