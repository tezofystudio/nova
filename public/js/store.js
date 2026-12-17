/**
 * Local persistence for My List, viewing progress and watched episodes.
 */

import { trailerSource } from './dom.js';

const LIST_KEY = 'nova.list.v1';
const VIEWS_KEY = 'nova.views.v1';
const EPISODES_KEY = 'nova.episodes.v1';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage can be unavailable in private mode. */
  }
}

function notify(name) {
  window.dispatchEvent(new CustomEvent(name));
}

export function normalizeItem(raw, fallbackType = 'movie') {
  if (!raw) return null;
  const type = raw.type === 'series' || fallbackType === 'series' ? 'series' : 'movie';
  const rating = Number(raw.rating ?? raw.imdbRating);

  return {
    id: raw.id || raw.imdb_id,
    type,
    source: raw.source || '',
    originalLanguage: raw.originalLanguage || '',
    languageId: raw.languageId || '',
    countryCode: raw.countryCode || '',
    mediaType: raw.mediaType || '',
    name: raw.name || 'Untitled',
    year: raw.year ? String(raw.year).slice(0, 4) : '',
    rating: Number.isFinite(rating) ? rating : null,
    runtime: raw.runtime || '',
    genres: Array.isArray(raw.genres) ? raw.genres.slice(0, 4) : Array.isArray(raw.genre) ? raw.genre.slice(0, 4) : [],
    poster: raw.poster || '',
    background: raw.background || '',
    logo: raw.logo || '',
    trailer: trailerSource(raw)
  };
}

export function getList() {
  const list = read(LIST_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function isSaved(id, type) {
  return getList().some((item) => item.id === id && item.type === type);
}

export function toggleSaved(raw) {
  const item = normalizeItem(raw, raw?.type);
  if (!item?.id) return false;

  const list = getList();
  const index = list.findIndex((entry) => entry.id === item.id && entry.type === item.type);

  if (index >= 0) {
    list.splice(index, 1);
    write(LIST_KEY, list);
    notify('nova:listchange');
    return false;
  }

  list.unshift({ ...item, addedAt: Date.now() });
  write(LIST_KEY, list.slice(0, 100));
  notify('nova:listchange');
  return true;
}

export function removeSaved(id, type) {
  const list = getList().filter((item) => !(item.id === id && item.type === type));
  write(LIST_KEY, list);
  notify('nova:listchange');
}

export function clearList() {
  write(LIST_KEY, []);
  notify('nova:listchange');
}

export function getViews() {
  const views = read(VIEWS_KEY, []);
  return Array.isArray(views) ? views : [];
}

export function recordView(raw, progressDelta = 0) {
  const item = normalizeItem(raw, raw?.type);
  if (!item?.id) return;

  const views = getViews();
  const index = views.findIndex((entry) => entry.id === item.id && entry.type === item.type);
  const previous = index >= 0 ? views[index] : null;

  const progress = progressDelta > 0
    ? Math.min(95, Math.max(previous?.progress || 0, 0) + progressDelta)
    : Math.max(previous?.progress || 0, 0);

  const next = {
    ...item,
    progress,
    viewedAt: Date.now()
  };

  if (index >= 0) views.splice(index, 1);
  views.unshift(next);
  write(VIEWS_KEY, views.slice(0, 30));
  notify('nova:viewschange');
}

/** Store an absolute playback percentage (0-99) for a title being watched. */
export function saveProgress(raw, percent) {
  const item = normalizeItem(raw, raw?.type);
  if (!item?.id) return;

  const progress = Math.min(99, Math.max(0, Number(percent) || 0));
  const views = getViews();
  const index = views.findIndex((entry) => entry.id === item.id && entry.type === item.type);
  const previous = index >= 0 ? views[index] : null;

  const next = { ...item, progress, viewedAt: Date.now() };
  if (index >= 0) views.splice(index, 1);
  views.unshift(next);
  write(VIEWS_KEY, views.slice(0, 30));
  notify('nova:viewschange');
}

export function getContinueWatching() {
  return getViews()
    .filter((item) => item.progress > 0)
    .slice(0, 12);
}

export function getRecentlyViewed(limit = 12) {
  return getViews().slice(0, limit);
}

export function getWatchedEpisodes(showId) {
  const map = read(EPISODES_KEY, {});
  const list = map && typeof map === 'object' ? map[showId] : null;
  return Array.isArray(list) ? list : [];
}

export function isEpisodeWatched(showId, key) {
  return getWatchedEpisodes(showId).includes(key);
}

export function toggleWatchedEpisode(showId, key) {
  const map = read(EPISODES_KEY, {});
  const current = new Set(Array.isArray(map[showId]) ? map[showId] : []);
  const added = !current.has(key);

  if (added) current.add(key);
  else current.delete(key);

  map[showId] = Array.from(current);
  write(EPISODES_KEY, map);
  notify('nova:episodeschange');
  return added;
}
