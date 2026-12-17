'use strict';

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

function loadEnvFile() {
  try {
    const lines = fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/);
    lines.forEach((line) => {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || process.env[match[1]] !== undefined) return;
      const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
      process.env[match[1]] = value;
    });
  } catch {
    /* A local .env file is optional. */
  }
}

loadEnvFile();

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');

const CINEMETA = 'https://v3-cinemeta.strem.io';
const TVMAZE = 'https://api.tvmaze.com';
const ARCHIVE = 'https://archive.org';
const TMDB = 'https://api.themoviedb.org/3';
const TMDB_IMAGE = 'https://image.tmdb.org/t/p';
const WIKIDATA_SPARQL = 'https://query.wikidata.org/sparql';
const TMDB_API_KEY = (process.env.TMDB_API_KEY || '').trim();
const TMDB_ACCESS_TOKEN = (process.env.TMDB_ACCESS_TOKEN || '').trim();
const TMDB_CONFIGURED = Boolean(TMDB_API_KEY || TMDB_ACCESS_TOKEN);

const TMDB_GENRES = {
  12: 'Adventure', 14: 'Fantasy', 16: 'Animation', 18: 'Drama', 27: 'Horror',
  28: 'Action', 35: 'Comedy', 36: 'History', 37: 'Western', 53: 'Thriller',
  80: 'Crime', 99: 'Documentary', 878: 'Sci-Fi', 9648: 'Mystery', 10402: 'Music',
  10749: 'Romance', 10751: 'Family', 10752: 'War', 10770: 'TV Movie'
};
const INDIA_LANGUAGES = new Set([
  'as', 'bn', 'bho', 'brx', 'doi', 'en', 'gu', 'hi', 'kn', 'kok', 'ks', 'mai',
  'ml', 'mni', 'mr', 'ne', 'or', 'pa', 'sa', 'sat', 'sd', 'ta', 'te', 'ur'
]);
const INDIA_SORTS = new Set([
  'popularity.desc', 'primary_release_date.desc', 'vote_average.desc', 'vote_count.desc'
]);
const INDIA_LANGUAGE_LABELS = {
  as: 'Assamese', bn: 'Bengali', bho: 'Bhojpuri', brx: 'Bodo', doi: 'Dogri', en: 'English',
  gu: 'Gujarati', hi: 'Hindi', kn: 'Kannada', kok: 'Konkani', ks: 'Kashmiri', mai: 'Maithili',
  ml: 'Malayalam', mni: 'Manipuri', mr: 'Marathi', ne: 'Nepali', or: 'Odia', pa: 'Punjabi',
  sa: 'Sanskrit', sat: 'Santali', sd: 'Sindhi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu'
};
const WORLD_GENRE_OPTIONS = {
  ...TMDB_GENRES,
  20001: 'Action & Adventure', 20002: 'Kids', 20003: 'Reality', 20004: 'News',
  20005: 'Talk Show', 20006: 'Soap', 20007: 'War & Politics', 20008: 'Sci-Fi & Fantasy',
  20009: 'Anime', 20010: 'Sport', 20011: 'Game Show'
};
const WIKIDATA_GENRES = {
  12: 'adventure', 14: 'fantasy', 16: 'animated', 18: 'drama', 27: 'horror',
  28: 'action', 35: 'comedy', 36: 'historical', 37: 'western', 53: 'thriller',
  80: 'crime', 99: 'documentary', 878: 'science fiction', 9648: 'mystery',
  10402: 'musical', 10749: 'romantic', 10751: 'family', 10752: 'war', 10770: 'television',
  20001: 'action', 20002: 'children', 20003: 'reality', 20004: 'news', 20005: 'talk show',
  20006: 'soap opera', 20007: 'war', 20008: 'science fiction', 20009: 'anime',
  20010: 'sport', 20011: 'game show'
};
const WORLD_MEDIA_TYPES = {
  all: { label: 'All media', classes: [['Q11424', 'movie'], ['Q24869', 'feature'], ['Q24862', 'short'], ['Q5398426', 'series'], ['Q15416', 'program'], ['Q1259759', 'miniseries'], ['Q1261214', 'special'], ['Q93204', 'documentary'], ['Q202866', 'animation']] },
  movie: { label: 'Movies', classes: [['Q11424', 'movie']] },
  feature: { label: 'Feature films', classes: [['Q24869', 'feature']] },
  short: { label: 'Short films', classes: [['Q24862', 'short']] },
  series: { label: 'TV series', classes: [['Q5398426', 'series']] },
  program: { label: 'TV programs', classes: [['Q15416', 'program']] },
  miniseries: { label: 'Miniseries', classes: [['Q1259759', 'miniseries']] },
  special: { label: 'TV specials', classes: [['Q1261214', 'special']] },
  documentary: { label: 'Documentary films', classes: [['Q93204', 'documentary']] },
  animation: { label: 'Animated films', classes: [['Q202866', 'animation']] }
};
const WORLD_LANGUAGE_ALIASES = { Q9610: 'Bengali (Bangla)' };

function worldLanguageLabel(id, label) {
  return WORLD_LANGUAGE_ALIASES[id] || label;
}

const ROUTES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/movies': 'movies.html',
  '/movies.html': 'movies.html',
  '/series': 'series.html',
  '/series.html': 'series.html',
  '/classics': 'classics.html',
  '/classics.html': 'classics.html',
  '/india': 'india.html',
  '/india.html': 'india.html',
  '/india-title': 'india-title.html',
  '/india-title.html': 'india-title.html',
  '/world': 'world.html',
  '/world.html': 'world.html',
  '/world-title': 'world-title.html',
  '/world-title.html': 'world-title.html',
  '/title': 'title.html',
  '/title.html': 'title.html',
  '/watch': 'watch.html',
  '/watch.html': 'watch.html',
  '/my-list': 'my-list.html',
  '/my-list.html': 'my-list.html'
};

/**
 * Curated public-domain catalog. Every entry was verified against the
 * Internet Archive; the browser streams the film straight from there.
 */
const CLASSICS = (() => {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'classics.json'), 'utf8'));
    return Array.isArray(raw) ? raw : [];
  } catch (err) {
    console.error('classics.json could not be loaded:', err.message);
    return [];
  }
})();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
};

const cache = new Map();
const MAX_CACHE_ENTRIES = 600;

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expires < Date.now()) {
    cache.delete(key);
    return null;
  }
  return hit.data;
}

function cacheSet(key, data, ttl) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
  cache.set(key, { data, expires: Date.now() + ttl });
}

function fetchJson(url, redirects = 0, extraHeaders = {}, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'NOVA/1.0 (+https://github.com/)',
          Accept: 'application/json',
          ...extraHeaders
        }
      },
      (res) => {
        const status = res.statusCode || 0;

        if ([301, 302, 307, 308].includes(status) && res.headers.location && redirects < 4) {
          res.resume();
          const next = new URL(res.headers.location, url);
          const current = new URL(url);
          const headers = next.origin === current.origin ? extraHeaders : {};
          resolve(fetchJson(next.href, redirects + 1, headers, timeoutMs));
          return;
        }

        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
          if (body.length > 8 * 1024 * 1024) {
            req.destroy(new Error('Upstream response too large'));
          }
        });
        res.on('end', () => {
          if (status < 200 || status >= 300) {
            reject(Object.assign(new Error(`Upstream responded ${status}`), { status }));
            return;
          }
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(new Error('Upstream returned invalid JSON'));
          }
        });
      }
    );

    req.setTimeout(timeoutMs, () => req.destroy(new Error('Upstream timeout')));
    req.on('error', reject);
  });
}

async function cachedJson(key, ttl, loader) {
  const hit = cacheGet(key);
  if (hit !== null) return hit;
  const data = await loader();
  cacheSet(key, data, ttl);
  return data;
}

function sendJson(res, status, payload, maxAge = 300) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': `public, max-age=${maxAge}`,
    'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(body);
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message }, 0);
}

