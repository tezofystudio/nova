/**
 * Thin client for the NOVA proxy. The server talks to Cinemeta, TVmaze and
 * TMDb, caches upstream responses, and keeps credentials out of the browser.
 */

const memory = new Map();
const DEFAULT_TTL = 5 * 60 * 1000;

class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function getJson(url, ttl = DEFAULT_TTL) {
  const hit = memory.get(url);
  if (hit && hit.expires > Date.now()) return hit.data;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' }
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      throw new ApiError(payload?.error || `Request failed (${response.status})`, response.status);
    }

    memory.set(url, { data: payload, expires: Date.now() + ttl });
    return payload;
  } catch (error) {
    if (error.name === 'AbortError') throw new ApiError('The request timed out', 0);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function getCatalog({ type = 'movie', catalog = 'top', genre = '', skip = 0, search = '' } = {}) {
  const params = new URLSearchParams({ type, catalog, skip: String(skip) });
  if (genre) params.set('genre', genre);
  if (search) params.set('search', search);

  const data = await getJson(`/api/catalog?${params.toString()}`);
  return Array.isArray(data?.metas) ? data.metas : [];
}

export async function getMeta(type, id) {
  const params = new URLSearchParams({ type, id });
  const data = await getJson(`/api/meta?${params.toString()}`, 30 * 60 * 1000);
  if (!data?.meta) throw new ApiError('Title not found', 404);
  return data.meta;
}

export async function getSeriesInfo(imdbId) {
  const params = new URLSearchParams({ imdb: imdbId });
  return getJson(`/api/series?${params.toString()}`, 6 * 60 * 60 * 1000);
}

/** Public-domain catalog. Pass an id to fetch a single title. */
export async function getClassics(id = '') {
  const query = id ? `?id=${encodeURIComponent(id)}` : '';
  const data = await getJson(`/api/classics${query}`, 60 * 60 * 1000);
  if (id) {
    if (!data?.item) throw new ApiError('Title not found', 404);
    return data.item;
  }
  return data;
}

export async function getIndiaStatus() {
  return getJson('/api/india/status', 30 * 1000);
}

export async function getIndiaCatalog({ language = '', genre = '', year = '', sort = 'popularity.desc', page = 1, q = '' } = {}) {
  const params = new URLSearchParams({ sort, page: String(page) });
  if (language) params.set('language', language);
  if (genre) params.set('genre', String(genre));
  if (year) params.set('year', String(year));
  if (q) params.set('q', q);
  return getJson(`/api/india/catalog?${params.toString()}`, 10 * 60 * 1000);
}

export async function getIndiaMovie(id, language = '') {
  const params = new URLSearchParams({ id: String(id) });
  if (language) params.set('language', language);
  const data = await getJson(`/api/india/movie?${params.toString()}`, 60 * 60 * 1000);
  if (!data?.item) throw new ApiError('Movie not found', 404);
  return data.item;
}

export async function getWorldConfig() {
  return getJson('/api/world/config', 24 * 60 * 60 * 1000);
}

export async function getWorldFilters({ country = '', media = 'all' } = {}) {
  const params = new URLSearchParams({ media });
  if (country) params.set('country', country);
  return getJson(`/api/world/filters?${params.toString()}`, 6 * 60 * 60 * 1000);
}

export async function getWorldCatalog({ country = '', media = 'all', language = '', genre = '', year = '', q = '', sort = 'popularity.desc', page = 1 } = {}) {
  const params = new URLSearchParams({ media, sort, page: String(page) });
  if (country) params.set('country', country);
  if (language) params.set('language', language);
  if (genre) params.set('genre', String(genre));
  if (year) params.set('year', String(year));
  if (q) params.set('q', q);
  return getJson(`/api/world/catalog?${params.toString()}`, 10 * 60 * 1000);
}

export async function getWorldTitle({ id, country = '', market = '', media = 'all', language = '' } = {}) {
  const params = new URLSearchParams({ id: String(id), media });
  if (country) params.set('country', country);
  if (market) params.set('market', market);
  if (language) params.set('language', language);
  const data = await getJson(`/api/world/title?${params.toString()}`, 60 * 60 * 1000);
  if (!data?.item) throw new ApiError('Title not found', 404);
  return data.item;
}

export { ApiError };
