/**
 * Small DOM + formatting helpers shared by every page.
 */

export const qs = (selector, root = document) => root.querySelector(selector);
export const qsa = (selector, root = document) => Array.from(root.querySelectorAll(selector));

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export function clear(node) {
  while (node && node.firstChild) node.removeChild(node.firstChild);
}

export function stripHtml(html) {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(String(html), 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

export function yearOf(item) {
  if (!item) return '';
  if (item.year) return String(item.year).slice(0, 4);
  if (item.releaseInfo) return String(item.releaseInfo).match(/^\d{4}/)?.[0] || '';
  if (item.released) return String(item.released).slice(0, 4);
  return '';
}

export function formatRuntime(value) {
  if (!value) return '';
  if (typeof value === 'number') {
    const minutes = Math.max(0, Math.round(value));
    const hours = Math.floor(minutes / 60);
    const remainder = minutes % 60;
    if (hours && remainder) return `${hours}h ${remainder}m`;
    if (hours) return `${hours}h`;
    return `${minutes}m`;
  }
  const text = String(value).trim();
  const hours = text.match(/(\d+)\s*h/i);
  const minutes = text.match(/(\d+)\s*min/i);
  if (hours && minutes) return `${hours[1]}h ${minutes[1]}m`;
  if (hours) return `${hours[1]}h`;
  if (minutes) {
    const total = Number(minutes[1]);
    const wholeHours = Math.floor(total / 60);
    const remainder = total % 60;
    if (wholeHours && remainder) return `${wholeHours}h ${remainder}m`;
    if (wholeHours) return `${wholeHours}h`;
    return `${total}m`;
  }
  return text;
}

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function matchScore(id = '') {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) % 997;
  }
  return 88 + (hash % 11);
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export function safeText(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

const IMAGE_HOSTS = new Set(['images.metahub.space', 'static.tvmaze.com', 'archive.org', 'image.tmdb.org', 'commons.wikimedia.org']);

export function safeImageUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(String(url));
    if (parsed.protocol !== 'https:') return '';
    if (!IMAGE_HOSTS.has(parsed.hostname)) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Cinemeta returns poster/background/logo URLs with a size segment.
 * Replace it so rows use small art and detail pages use large art.
 */
export function metaImage(url, size = 'medium') {
  if (!url) return '';
  const replaced = String(url).replace(/\/(poster|background|logo)\/(small|medium|large)\//, `/$1/${size}/`);
  return safeImageUrl(replaced);
}

export function posterUrl(item, size = 'medium') {
  return metaImage(item?.poster, size) || metaImage(item?.background, size);
}

export function backdropUrl(item, size = 'small') {
  return metaImage(item?.background, size) || metaImage(item?.poster, size);
}

export function logoUrl(item, size = 'large') {
  return metaImage(item?.logo, size);
}

export function attachImage(container, { src, alt = '', title = '' }) {
  const url = safeImageUrl(src);
  if (!url) {
    container.appendChild(imageFallback(title || alt));
    return null;
  }

  const img = document.createElement('img');
  img.src = url;
  img.alt = alt;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.addEventListener(
    'error',
    () => {
      img.remove();
      if (!container.querySelector('.media-fallback')) {
        container.appendChild(imageFallback(title || alt));
      }
    },
    { once: true }
  );
  container.appendChild(img);
  return img;
}

export function imageFallback(title = '') {
  const node = el('div', 'media-fallback');
  node.appendChild(el('span', 'media-fallback-mark', initials(title) || 'N'));
  node.appendChild(el('span', 'media-fallback-name', title || 'NOVA'));
  return node;
}

export function validTrailerId(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{11}$/.test(value) ? value : '';
}

export function trailerSource(item) {
  if (!item) return '';
  const direct = validTrailerId(item.trailer);
  if (direct) return direct;
  const list = Array.isArray(item.trailers) ? item.trailers : [];
  for (const trailer of list) {
    const id = validTrailerId(trailer?.source);
    if (id) return id;
  }
  return '';
}

export function isClassic(item) {
  return item?.source === 'classics';
}

export function isIndiaMovie(item) {
  return item?.source === 'india';
}

export function isWorldItem(item) {
  return item?.source === 'world';
}

export function titleHref(item) {
  if (isClassic(item)) return `/watch?id=${encodeURIComponent(item.id)}`;
  if (isWorldItem(item)) {
    const params = new URLSearchParams({ id: String(item.id) });
    if (item.countryCode) params.set('country', item.countryCode);
    if (item.mediaType) params.set('media', item.mediaType);
    if (item.languageId) params.set('language', item.languageId);
    return `/world-title?${params.toString()}`;
  }
  if (isIndiaMovie(item)) {
    const params = new URLSearchParams({ id: String(item.id) });
    if (item.originalLanguage) params.set('language', item.originalLanguage);
    return `/india-title?${params.toString()}`;
  }
  const type = item?.type === 'series' ? 'series' : 'movie';
  const id = item?.id || item?.imdb_id;
  return `/title?id=${encodeURIComponent(id)}&type=${type}`;
}

export function typeLabel(type) {
  return type === 'series' ? 'Series' : 'Film';
}

export function debounce(fn, wait = 280) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}