function normalizeType(value) {
  return value === 'series' ? 'series' : value === 'movie' ? 'movie' : null;
}

function isImdbId(value) {
  return typeof value === 'string' && /^tt\d{7,10}$/.test(value);
}

async function handleCatalog(url, res) {
  const type = normalizeType(url.searchParams.get('type'));
  const catalog = url.searchParams.get('catalog') || 'top';
  const allowedCatalogs = new Set(['top', 'year', 'imdbRating']);

  if (!type) return sendError(res, 400, 'type must be "movie" or "series"');
  if (!allowedCatalogs.has(catalog)) return sendError(res, 400, 'unsupported catalog');

  const genre = (url.searchParams.get('genre') || '').trim().slice(0, 40);
  const search = (url.searchParams.get('search') || '').trim().slice(0, 80);
  const skipRaw = Number(url.searchParams.get('skip') || 0);
  const skip = Number.isFinite(skipRaw) ? Math.min(Math.max(Math.floor(skipRaw), 0), 5000) : 0;

  if (genre && !/^[A-Za-z0-9 &-]+$/.test(genre)) {
    return sendError(res, 400, 'invalid genre');
  }

  const extras = [];
  if (catalog === 'top' && search) extras.push(`search=${encodeURIComponent(search)}`);
  if (genre) extras.push(`genre=${encodeURIComponent(genre)}`);
  extras.push(`skip=${skip}`);

  const upstream = `${CINEMETA}/catalog/${type}/${catalog}/${extras.join('&')}.json`;
  const key = `catalog:${type}:${catalog}:${genre}:${search}:${skip}`;

  try {
    const data = await cachedJson(key, 10 * 60 * 1000, () => fetchJson(upstream));
    const metas = Array.isArray(data.metas) ? data.metas : [];
    sendJson(res, 200, { metas, count: metas.length, skip }, 300);
  } catch (err) {
    sendError(res, 502, `Catalog unavailable: ${err.message}`);
  }
}

async function handleMeta(url, res) {
  const type = normalizeType(url.searchParams.get('type'));
  const id = url.searchParams.get('id');

  if (!type) return sendError(res, 400, 'type must be "movie" or "series"');
  if (!isImdbId(id)) return sendError(res, 400, 'invalid IMDb id');

  const upstream = `${CINEMETA}/meta/${type}/${id}.json`;

  try {
    const data = await cachedJson(`meta:${type}:${id}`, 60 * 60 * 1000, () => fetchJson(upstream));
    if (!data || !data.meta) return sendError(res, 404, 'Title not found');
    sendJson(res, 200, data, 1800);
  } catch (err) {
    sendError(res, err.status === 404 ? 404 : 502, `Metadata unavailable: ${err.message}`);
  }
}

async function handleSeries(url, res) {
  const imdb = url.searchParams.get('imdb');
  if (!isImdbId(imdb)) return sendError(res, 400, 'invalid IMDb id');

  try {
    const payload = await cachedJson(`series:${imdb}`, 6 * 60 * 60 * 1000, async () => {
      const show = await fetchJson(`${TVMAZE}/lookup/shows?imdb=${encodeURIComponent(imdb)}`);
      if (!show || !show.id) throw Object.assign(new Error('Show not found'), { status: 404 });

      const episodes = await fetchJson(`${TVMAZE}/shows/${show.id}/episodes`);

      return {
        show: {
          id: show.id,
          name: show.name,
          status: show.status,
          premiered: show.premiered,
          genres: show.genres || [],
          summary: show.summary || '',
          image: show.image ? show.image.medium : null,
          network: show.network ? show.network.name : null
        },
        episodes: (Array.isArray(episodes) ? episodes : []).map((ep) => ({
          id: ep.id,
          name: ep.name,
          season: ep.season,
          number: ep.number,
          airdate: ep.airdate,
          runtime: ep.runtime,
          summary: ep.summary || '',
          image: ep.image ? ep.image.medium : null,
          rating: ep.rating ? ep.rating.average : null
        }))
      };
    });

    sendJson(res, 200, payload, 1800);
  } catch (err) {
    sendError(res, err.status === 404 ? 404 : 502, `TVmaze unavailable: ${err.message}`);
  }
}

function classicItem(raw) {
  return {
    id: raw.id,
    source: 'classics',
    type: 'movie',
    name: raw.title,
    year: raw.year || '',
    runtime: raw.runtime || '',
    director: raw.director || '',
    people: Array.isArray(raw.people) ? raw.people : [],
    description: raw.description || '',
    genres: Array.isArray(raw.genres) ? raw.genres : [],
    kind: raw.kind || '',
    poster: `${ARCHIVE}/services/img/${encodeURIComponent(raw.id)}`,
    stream: `${ARCHIVE}/download/${encodeURIComponent(raw.id)}/${encodeURIComponent(raw.file)}`,
    page: `${ARCHIVE}/details/${encodeURIComponent(raw.id)}`,
    downloads: Number(raw.downloads) || 0,
    size: Number(raw.size) || 0,
    license: raw.license || ''
  };
}

async function handleClassics(url, res) {
  const id = url.searchParams.get('id');

  if (id) {
    const hit = CLASSICS.find((entry) => entry.id === id);
    if (!hit) return sendError(res, 404, 'Title not found');
    return sendJson(res, 200, { item: classicItem(hit) }, 3600);
  }

  const items = CLASSICS.map(classicItem);
  const kinds = Array.from(new Set(items.map((item) => item.kind).filter(Boolean))).sort();
  const genres = Array.from(new Set(items.flatMap((item) => item.genres))).sort();

  sendJson(res, 200, { items, kinds, genres, count: items.length }, 3600);
}

function tmdbRequest(endpoint, params = {}) {
  const url = new URL(`${TMDB}${endpoint}`);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value));
  });

  const headers = {};
  if (TMDB_ACCESS_TOKEN) headers.Authorization = `Bearer ${TMDB_ACCESS_TOKEN}`;
  else if (TMDB_API_KEY) url.searchParams.set('api_key', TMDB_API_KEY);

  return fetchJson(url.href, 0, headers);
}

function tmdbImage(imagePath, size = 'w500') {
  if (typeof imagePath !== 'string' || !/^\/[A-Za-z0-9/_-]+\.(?:jpg|jpeg|png|webp)$/i.test(imagePath)) return '';
  return `${TMDB_IMAGE}/${size}${imagePath}`;
}

function indiaMovie(raw) {
  const genreIds = Array.isArray(raw.genre_ids)
    ? raw.genre_ids.map(Number)
    : Array.isArray(raw.genres) ? raw.genres.map((genre) => Number(genre.id)) : [];
  const genres = Array.isArray(raw.genres)
    ? raw.genres.map((genre) => genre.name).filter(Boolean)
    : genreIds.map((id) => TMDB_GENRES[id]).filter(Boolean);
  const releaseDate = typeof raw.release_date === 'string' ? raw.release_date : '';
  const rating = Number(raw.vote_average);

  return {
    id: String(raw.id),
    source: 'india',
    catalogSource: 'tmdb',
    type: 'movie',
    name: raw.title || raw.original_title || 'Untitled',
    originalTitle: raw.original_title || '',
    year: releaseDate.slice(0, 4),
    releaseDate,
    originalLanguage: raw.original_language || '',
    rating: Number.isFinite(rating) && rating > 0 ? rating : null,
    voteCount: Number(raw.vote_count) || 0,
    popularity: Number(raw.popularity) || 0,
    runtime: Number(raw.runtime) || 0,
    poster: tmdbImage(raw.poster_path, 'w500'),
    background: tmdbImage(raw.backdrop_path, 'w1280'),
    description: raw.overview || '',
    genres,
    genreIds,
    countries: Array.isArray(raw.production_countries)
      ? raw.production_countries.map((country) => country.name).filter(Boolean)
      : ['India']
  };
}

