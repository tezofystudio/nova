/**
 * India browse page: Indian-produced films from TMDb, with local discovery
 * filters and region-specific watch-provider links on each title page.
 */

import { initChrome, createPosterCard, refreshSavedButtons } from '../components.js';
import { getIndiaCatalog, getIndiaStatus } from '../api.js';
import { qs, el, clear, debounce } from '../dom.js';
import { ICONS } from '../icons.js';

initChrome('india');

const grid = qs('#indiaGrid');
const languageHost = qs('#languageChips');
const genreSelect = qs('#genreSelect');
const yearSelect = qs('#yearSelect');
const sortSelect = qs('#sortSelect');
const searchInput = qs('#indiaSearch');
const countLabel = qs('#pageCount');
const statusLabel = qs('#indiaStatus');
const loadMoreWrap = qs('#indiaLoadMoreWrap');
const loadMoreButton = qs('#indiaLoadMore');

const LANGUAGES = [
  { code: '', label: 'All languages' },
  { code: 'hi', label: 'Hindi' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'kn', label: 'Kannada' },
  { code: 'bn', label: 'Bengali' },
  { code: 'mr', label: 'Marathi' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'or', label: 'Odia' },
  { code: 'as', label: 'Assamese' },
  { code: 'ur', label: 'Urdu' },
  { code: 'bho', label: 'Bhojpuri' },
  { code: 'kok', label: 'Konkani' },
  { code: 'mai', label: 'Maithili' },
  { code: 'sa', label: 'Sanskrit' },
  { code: 'ks', label: 'Kashmiri' },
  { code: 'mni', label: 'Manipuri' },
  { code: 'ne', label: 'Nepali' },
  { code: 'sat', label: 'Santali' },
  { code: 'sd', label: 'Sindhi' },
  { code: 'en', label: 'English' }
];

const GENRES = [
  [28, 'Action'], [12, 'Adventure'], [16, 'Animation'], [35, 'Comedy'], [80, 'Crime'],
  [99, 'Documentary'], [18, 'Drama'], [10751, 'Family'], [14, 'Fantasy'], [36, 'History'],
  [27, 'Horror'], [10402, 'Music'], [9648, 'Mystery'], [10749, 'Romance'], [878, 'Sci-Fi'],
  [53, 'Thriller'], [10752, 'War'], [37, 'Western']
];

const SORTS = ['popularity.desc', 'primary_release_date.desc', 'vote_average.desc', 'vote_count.desc'];
const languageCodes = new Set(LANGUAGES.map((language) => language.code));
const genreIds = new Set(GENRES.map(([id]) => String(id)));
const params = new URLSearchParams(window.location.search);
const requestedLanguage = params.get('language') || '';
const requestedGenre = params.get('genre') || '';
const requestedYear = params.get('year') || '';

const state = {
  language: languageCodes.has(requestedLanguage) ? requestedLanguage : '',
  genre: genreIds.has(requestedGenre) ? requestedGenre : '',
  year: /^\d{4}$/.test(requestedYear) ? requestedYear : '',
  sort: SORTS.includes(params.get('sort')) ? params.get('sort') : 'popularity.desc',
  q: (params.get('q') || '').trim().slice(0, 80),
  page: 1,
  totalPages: 1,
  totalResults: 0,
  items: [],
  hasMore: false,
  loading: false,
  sequence: 0
};

boot();

async function boot() {
  showSkeletons();
  try {
    const status = await getIndiaStatus();
    if (!status?.configured) {
      showSetup();
      return;
    }

    const credit = qs('#indiaAttribution p');
    if (credit) {
      credit.textContent = status.source === 'TMDb'
        ? 'This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability is provided by JustWatch via TMDb and can change.'
        : 'Film titles and IMDb matches come from Wikidata; artwork and movie metadata are enriched by Cinemeta when available. Use the JustWatch India link on each title for current legal viewing options.';
    }

    renderFilters();
    load(true);
  } catch {
    showError('The Indian cinema service is unavailable. Please try again shortly.');
  }
}

function renderFilters() {
  const filterBar = qs('.india-filter-bar');
  if (filterBar) filterBar.hidden = false;
  renderLanguageChips();
  renderSelects();
  if (searchInput) searchInput.value = state.q;
}

function renderLanguageChips() {
  if (!languageHost) return;
  clear(languageHost);
  LANGUAGES.forEach(({ code, label }) => {
    const chip = el('button', `chip${state.language === code ? ' is-active' : ''}`, label);
    chip.type = 'button';
    chip.dataset.language = code;
    chip.addEventListener('click', () => select('language', code));
    languageHost.appendChild(chip);
  });
}

