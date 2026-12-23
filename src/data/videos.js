/**
 * Structured local homepage dataset.
 * Add your real video, short, and notification entries here.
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

export const videos = [];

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