function isIndianProduction(movie) {
  return Array.isArray(movie?.production_countries)
    && movie.production_countries.some((country) => country.iso_3166_1 === 'IN');
}

async function mapConcurrent(items, limit, mapper) {
  const output = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      output[index] = await mapper(items[index]);
    }
  });
  await Promise.all(workers);
  return output;
}

function configuredError(res) {
  if (TMDB_CONFIGURED) return false;
  sendError(res, 503, 'TMDb API credentials are not configured. Add TMDB_API_KEY to the server .env file.');
  return true;
}

function tmdbError(res, err, label) {
  if (err.status === 404) return sendError(res, 404, 'Movie not found');
  if (err.status === 401) {
    return sendError(res, 502, 'TMDb rejected the API credential. Check the server TMDB_API_KEY or TMDB_ACCESS_TOKEN.');
  }
  if (err.status === 429) return sendError(res, 502, 'TMDb is rate-limiting requests. Please try again shortly.');
  return sendError(res, 502, `${label} is temporarily unavailable.`);
}

function indiaMatches(item, { language, genre, year }) {
  if (language && item.originalLanguage !== language) return false;
  if (genre && !item.genreIds.includes(Number(genre))) return false;
  if (year && item.year !== year) return false;
  return true;
}

function sparqlLiteral(value) {
  return JSON.stringify(String(value));
}

function wikidataRequest(query) {
  const url = new URL(WIKIDATA_SPARQL);
  url.searchParams.set('query', query);
  url.searchParams.set('format', 'json');
  return fetchJson(url.href, 0, {
    Accept: 'application/sparql-results+json',
    'User-Agent': 'NOVA/1.0 (Indian cinema discovery)'
  }, 25000);
}

function wikidataCatalogQuery({ language, genre, year, q, sort, page }) {
  const clauses = [
    '?film wdt:P31 wd:Q11424; wdt:P495 wd:Q668; rdfs:label ?filmLabel.',
    'FILTER(LANG(?filmLabel) = "en")',
    'OPTIONAL { ?film wdt:P345 ?imdbId. }',
    'OPTIONAL { ?film wdt:P577 ?releaseDate. }',
    'OPTIONAL { ?film wikibase:sitelinks ?siteLinks. }'
  ];

  if (q) clauses.push(`FILTER(CONTAINS(LCASE(STR(?filmLabel)), ${sparqlLiteral(q.toLowerCase())}))`);
  if (year) {
    clauses.push(`?film wdt:P577 ?filterDate. FILTER(YEAR(?filterDate) = ${Number(year)})`);
  }
  if (language) {
    const label = INDIA_LANGUAGE_LABELS[language];
    clauses.push(`?film wdt:P364 ?originalLanguage. ?originalLanguage rdfs:label ?languageLabel. FILTER(LANG(?languageLabel) = "en" && CONTAINS(LCASE(STR(?languageLabel)), ${sparqlLiteral(label.toLowerCase())}))`);
  }
  if (genre) {
    const term = WIKIDATA_GENRES[Number(genre)];
    if (term) {
      clauses.push(`?film wdt:P136 ?filmGenre. ?filmGenre rdfs:label ?genreLabel. FILTER(LANG(?genreLabel) = "en" && CONTAINS(LCASE(STR(?genreLabel)), ${sparqlLiteral(term)}))`);
    }
  }

  const order = sort === 'primary_release_date.desc'
    ? 'DESC(?date) DESC(?links) ?filmLabel'
    : 'DESC(?links) ?filmLabel';
  const offset = (page - 1) * 20;

  return `
    SELECT ?film ?filmLabel ?imdbId (MIN(?releaseDate) AS ?date) (MAX(?siteLinks) AS ?links)
    WHERE { ${clauses.join(' ')} }
    GROUP BY ?film ?filmLabel ?imdbId
    ORDER BY ${order}
    LIMIT 20 OFFSET ${offset}
  `;
}

function qidFromUri(value) {
  return String(value || '').match(/\/entity\/(Q\d+)$/)?.[1] || '';
}

async function getCinemetaMeta(type, imdbId) {
  if (!isImdbId(imdbId)) return null;
  const normalizedType = type === 'series' ? 'series' : 'movie';
  try {
    const data = await cachedJson(`meta:${normalizedType}:${imdbId}`, 60 * 60 * 1000, () =>
      fetchJson(`${CINEMETA}/meta/${normalizedType}/${imdbId}.json`)
    );
    return data?.meta || null;
  } catch {
    return null;
  }
}

async function getCinemetaMovie(imdbId) {
  return getCinemetaMeta('movie', imdbId);
}

function wikidataImage(value) {
  try {
    const parsed = new URL(value);
    if (parsed.hostname !== 'commons.wikimedia.org' || !parsed.pathname.startsWith('/wiki/Special:FilePath/')) return '';
    parsed.protocol = 'https:';
    return parsed.href;
  } catch {
    return '';
  }
}

async function wikidataCatalogItem(row, languageHint = '') {
  const id = qidFromUri(row.film?.value);
  if (!id) return null;
  const imdbId = (row.imdbId?.value || '').match(/^tt\d{7,10}$/)?.[0] || '';
  const meta = await getCinemetaMovie(imdbId);
  const year = String(row.date?.value?.slice(0, 4) || meta?.year || '');
  const rating = Number(meta?.imdbRating);
  const rawTrailer = meta?.trailer || (Array.isArray(meta?.trailers) ? meta.trailers.find((trailer) => trailer?.source)?.source : '');
  const genres = Array.isArray(meta?.genres) ? meta.genres : [];
  const genreIds = genres.map((name) => {
    const entry = Object.entries(TMDB_GENRES).find(([, label]) => label.toLowerCase() === String(name).toLowerCase());
    return entry ? Number(entry[0]) : null;
  }).filter((value) => value !== null);

  return {
    id,
    source: 'india',
    catalogSource: 'wikidata',
    type: 'movie',
    imdbId,
    name: meta?.name || row.filmLabel?.value || 'Untitled',
    originalTitle: row.filmLabel?.value || '',
    year,
    releaseDate: row.date?.value || meta?.released || '',
    originalLanguage: languageHint,
    rating: Number.isFinite(rating) && rating > 0 ? rating : null,
    voteCount: 0,
    popularity: Number(meta?.popularity) || Number(row.links?.value) || 0,
    runtime: meta?.runtime || '',
    poster: meta?.poster || wikidataImage(row.image?.value),
    background: meta?.background || '',
    description: meta?.description || row.description?.value || '',
    genres,
    genreIds,
    countries: ['India'],
    trailer: typeof rawTrailer === 'string' ? rawTrailer : ''
  };
}

async function handleWikidataCatalog(url, res, filters) {
  const pageRaw = Number(url.searchParams.get('page') || 1);
  const page = Number.isFinite(pageRaw) ? Math.min(Math.max(Math.floor(pageRaw), 1), 500) : 1;
  const query = wikidataCatalogQuery({ ...filters, page });

  try {
    const data = await cachedJson(
      `wikidata:india:${filters.language}:${filters.genre}:${filters.year}:${filters.q}:${filters.sort}:${page}`,
      6 * 60 * 60 * 1000,
      () => wikidataRequest(query)
    );
    const rows = Array.isArray(data?.results?.bindings) ? data.results.bindings : [];
    const items = await mapConcurrent(rows, 10, (row) => wikidataCatalogItem(row, filters.language));
    const valid = items.filter(Boolean);

    if (filters.sort === 'vote_average.desc') {
      valid.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    } else if (filters.sort === 'vote_count.desc') {
      valid.sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));
    } else if (filters.sort === 'primary_release_date.desc') {
      valid.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    } else {
      valid.sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));
    }

    sendJson(res, 200, {
      items: valid,
      page,
      totalPages: page + (rows.length === 20 ? 1 : 0),
      totalResults: null,
      hasMore: rows.length === 20,
      search: Boolean(filters.q),
      source: 'wikidata'
    }, 1800);
  } catch (err) {
    if (err.status === 429) return sendError(res, 502, 'Wikidata is rate-limiting requests. Please try again shortly.');
    sendError(res, 502, 'The public Indian cinema catalog is temporarily unavailable. Please try again.');
  }
}