function renderSelects() {
  if (genreSelect) {
    clear(genreSelect);
    genreSelect.appendChild(new Option('All genres', ''));
    GENRES.forEach(([id, label]) => genreSelect.appendChild(new Option(label, String(id))));
    genreSelect.value = state.genre;
  }

  if (yearSelect) {
    clear(yearSelect);
    yearSelect.appendChild(new Option('All years', ''));
    const end = new Date().getFullYear() + 1;
    for (let year = end; year >= 1913; year -= 1) {
      yearSelect.appendChild(new Option(String(year), String(year)));
    }
    yearSelect.value = state.year;
  }

  if (sortSelect) sortSelect.value = state.sort;
}

function select(key, value) {
  if (state[key] === value) return;
  state[key] = value;
  syncUrl();
  if (key === 'language') renderLanguageChips();
  load(true);
}

if (genreSelect) genreSelect.addEventListener('change', () => select('genre', genreSelect.value));
if (yearSelect) yearSelect.addEventListener('change', () => select('year', yearSelect.value));

if (sortSelect) {
  sortSelect.addEventListener('change', () => {
    state.sort = SORTS.includes(sortSelect.value) ? sortSelect.value : 'popularity.desc';
    syncUrl();
    load(true);
  });
}

if (searchInput) {
  searchInput.addEventListener('input', debounce(() => {
    state.q = searchInput.value.trim().slice(0, 80);
    syncUrl();
    load(true);
  }, 320));
}

if (loadMoreButton) loadMoreButton.addEventListener('click', () => load(false));

function syncUrl() {
  const next = new URL(window.location.href);
  const set = (key, value) => {
    if (value) next.searchParams.set(key, value);
    else next.searchParams.delete(key);
  };
  set('language', state.language);
  set('genre', state.genre);
  set('year', state.year);
  set('q', state.q);
  set('sort', state.sort === 'popularity.desc' ? '' : state.sort);
  window.history.replaceState({}, '', next);
}

function showSkeletons(count = 18) {
  clear(grid);
  for (let i = 0; i < count; i += 1) {
    const wrapper = el('div');
    wrapper.appendChild(el('div', 'sk sk-poster'));
    const title = el('div', 'sk sk-line');
    title.style.width = '72%';
    wrapper.appendChild(title);
    grid.appendChild(wrapper);
  }
}

async function load(reset) {
  if (state.loading && !reset) return;

  if (reset) {
    state.sequence += 1;
    state.page = 1;
    state.totalPages = 1;
    state.totalResults = 0;
    state.items = [];
    state.hasMore = false;
    showSkeletons();
    if (loadMoreWrap) loadMoreWrap.style.display = 'none';
    if (countLabel) countLabel.textContent = 'Loading Indian movies…';
    if (statusLabel) statusLabel.textContent = '';
  }

  const sequence = state.sequence;
  state.loading = true;
  setLoading(true);

  try {
    const data = await getIndiaCatalog({
      language: state.language,
      genre: state.genre,
      year: state.year,
      sort: state.sort,
      page: state.page,
      q: state.q
    });

    if (sequence !== state.sequence) return;

    const items = Array.isArray(data?.items) ? data.items : [];
    state.items.push(...items);
    state.items = sortIndiaItems(state.items, state.sort);

    if (state.items.length > 0) {
      clear(grid);
      const fragment = document.createDocumentFragment();
      state.items.forEach((item) => fragment.appendChild(createPosterCard(item)));
      grid.appendChild(fragment);
    } else if (state.page === 1) {
      clear(grid);
    }

    state.page = (Number(data?.page) || state.page) + 1;
    state.totalPages = Number(data?.totalPages) || 1;
    state.totalResults = Number(data?.totalResults) || 0;
    state.hasMore = Boolean(data?.hasMore) && state.page <= 500;

    if (items.length === 0 && state.items.length === 0) {
      if (!state.hasMore) showEmpty();
      else if (statusLabel) statusLabel.textContent = 'No Indian matches on this page yet. Load more results to continue searching.';
    }

    refreshSavedButtons();
    if (countLabel) {
      if (state.q) {
        countLabel.textContent = `${state.items.length} verified ${state.items.length === 1 ? 'match' : 'matches'}`;
      } else if (state.totalResults > 0) {
        countLabel.textContent = `${state.totalResults.toLocaleString()} Indian ${state.totalResults === 1 ? 'movie' : 'movies'}`;
      } else {
        countLabel.textContent = `${state.items.length} Indian ${state.items.length === 1 ? 'film' : 'films'} loaded`;
      }
    }
    if (statusLabel && state.items.length > 0) {
      statusLabel.textContent = state.q
        ? `Showing ${state.items.length} verified Indian ${state.items.length === 1 ? 'title' : 'titles'} across loaded results.`
        : data?.source === 'wikidata'
          ? `Showing ${state.items.length} loaded · public Wikidata catalog · Cinemeta artwork/details where available.`
          : `Showing ${state.items.length} loaded · country of production: India · availability region: India.`;
    }
    if (loadMoreWrap) loadMoreWrap.style.display = state.hasMore ? 'flex' : 'none';
  } catch (error) {
    if (sequence !== state.sequence) return;
    if (state.page === 1) {
      showError(error?.message || 'The Indian movie catalog could not be loaded. Check your API setup and try again.');
      if (countLabel) countLabel.textContent = 'Unavailable';
    } else if (statusLabel) {
      statusLabel.textContent = 'Could not load more movies. Please retry.';
    }
  } finally {
    if (sequence === state.sequence) {
      state.loading = false;
      setLoading(false);
    }
  }
}