async function handleWikidataMovie(id, res, languageHint = '') {
  const query = `
    SELECT ?filmLabel ?imdbId ?date ?image ?description ?languageLabel ?genreLabel WHERE {
      BIND(wd:${id} AS ?film)
      ?film rdfs:label ?filmLabel. FILTER(LANG(?filmLabel) = "en")
      OPTIONAL { ?film wdt:P345 ?imdbId. }
      OPTIONAL { ?film wdt:P577 ?date. }
      OPTIONAL { ?film wdt:P18 ?image. }
      OPTIONAL { ?film schema:description ?description. FILTER(LANG(?description) = "en") }
      OPTIONAL { ?film wdt:P364 ?language. ?language rdfs:label ?languageLabel. FILTER(LANG(?languageLabel) = "en") }
      OPTIONAL { ?film wdt:P136 ?genre. ?genre rdfs:label ?genreLabel. FILTER(LANG(?genreLabel) = "en") }
    }
  `;

  try {
    const data = await cachedJson(`wikidata:india:detail:${id}`, 12 * 60 * 60 * 1000, () => wikidataRequest(query));
    const rows = data?.results?.bindings || [];
    if (!rows.length) return sendError(res, 404, 'Indian movie not found');

    const values = (key) => Array.from(new Set(rows.map((row) => row[key]?.value).filter(Boolean)));
    const first = rows[0];
    const imdbId = values('imdbId').find((value) => /^tt\d{7,10}$/.test(value)) || '';
    const languageCodes = values('languageLabel').map((languageLabel) =>
      Object.entries(INDIA_LANGUAGE_LABELS).find(([, label]) => label.toLowerCase() === languageLabel.toLowerCase())?.[0]
    ).filter(Boolean);
    const languageCode = INDIA_LANGUAGES.has(languageHint)
      ? languageHint
      : languageCodes.find((code) => code !== 'en') || languageCodes[0] || '';
    const meta = await getCinemetaMovie(imdbId);
    const base = await wikidataCatalogItem({
      film: { value: `http://www.wikidata.org/entity/${id}` },
      filmLabel: first.filmLabel,
      imdbId: imdbId ? { value: imdbId } : null,
      date: values('date').map((value) => ({ value })).sort((a, b) => b.value.localeCompare(a.value))[0],
      image: values('image').map((value) => ({ value }))[0],
      description: first.description
    }, languageCode);
    if (!base) return sendError(res, 404, 'Indian movie not found');

    const genres = values('genreLabel');
    const cast = Array.isArray(meta?.cast) ? meta.cast.slice(0, 12) : [];
    const directors = Array.isArray(meta?.director) ? meta.director : meta?.director ? [meta.director] : [];
    base.genres = Array.isArray(meta?.genres) && meta.genres.length ? meta.genres : genres;
    base.directors = directors;
    base.cast = cast;
    base.tagline = '';
    base.watch = { region: 'IN', link: '', groups: [] };
    sendJson(res, 200, { item: base }, 3600);
  } catch (err) {
    if (err.status === 429) return sendError(res, 502, 'Wikidata is rate-limiting requests. Please try again shortly.');
    sendError(res, 502, 'Indian film details are temporarily unavailable. Please try again.');
  }
}

async function handleIndiaStatus(res) {
  sendJson(res, 200, {
    configured: true,
    source: TMDB_CONFIGURED ? 'TMDb' : 'Wikidata',
    region: 'IN',
    providerData: TMDB_CONFIGURED,
    message: TMDB_CONFIGURED
      ? 'TMDb and JustWatch provider availability are enabled.'
      : 'Keyless Wikidata and Cinemeta metadata are enabled. Add a TMDb key for detailed India-region provider listings.'
  }, 0);
}

async function handleIndiaCatalog(url, res) {
  const query = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const language = (url.searchParams.get('language') || '').trim().toLowerCase();
  const genre = (url.searchParams.get('genre') || '').trim();
  const year = (url.searchParams.get('year') || '').trim();
  const sort = url.searchParams.get('sort') || 'popularity.desc';
  const pageRaw = Number(url.searchParams.get('page') || 1);
  const page = Number.isFinite(pageRaw) ? Math.min(Math.max(Math.floor(pageRaw), 1), 500) : 1;

  if (language && !INDIA_LANGUAGES.has(language)) return sendError(res, 400, 'Unsupported Indian language filter');
  if (genre && !Object.hasOwn(TMDB_GENRES, Number(genre))) return sendError(res, 400, 'Unsupported genre');
  if (year && !/^\d{4}$/.test(year)) return sendError(res, 400, 'Invalid release year');
  if (!INDIA_SORTS.has(sort)) return sendError(res, 400, 'Unsupported sort order');

  const filters = { language, genre, year };
  if (!TMDB_CONFIGURED) {
    return handleWikidataCatalog(url, res, { ...filters, q: query, sort });
  }

  try {
    if (query) {
      const searchParams = {
        query,
        include_adult: 'false',
        language: 'en-US',
        region: 'IN',
        page
      };
      if (year) searchParams.year = year;

      const data = await cachedJson(
        `tmdb:india:search:${query}:${year}:${page}`,
        10 * 60 * 1000,
        () => tmdbRequest('/search/movie', searchParams)
      );

      const verified = await mapConcurrent(data.results || [], 5, async (raw) => {
        let details;
        try {
          details = await cachedJson(
            `tmdb:india:verify:${raw.id}`,
            24 * 60 * 60 * 1000,
            () => tmdbRequest(`/movie/${raw.id}`, { language: 'en-US' })
          );
        } catch (err) {
          if (err.status === 404) return null;
          throw err;
        }
        if (!isIndianProduction(details)) return null;
        const item = indiaMovie({ ...raw, ...details });
        return indiaMatches(item, filters) ? item : null;
      });
      const items = verified.filter(Boolean);
      const sortValue = (item) => {
        if (sort === 'vote_average.desc') return Number(item.rating) || 0;
        if (sort === 'vote_count.desc') return Number(item.voteCount) || 0;
        if (sort === 'primary_release_date.desc') return Number(item.year) || 0;
        return Number(item.popularity) || 0;
      };
      items.sort((a, b) => sortValue(b) - sortValue(a));
      return sendJson(res, 200, {
        items,
        page,
        totalPages: Number(data.total_pages) || 1,
        totalResults: items.length,
        hasMore: page < (Number(data.total_pages) || 1),
        search: true
      }, 600);
    }

    const params = {
      include_adult: 'false',
      include_video: 'false',
      language: 'en-US',
      region: 'IN',
      with_origin_country: 'IN',
      sort_by: sort,
      page
    };
    if (language) params.with_original_language = language;
    if (genre) params.with_genres = genre;
    if (year) params.primary_release_year = year;
    if (sort === 'vote_average.desc') params['vote_count.gte'] = 20;

    const data = await cachedJson(
      `tmdb:india:discover:${language}:${genre}:${year}:${sort}:${page}`,
      10 * 60 * 1000,
      () => tmdbRequest('/discover/movie', params)
    );
    const items = (data.results || []).map(indiaMovie);
    sendJson(res, 200, {
      items,
      page,
      totalPages: Number(data.total_pages) || 1,
      totalResults: Number(data.total_results) || 0,
      hasMore: page < Math.min(Number(data.total_pages) || 1, 500),
      search: false
    }, 600);
  } catch (err) {
    tmdbError(res, err, 'Indian movie catalog');
  }
}

function cleanProviders(providers) {
  return (Array.isArray(providers) ? providers : []).slice(0, 24).map((provider) => ({
    id: Number(provider.provider_id) || 0,
    name: String(provider.provider_name || 'Streaming service').slice(0, 80),
    logo: tmdbImage(provider.logo_path, 'w92')
  }));
}

function safeTmdbWatchLink(value, movieId, mediaType = 'movie') {
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.themoviedb.org') return '';
    if (parsed.pathname !== `/${mediaType}/${movieId}/watch`) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

async function handleIndiaMovie(url, res) {
  const id = (url.searchParams.get('id') || '').trim();
  const languageHint = (url.searchParams.get('language') || '').trim().toLowerCase();
  if (/^Q\d{1,12}$/i.test(id)) return handleWikidataMovie(id.toUpperCase(), res, languageHint);
  if (!TMDB_CONFIGURED) return sendError(res, 400, 'Invalid Wikidata film ID');
  if (configuredError(res)) return;
  if (!/^\d{1,10}$/.test(id) || !Number.isSafeInteger(Number(id))) {
    return sendError(res, 400, 'Invalid TMDb movie ID');
  }

  try {
    const [details, providersData] = await Promise.all([
      cachedJson(
        `tmdb:india:movie:${id}`,
        12 * 60 * 60 * 1000,
        () => tmdbRequest(`/movie/${id}`, {
          language: 'en-US',
          append_to_response: 'videos,external_ids,credits'
        })
      ),
      cachedJson(
        `tmdb:india:providers:${id}:IN`,
        6 * 60 * 60 * 1000,
        () => tmdbRequest(`/movie/${id}/watch/providers`)
      )
    ]);

    if (!isIndianProduction(details)) return sendError(res, 404, 'Indian movie not found');

    const item = indiaMovie(details);
    const trailer = (details.videos?.results || []).find((video) =>
      video.site === 'YouTube' && video.type === 'Trailer' && video.official
    ) || (details.videos?.results || []).find((video) => video.site === 'YouTube' && video.type === 'Trailer');
    const region = providersData.results?.IN || {};
    const providerGroups = [
      ['flatrate', 'Stream'], ['free', 'Free'], ['ads', 'With ads'], ['rent', 'Rent'], ['buy', 'Buy']
    ].map(([key, label]) => ({ key, label, providers: cleanProviders(region[key]) }))
      .filter((group) => group.providers.length > 0);
    const cast = (details.credits?.cast || []).slice(0, 12).map((person) => String(person.name || '')).filter(Boolean);
    const directors = (details.credits?.crew || [])
      .filter((person) => person.job === 'Director')
      .slice(0, 4)
      .map((person) => String(person.name || ''))
      .filter(Boolean);

    sendJson(res, 200, {
      item: {
        ...item,
        tagline: details.tagline || '',
        directors,
        cast,
        trailer: trailer && /^[A-Za-z0-9_-]{11}$/.test(trailer.key || '') ? trailer.key : '',
        imdbId: /^tt\d{7,10}$/.test(details.external_ids?.imdb_id || '') ? details.external_ids.imdb_id : '',
        watch: {
          region: 'IN',
          link: safeTmdbWatchLink(region.link, id),
          groups: providerGroups
        }
      }
    }, 3600);
  } catch (err) {
    tmdbError(res, err, 'Movie details and availability');
  }
}

async function getWorldCountries() {
  const data = await cachedJson('wikidata:world:countries:v1', 7 * 24 * 60 * 60 * 1000, () => wikidataRequest(`
    SELECT ?country ?name ?iso2 ?iso3 ?language ?languageLabel WHERE {
      ?country wdt:P297 ?iso2; rdfs:label ?name.
      FILTER(LANG(?name) = "en")
      OPTIONAL { ?country wdt:P298 ?iso3. }
      OPTIONAL {
        ?country wdt:P37 ?language.
        ?language rdfs:label ?languageLabel.
        FILTER(LANG(?languageLabel) = "en")
      }
    }
    ORDER BY ?name ?languageLabel
  `));

  const countries = new Map();
  (data?.results?.bindings || []).forEach((row) => {
    const code = String(row.iso2?.value || '').toUpperCase();
    const id = qidFromUri(row.country?.value);
    if (!/^[A-Z]{2}$/.test(code) || !id) return;

    if (!countries.has(code)) {
      countries.set(code, {
        id,
        code,
        iso3: String(row.iso3?.value || '').toUpperCase(),
        name: row.name?.value || code,
        languages: []
      });
    }

    const languageId = qidFromUri(row.language?.value);
    const label = row.languageLabel?.value;
    const country = countries.get(code);
    if (languageId && label && !country.languages.some((language) => language.id === languageId)) {
      country.languages.push({ id: languageId, label: worldLanguageLabel(languageId, label) });
    }
  });

  return Array.from(countries.values())
    .map((country) => ({ ...country, languages: country.languages.sort((a, b) => a.label.localeCompare(b.label)) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function worldLanguages(countries) {
  const languages = new Map();
  countries.forEach((country) => {
    country.languages.forEach((language) => {
      if (!languages.has(language.id)) languages.set(language.id, { ...language, countryCount: 0 });
      languages.get(language.id).countryCount += 1;
    });
  });
  return Array.from(languages.values()).sort((a, b) => a.label.localeCompare(b.label));
}

async function worldCountryLanguages(country) {
  const data = await cachedJson(`wikidata:world:country-languages:${country.code}`, 7 * 24 * 60 * 60 * 1000, () => wikidataRequest(`
    SELECT DISTINCT ?language ?languageLabel WHERE {
      wd:${country.id} wdt:P2936 ?language.
      ?language rdfs:label ?languageLabel.
      FILTER(LANG(?languageLabel) = "en")
    }
    ORDER BY ?languageLabel
    LIMIT 2000
  `));
  const languages = new Map(country.languages.map((language) => [language.id, language]));
  (data?.results?.bindings || []).forEach((row) => {
    const id = qidFromUri(row.language?.value);
    const label = row.languageLabel?.value;
    if (id && label && !languages.has(id)) languages.set(id, { id, label: worldLanguageLabel(id, label) });
  });
  return Array.from(languages.values()).sort((a, b) => a.label.localeCompare(b.label));
}

function worldGenres() {
  return Object.entries(WORLD_GENRE_OPTIONS).map(([id, label]) => ({ id, label }));
}

async function handleWorldConfig(res) {
  try {
    const countries = await getWorldCountries();
    sendJson(res, 200, {
      source: 'Wikidata',
      countries,
      countryCount: countries.length,
      mediaTypes: Object.entries(WORLD_MEDIA_TYPES).map(([id, value]) => ({ id, label: value.label })),
      genres: worldGenres()
    }, 86400);
  } catch {
    sendError(res, 502, 'The global country/language list is temporarily unavailable.');
  }
}

async function handleWorldFilters(url, res) {
  try {
    const countries = await getWorldCountries();
    const code = (url.searchParams.get('country') || '').trim().toUpperCase();
    const country = code ? countries.find((entry) => entry.code === code) : null;
    if (code && !country) return sendError(res, 400, 'Unsupported country/territory code');

    const languages = country ? await worldCountryLanguages(country) : [];
    sendJson(res, 200, {
      country: country ? { code: country.code, name: country.name } : null,
      languageSource: country ? 'Wikidata country language records' : 'Choose a country to load its recorded languages',
      languageCount: languages.length,
      languages,
      genres: worldGenres(),
      mediaTypes: Object.entries(WORLD_MEDIA_TYPES).map(([id, value]) => ({ id, label: value.label }))
    }, 86400);
  } catch {
    sendError(res, 502, 'World filters are temporarily unavailable.');
  }
}

function worldCatalogQuery({ country, media, language, genre, year, q, sort, page }) {
  const mediaConfig = WORLD_MEDIA_TYPES[media];
  const classValues = mediaConfig.classes.map(([qid, label]) => `(wd:${qid} ${sparqlLiteral(label)})`).join(' ');
  const clauses = [
    `VALUES (?class ?kind) { ${classValues} }`,
    '?item wdt:P31 ?class; wdt:P495 ?originCountry; rdfs:label ?titleLabel.',
    'FILTER(LANG(?titleLabel) = "en")',
    'OPTIONAL { ?item wdt:P345 ?imdbId. }',
    'OPTIONAL { ?item wdt:P577 ?releaseDate. }',
    'OPTIONAL { ?item wikibase:sitelinks ?siteLinks. }'
  ];

  if (country) clauses.push(`FILTER(?originCountry = wd:${country.id})`);
  if (language) clauses.push(`?item wdt:P364 wd:${language}.`);
  if (genre) {
    const term = WIKIDATA_GENRES[Number(genre)];
    if (term) clauses.push(`?item wdt:P136 ?genre. ?genre rdfs:label ?genreLabel. FILTER(LANG(?genreLabel) = "en" && CONTAINS(LCASE(STR(?genreLabel)), ${sparqlLiteral(term)}))`);
  }
  if (year) clauses.push(`?item wdt:P577 ?filterDate. FILTER(YEAR(?filterDate) = ${Number(year)})`);
  if (q) clauses.push(`FILTER(CONTAINS(LCASE(STR(?titleLabel)), ${sparqlLiteral(q.toLowerCase())}))`);

  const order = sort === 'primary_release_date.desc'
    ? 'DESC(?date) DESC(?links) ?titleLabel'
    : 'DESC(?links) ?titleLabel';
  const offset = (page - 1) * 20;

  return `
    SELECT ?item ?titleLabel ?imdbId (MIN(?releaseDate) AS ?date) (MAX(?siteLinks) AS ?links)
      (SAMPLE(?originCountry) AS ?origin) (GROUP_CONCAT(DISTINCT ?kind; separator="|") AS ?kinds)
    WHERE { ${clauses.join(' ')} }
    GROUP BY ?item ?titleLabel ?imdbId
    ORDER BY ${order}
    LIMIT 20 OFFSET ${offset}
  `;
}

async function worldCatalogItem(row, { countryCode = '', languageId = '', languageLabel = '', media = 'all', countries = [] } = {}) {
  const id = qidFromUri(row.item?.value);
  if (!id) return null;

  const imdbId = (row.imdbId?.value || '').match(/^tt\d{7,10}$/)?.[0] || '';
  const kinds = String(row.kinds?.value || 'movie').split('|');
  const mediaType = media !== 'all'
    ? media
    : kinds.find((kind) => ['series', 'program', 'miniseries', 'special'].includes(kind)) || kinds[0] || 'movie';
  const isSeries = ['series', 'program', 'miniseries', 'special'].includes(mediaType);
  const type = isSeries ? 'series' : 'movie';
  const meta = await getCinemetaMeta(type, imdbId);
  const originId = qidFromUri(row.origin?.value);
  const originCountry = countries.find((entry) => entry.id === originId);
  const country = countryCode ? countries.find((entry) => entry.code === countryCode) : originCountry;
  const year = String(row.date?.value?.slice(0, 4) || meta?.year || '');
  const rating = Number(meta?.imdbRating);
  const trailer = meta?.trailer || (Array.isArray(meta?.trailers) ? meta.trailers.find((item) => item?.source)?.source : '');

  return {
    id,
    source: 'world',
    catalogSource: 'wikidata',
    type,
    mediaType,
    countryCode: country?.code || '',
    countryName: country?.name || '',
    languageId,
    originalLanguage: languageLabel,
    imdbId,
    name: meta?.name || row.titleLabel?.value || 'Untitled',
    originalTitle: row.titleLabel?.value || '',
    year,
    releaseDate: row.date?.value || meta?.released || '',
    rating: Number.isFinite(rating) && rating > 0 ? rating : null,
    voteCount: 0,
    popularity: Number(meta?.popularity) || Number(row.links?.value) || 0,
    runtime: meta?.runtime || '',
    poster: meta?.poster || '',
    background: meta?.background || '',
    description: meta?.description || '',
    genres: Array.isArray(meta?.genres) ? meta.genres : [],
    trailer: typeof trailer === 'string' ? trailer : '',
    countries: country ? [country.name] : []
  };
}

function worldCinemetaItem(meta, type, mediaType) {
  const imdbId = meta?.imdb_id || meta?.id || '';
  const rating = Number(meta?.imdbRating);
  const rawTrailer = meta?.trailer || (Array.isArray(meta?.trailers) ? meta.trailers.find((item) => item?.source)?.source : '');
  const countries = typeof meta?.country === 'string'
    ? meta.country.split(',').map((value) => value.trim()).filter(Boolean)
    : [];

  return {
    id: imdbId,
    source: 'world',
    catalogSource: 'cinemeta',
    type,
    mediaType,
    countryCode: '',
    countryName: countries.join(', '),
    languageId: '',
    originalLanguage: meta?.language || '',
    imdbId,
    name: meta?.name || 'Untitled',
    originalTitle: meta?.name || '',
    year: String(meta?.year || ''),
    releaseDate: meta?.released || '',
    rating: Number.isFinite(rating) && rating > 0 ? rating : null,
    voteCount: 0,
    popularity: Number(meta?.popularity) || 0,
    runtime: meta?.runtime || '',
    poster: meta?.poster || '',
    background: meta?.background || '',
    description: meta?.description || '',
    genres: Array.isArray(meta?.genres) ? meta.genres : [],
    trailer: typeof rawTrailer === 'string' ? rawTrailer : '',
    countries
  };
}

function cinemetaGenre(id) {
  const map = {
    878: 'Sci-Fi', 10402: 'Music', 10749: 'Romance',
    20001: 'Action', 20002: 'Family', 20003: 'Reality-TV', 20004: 'Documentary',
    20005: 'Talk-Show', 20006: 'Soap', 20007: 'War', 20008: 'Sci-Fi',
    20009: 'Animation', 20010: 'Sport', 20011: 'Game-Show'
  };
  return map[id] || WORLD_GENRE_OPTIONS[id] || '';
}

async function handleGlobalCinemetaWorld(url, res, options) {
  const { media, genre, year, q, sort, page } = options;
  const allMedia = media === 'all';
  const sourceTypes = allMedia
    ? ['movie', 'series']
    : ['series', 'program', 'miniseries', 'special'].includes(media) ? ['series'] : ['movie'];
  const perType = allMedia ? 10 : 20;
  const skip = (page - 1) * perType;
  const requestedGenre = genre || (media === 'documentary' ? '99' : media === 'animation' ? '16' : '');
  const genreName = requestedGenre ? cinemetaGenre(Number(requestedGenre)) : '';
  const sortCatalog = !q && (sort === 'primary_release_date.desc' || year) ? 'year' : 'top';

  try {
    const responses = await Promise.all(sourceTypes.map(async (type) => {
      const extras = [];
      if (q) extras.push(`search=${encodeURIComponent(q)}`);
      if (genreName) extras.push(`genre=${encodeURIComponent(genreName)}`);
      extras.push(`skip=${skip}`);
      const upstream = `${CINEMETA}/catalog/${type}/${sortCatalog}/${extras.join('&')}.json`;
      const data = await cachedJson(
        `world:cinemeta:${type}:${sortCatalog}:${q}:${genreName}:${skip}`,
        10 * 60 * 1000,
        () => fetchJson(upstream)
      );
      const metas = Array.isArray(data?.metas) ? data.metas : [];
      const items = metas.slice(0, perType).map((meta) => worldCinemetaItem(meta, type, media === 'all' ? type : media));
      return { items, hasMore: metas.length >= perType };
    }));

    let items = responses.flatMap((response) => response.items);
    if (year) items = items.filter((item) => item.year === year);
    if (sort === 'primary_release_date.desc') items.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    else if (sort === 'vote_average.desc') items.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    else if (sort === 'vote_count.desc') items.sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));
    else items.sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));

    sendJson(res, 200, {
      items,
      page,
      totalResults: null,
      totalPages: page + (responses.some((response) => response.hasMore) ? 1 : 0),
      hasMore: responses.some((response) => response.hasMore),
      source: 'cinemeta'
    }, 600);
  } catch {
    sendError(res, 502, 'The global Cinemeta catalog is temporarily unavailable.');
  }
}

async function handleWorldCatalog(url, res) {
  const countryCode = (url.searchParams.get('country') || '').trim().toUpperCase();
  const media = url.searchParams.get('media') || 'all';
  const languageId = (url.searchParams.get('language') || '').trim().toUpperCase();
  const genre = (url.searchParams.get('genre') || '').trim();
  const year = (url.searchParams.get('year') || '').trim();
  const q = (url.searchParams.get('q') || '').trim().slice(0, 80);
  const sort = url.searchParams.get('sort') || 'popularity.desc';
  const pageRaw = Number(url.searchParams.get('page') || 1);
  const page = Number.isFinite(pageRaw) ? Math.min(Math.max(Math.floor(pageRaw), 1), 500) : 1;

  if (!Object.hasOwn(WORLD_MEDIA_TYPES, media)) return sendError(res, 400, 'Unsupported media type');
  if (genre && !Object.hasOwn(WORLD_GENRE_OPTIONS, Number(genre))) return sendError(res, 400, 'Unsupported genre');
  if (year && !/^\d{4}$/.test(year)) return sendError(res, 400, 'Invalid year');
  if (!INDIA_SORTS.has(sort)) return sendError(res, 400, 'Unsupported sort order');
  if (languageId && !/^Q\d{1,12}$/.test(languageId)) return sendError(res, 400, 'Invalid language ID');
  if (!countryCode && languageId) return sendError(res, 400, 'Choose a country before filtering by language');
  if (!countryCode) return handleGlobalCinemetaWorld(url, res, { media, genre, year, q, sort, page });

  try {
    const countries = await getWorldCountries();
    const country = countryCode ? countries.find((entry) => entry.code === countryCode) : null;
    if (countryCode && !country) return sendError(res, 400, 'Unsupported country/territory code');
    const availableLanguages = country ? await worldCountryLanguages(country) : worldLanguages(countries);
    if (languageId && !availableLanguages.some((language) => language.id === languageId)) {
      return sendError(res, 400, 'Language is not in the selected country list');
    }
    const languageLabel = languageId
      ? availableLanguages.find((language) => language.id === languageId)?.label || ''
      : '';
    const query = worldCatalogQuery({ country, media, language: languageId, genre, year, q, sort, page });
    const key = `wikidata:world:${countryCode}:${media}:${languageId}:${genre}:${year}:${q}:${sort}:${page}`;
    const data = await cachedJson(key, 6 * 60 * 60 * 1000, () => wikidataRequest(query));
    const rows = data?.results?.bindings || [];
    const items = await mapConcurrent(rows, 10, (row) => worldCatalogItem(row, { countryCode, languageId, languageLabel, media, countries }));
    const valid = items.filter(Boolean);

    if (sort === 'primary_release_date.desc') valid.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
    else if (sort === 'vote_average.desc') valid.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    else if (sort === 'vote_count.desc') valid.sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));
    else valid.sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0));

    sendJson(res, 200, {
      items: valid,
      page,
      totalResults: null,
      totalPages: page + (rows.length === 20 ? 1 : 0),
      hasMore: rows.length === 20,
      source: 'wikidata'
    }, 1800);
  } catch (err) {
    if (err.status === 429) return sendError(res, 502, 'Wikidata is rate-limiting requests. Please try again shortly.');
    sendError(res, 502, 'World catalog is temporarily unavailable. Please retry.');
  }
}