function setLoading(loading) {
  if (!loadMoreButton) return;
  loadMoreButton.disabled = loading;
  loadMoreButton.innerHTML = loading
    ? '<span class="spinner"></span><span>Loading…</span>'
    : '<span>Load more</span>';
}

function sortIndiaItems(items, sort) {
  const byName = (a, b) => String(a.name).localeCompare(String(b.name));
  const date = (item) => Date.parse(item.releaseDate || '') || (Number(item.year) || 0) * 10000;

  switch (sort) {
    case 'primary_release_date.desc':
      return [...items].sort((a, b) => date(b) - date(a) || byName(a, b));
    case 'vote_average.desc':
      return [...items].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0) || byName(a, b));
    case 'vote_count.desc':
      return [...items].sort((a, b) => Number(b.voteCount || 0) - Number(a.voteCount || 0) || byName(a, b));
    default:
      return [...items].sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0) || byName(a, b));
  }
}

function showSetup() {
  clear(grid);
  const filterBar = qs('.india-filter-bar');
  if (filterBar) filterBar.hidden = true;
  if (countLabel) countLabel.textContent = 'API setup needed';
  if (statusLabel) statusLabel.textContent = '';

  const wrap = el('section', 'india-config empty-state');
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.compass;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'Connect the Indian cinema catalog'));
  wrap.appendChild(el('p', '', 'This page uses TMDb for Indian-produced movie metadata and JustWatch availability for India. Add a TMDb API key to the server to turn it on.'));

  const steps = el('div', 'india-setup-steps');
  steps.appendChild(el('span', '', '1. Create a TMDb API key in your account settings.'));
  steps.appendChild(el('span', '', '2. Save it as TMDB_API_KEY in nova/.env (see .env.example).'));
  steps.appendChild(el('span', '', '3. Restart the NOVA server; the key stays server-side.'));
  wrap.appendChild(steps);

  const link = el('a', 'btn btn--primary btn--sm', 'Get a TMDb API key');
  link.href = 'https://www.themoviedb.org/settings/api';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  wrap.appendChild(link);
  grid.appendChild(wrap);
}

function showEmpty() {
  clear(grid);
  const wrap = el('div', 'empty-state');
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.film;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'No Indian movies match'));
  wrap.appendChild(el('p', '', 'Try another language, genre, year or search term.'));
  const button = el('button', 'btn btn--primary btn--sm', 'Clear filters');
  button.type = 'button';
  button.addEventListener('click', () => {
    state.language = '';
    state.genre = '';
    state.year = '';
    state.sort = 'popularity.desc';
    state.q = '';
    renderFilters();
    syncUrl();
    load(true);
  });
  wrap.appendChild(button);
  grid.appendChild(wrap);
}

function showError(message) {
  clear(grid);
  const wrap = el('div', 'empty-state');
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.info;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'Indian cinema is unavailable'));
  wrap.appendChild(el('p', '', message));
  const retry = el('button', 'btn btn--primary btn--sm', 'Retry');
  retry.type = 'button';
  retry.addEventListener('click', () => boot());
  wrap.appendChild(retry);
  grid.appendChild(wrap);
}