async function handleCinemetaWorldTitle(url, imdbId, res) {
  const media = url.searchParams.get('media') || 'movie';
  const type = ['series', 'program', 'miniseries', 'special'].includes(media) ? 'series' : 'movie';
  const marketCode = (url.searchParams.get('market') || url.searchParams.get('country') || 'US').trim().toUpperCase();

  if (!Object.hasOwn(WORLD_MEDIA_TYPES, media)) return sendError(res, 400, 'Unsupported media type');

  try {
    const meta = await getCinemetaMeta(type, imdbId);
    if (!meta) return sendError(res, 404, 'Title not found');
    const countries = await getWorldCountries();
    const market = countries.find((entry) => entry.code === marketCode);
    const item = worldCinemetaItem(meta, type, media);
    item.id = imdbId;
    item.imdbId = imdbId;
    item.countryCode = '';
    item.countryName = meta.country || '';
    item.countries = typeof meta.country === 'string' ? meta.country.split(',').map((value) => value.trim()).filter(Boolean) : [];
    item.watch = TMDB_CONFIGURED
      ? await worldProviderData(imdbId, type, market?.code || 'US')
      : { region: market?.code || 'US', link: '', groups: [] };
    sendJson(res, 200, { item }, 1800);
  } catch {
    sendError(res, 502, 'World title details are temporarily unavailable.');
  }
}

async function worldTitle(url, res) {
  const rawId = (url.searchParams.get('id') || '').trim();
  const id = rawId.toUpperCase();
  if (/^tt\d{7,10}$/i.test(rawId)) return handleCinemetaWorldTitle(url, rawId.toLowerCase(), res);
  const countryCode = (url.searchParams.get('country') || '').trim().toUpperCase();
  const marketCode = (url.searchParams.get('market') || countryCode || '').trim().toUpperCase();
  const media = url.searchParams.get('media') || 'all';
  const languageId = (url.searchParams.get('language') || '').trim().toUpperCase();

  if (!/^Q\d{1,12}$/.test(id)) return sendError(res, 400, 'Invalid Wikidata title ID');
  if (!Object.hasOwn(WORLD_MEDIA_TYPES, media)) return sendError(res, 400, 'Unsupported media type');
  if (languageId && !/^Q\d{1,12}$/.test(languageId)) return sendError(res, 400, 'Invalid language ID');
  const wikidataGlobalTypes = new Set(['feature', 'short', 'program', 'miniseries', 'special']);
  if (!countryCode && !languageId && !wikidataGlobalTypes.has(media)) {
    return handleGlobalCinemetaWorld(url, res, { media, genre, year, q, sort, page });
  }

  try {
    const countries = await getWorldCountries();
    const country = countryCode ? countries.find((entry) => entry.code === countryCode) : null;
    const market = marketCode ? countries.find((entry) => entry.code === marketCode) : null;
    if (countryCode && !country) return sendError(res, 400, 'Unsupported origin country/territory code');
    if (marketCode && !market) return sendError(res, 400, 'Unsupported viewing market code');
    const classes = WORLD_MEDIA_TYPES[media].classes.map(([qid]) => `wd:${qid}`).join(' ');
    const query = `
      SELECT ?titleLabel ?imdbId ?date ?image ?description ?language ?languageLabel ?genreLabel ?originCountry ?class WHERE {
        BIND(wd:${id} AS ?item)
        ?item rdfs:label ?titleLabel. FILTER(LANG(?titleLabel) = "en")
        OPTIONAL { ?item wdt:P345 ?imdbId. }
        OPTIONAL { ?item wdt:P577 ?date. }
        OPTIONAL { ?item wdt:P18 ?image. }
        OPTIONAL { ?item schema:description ?description. FILTER(LANG(?description) = "en") }
        OPTIONAL { ?item wdt:P364 ?language. ?language rdfs:label ?languageLabel. FILTER(LANG(?languageLabel) = "en") }
        OPTIONAL { ?item wdt:P136 ?genre. ?genre rdfs:label ?genreLabel. FILTER(LANG(?genreLabel) = "en") }
        OPTIONAL { ?item wdt:P495 ?originCountry. }
        OPTIONAL { ?item wdt:P31 ?class. }
        ${country ? `FILTER EXISTS { ?item wdt:P495 wd:${country.id}. }` : ''}
        ${languageId ? `FILTER EXISTS { ?item wdt:P364 wd:${languageId}. }` : ''}
        ${media !== 'all' ? `FILTER EXISTS { ?item wdt:P31 ?selectedClass. VALUES ?selectedClass { ${classes} } }` : ''}
      }
    `;
    const data = await cachedJson(`wikidata:world:title:${id}:${countryCode}:${marketCode}:${media}:${languageId}`, 12 * 60 * 60 * 1000, () => wikidataRequest(query));
    const rows = data?.results?.bindings || [];
    if (!rows.length) return sendError(res, 404, 'Title not found in this country/media selection');

    const values = (key) => Array.from(new Set(rows.map((row) => row[key]?.value).filter(Boolean)));
    const first = rows[0];
    const imdbId = values('imdbId').find((value) => /^tt\d{7,10}$/.test(value)) || '';
    const kindIds = values('class').map((uri) => qidFromUri(uri));
    const inferredMedia = media !== 'all' ? media :
      kindIds.map((kindId) => Object.entries(WORLD_MEDIA_TYPES)
        .find(([key, entry]) => key !== 'all' && entry.classes.some(([qid]) => qid === kindId))?.[0])
        .find(Boolean) || 'movie';
    const metaType = ['series', 'program', 'miniseries', 'special'].includes(inferredMedia) ? 'series' : 'movie';
    const meta = await getCinemetaMeta(metaType, imdbId);
    const originIds = values('originCountry').map((uri) => qidFromUri(uri));
    const originCountry = country || countries.find((entry) => originIds.includes(entry.id));
    const langId = languageId || values('language').map((uri) => qidFromUri(uri))[0] || '';
    const titleLanguages = originCountry ? await worldCountryLanguages(originCountry) : worldLanguages(countries);
    const langLabel = langId
      ? titleLanguages.find((language) => language.id === langId)?.label || values('languageLabel')[0] || ''
      : values('languageLabel').map((label) => worldLanguageLabel(langId, label))[0] || '';
    const fallbackType = ['series', 'program', 'miniseries', 'special'].includes(inferredMedia) ? 'series' : 'movie';
    const titleMeta = meta || {};
    const trailer = titleMeta.trailer || (Array.isArray(titleMeta.trailers) ? titleMeta.trailers.find((item) => item?.source)?.source : '');
    const viewRegion = market?.code || originCountry?.code || 'US';
    const providers = TMDB_CONFIGURED && imdbId
      ? await worldProviderData(imdbId, fallbackType, viewRegion)
      : { region: viewRegion, link: '', groups: [] };

    const item = {
      id,
      source: 'world',
      catalogSource: 'wikidata',
      type: fallbackType,
      mediaType: inferredMedia,
      countryCode: originCountry?.code || '',
      countryName: originCountry?.name || '',
      languageId: langId,
      originalLanguage: langLabel,
      imdbId,
      name: titleMeta.name || first.titleLabel?.value || 'Untitled',
      originalTitle: first.titleLabel?.value || '',
      year: titleMeta.year || values('date').map((value) => value.slice(0, 4)).sort().at(-1) || '',
      releaseDate: titleMeta.released || values('date')[0] || '',
      rating: Number(titleMeta.imdbRating) > 0 ? Number(titleMeta.imdbRating) : null,
      runtime: titleMeta.runtime || '',
      poster: titleMeta.poster || wikidataImage(values('image')[0]),
      background: titleMeta.background || '',
      description: titleMeta.description || first.description?.value || '',
      genres: Array.isArray(titleMeta.genres) && titleMeta.genres.length ? titleMeta.genres : values('genreLabel'),
      cast: Array.isArray(titleMeta.cast) ? titleMeta.cast.slice(0, 12) : [],
      directors: Array.isArray(titleMeta.director) ? titleMeta.director : titleMeta.director ? [titleMeta.director] : [],
      trailer: typeof trailer === 'string' ? trailer : '',
      countries: originCountry ? [originCountry.name] : [],
      watch: providers
    };
    sendJson(res, 200, { item }, 3600);
  } catch (err) {
    if (err.status === 429) return sendError(res, 502, 'Wikidata is rate-limiting requests. Please try again shortly.');
    sendError(res, 502, 'World title details are temporarily unavailable.');
  }
}

async function worldProviderData(imdbId, type, region) {
  try {
    const found = await cachedJson(`tmdb:world:find:${imdbId}`, 12 * 60 * 60 * 1000, () =>
      tmdbRequest(`/find/${imdbId}`, { external_source: 'imdb_id' })
    );
    const results = type === 'series' ? (found.tv_results || []) : (found.movie_results || []);
    const match = results[0];
    if (!match?.id) return { region, link: '', groups: [] };

    const endpoint = type === 'series' ? `/tv/${match.id}/watch/providers` : `/movie/${match.id}/watch/providers`;
    const data = await cachedJson(`tmdb:world:providers:${type}:${match.id}:${region}`, 6 * 60 * 60 * 1000, () => tmdbRequest(endpoint));
    const availability = data.results?.[region] || {};
    const groups = [
      ['flatrate', 'Stream'], ['free', 'Free'], ['ads', 'With ads'], ['rent', 'Rent'], ['buy', 'Buy']
    ].map(([key, label]) => ({ key, label, providers: cleanProviders(availability[key]) }))
      .filter((group) => group.providers.length > 0);
    return {
      region,
      link: safeTmdbWatchLink(availability.link, match.id, type === 'series' ? 'tv' : 'movie'),
      groups
    };
  } catch {
    return { region, link: '', groups: [] };
  }
}

function serveStatic(pathname, res) {
  const relative = ROUTES[pathname] || pathname.replace(/^\/+/, '');
  const filePath = path.normalize(path.join(PUBLIC_DIR, relative));

  if (!filePath.startsWith(PUBLIC_DIR + path.sep) && filePath !== path.join(PUBLIC_DIR, 'index.html')) {
    return sendError(res, 403, 'Forbidden');
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><title>404 - NOVA</title><body style="background:#08080a;color:#fff;font-family:system-ui;display:grid;place-items:center;height:100vh"><div style="text-align:center"><h1 style="font-size:64px;margin:0">404</h1><p style="color:#a1a1aa">This page drifted out of frame.</p><a href="/" style="color:#e50914">Back to NOVA</a></div></body>');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const isDocument = ext === '.html';
    const isAppAsset = isDocument || ext === '.js' || ext === '.css';
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': isAppAsset ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff'
    });

    if (ext === '.html') {
      fs.createReadStream(filePath).pipe(res);
    } else {
      fs.createReadStream(filePath).pipe(res);
    }
  });
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  res.on('finish', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`${req.method} ${url.pathname}${url.search} -> ${res.statusCode} (${Date.now() - started}ms)`);
    }
  });

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendError(res, 405, 'Method not allowed');
  }

  try {
    if (url.pathname === '/api/health') return sendJson(res, 200, { ok: true, uptime: process.uptime() });
    if (url.pathname === '/api/catalog') return await handleCatalog(url, res);
    if (url.pathname === '/api/meta') return await handleMeta(url, res);
    if (url.pathname === '/api/series') return await handleSeries(url, res);
    if (url.pathname === '/api/classics') return handleClassics(url, res);
    if (url.pathname === '/api/india/status') return handleIndiaStatus(res);
    if (url.pathname === '/api/india/catalog') return await handleIndiaCatalog(url, res);
    if (url.pathname === '/api/india/movie') return await handleIndiaMovie(url, res);
    if (url.pathname === '/api/world/config') return await handleWorldConfig(res);
    if (url.pathname === '/api/world/filters') return await handleWorldFilters(url, res);
    if (url.pathname === '/api/world/catalog') return await handleWorldCatalog(url, res);
    if (url.pathname === '/api/world/title') return await worldTitle(url, res);
    return serveStatic(url.pathname, res);
  } catch (err) {
    console.error('Unhandled error:', err);
    return sendError(res, 500, 'Internal server error');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`NOVA is running at http://${HOST}:${PORT}`);
});
