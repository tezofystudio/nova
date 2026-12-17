/** Global film and television browsing by ISO territory, media type, and language. */

import { initChrome, createPosterCard, refreshSavedButtons } from '../components.js';
import { getWorldConfig, getWorldFilters, getWorldCatalog } from '../api.js';
import { qs, el, clear, debounce } from '../dom.js';
import { ICONS } from '../icons.js';

initChrome('world');

const grid = qs('#worldGrid');
const countrySelect = qs('#worldCountry');
const mediaSelect = qs('#worldMedia');
const languageSelect = qs('#worldLanguage');
const genreSelect = qs('#worldGenre');
const yearSelect = qs('#worldYear');
const sortSelect = qs('#worldSort');
const searchInput = qs('#worldSearch');
const countLabel = qs('#worldCount');
const statusLabel = qs('#worldStatus');
const languageNote = qs('#worldLanguageNote');
const loadMoreWrap = qs('#worldLoadMoreWrap');
const loadMoreButton = qs('#worldLoadMore');

const SORTS = ['popularity.desc', 'primary_release_date.desc', 'vote_average.desc', 'vote_count.desc'];
const MEDIA_TYPES = ['all', 'movie', 'feature', 'short', 'series', 'program', 'miniseries', 'special', 'documentary', 'animation'];
const params = new URLSearchParams(window.location.search);

let countries = [];
let mediaTypes = [];
let genres = [];
let languageOptions = [];

const state = {
  country: params.get('country') || '',
  media: MEDIA_TYPES.includes(params.get('media')) ? params.get('media') : 'all',
  language: params.get('language') || '',
  genre: params.get('genre') || '',
  year: /^\d{4}$/.test(params.get('year') || '') ? params.get('year') : '',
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
    const config = await getWorldConfig();
    countries = Array.isArray(config?.countries) ? config.countries : [];
    mediaTypes = Array.isArray(config?.mediaTypes) ? config.mediaTypes : [];
    genres = Array.isArray(config?.genres) ? config.genres : [];
    if (state.country && !countries.some((country) => country.code === state.country)) state.country = '';
    if (!mediaTypes.some((type) => type.id === state.media)) state.media = 'all';

    renderCountryOptions();
    renderMediaOptions();
    await refreshFacetOptions();
    if (yearSelect) fillYearOptions();
    if (sortSelect) sortSelect.value = state.sort;
    if (searchInput) searchInput.value = state.q;
    const credit = qs('#worldAttribution p');
    if (credit) {
      credit.textContent = 'Countries and territories use ISO codes from Wikidata. After selecting a market, the language menu combines language-use and official-language records; title availability depends on source coverage. JustWatch links are country-specific searches. No copyrighted full-length video is hosted here.';
    }
    load(true);
  } catch {
    showError('Could not load the world country list. Please try again shortly.');
  }
}

function renderCountryOptions() {
  if (!countrySelect) return;
  clear(countrySelect);
  countrySelect.appendChild(new Option('All countries and territories', ''));
  countries.forEach((country) => {
    countrySelect.appendChild(new Option(`${country.name} (${country.code})`, country.code));
  });
  countrySelect.value = state.country;
}

function renderMediaOptions() {
  if (!mediaSelect) return;
  clear(mediaSelect);
  mediaTypes.forEach((type) => mediaSelect.appendChild(new Option(type.label, type.id)));
  mediaSelect.value = state.media;
}

function fillYearOptions() {
  clear(yearSelect);
  yearSelect.appendChild(new Option('All years', ''));
  const end = new Date().getFullYear() + 1;
  for (let year = end; year >= 1888; year -= 1) yearSelect.appendChild(new Option(String(year), String(year)));
  yearSelect.value = state.year;
}

async function refreshFacetOptions() {
  const filters = await getWorldFilters({ country: state.country, media: state.media });
  languageOptions = Array.isArray(filters?.languages) ? filters.languages : [];
  const filterGenres = Array.isArray(filters?.genres) ? filters.genres : genres;

  if (languageNote) {
    languageNote.textContent = state.country
      ? `${filters?.languageCount || languageOptions.length} languages recorded for this country/territory; title coverage varies by source.`
      : 'Choose a country or territory to load its language options. All-country browsing remains available without a language filter.';
  }

  if (languageSelect) {
    clear(languageSelect);
    languageSelect.appendChild(new Option(state.country ? 'All languages' : 'Choose a country first', ''));
    languageOptions.forEach((language) => {
      languageSelect.appendChild(new Option(language.label, language.id));
    });
    if (!languageOptions.some((language) => language.id === state.language)) state.language = '';
    languageSelect.value = state.language;
    languageSelect.disabled = !state.country;
  }

  if (genreSelect) {
    clear(genreSelect);
    genreSelect.appendChild(new Option('All genres', ''));
    filterGenres.forEach((genre) => genreSelect.appendChild(new Option(genre.label, genre.id)));
    if (!filterGenres.some((genre) => String(genre.id) === state.genre)) state.genre = '';
    genreSelect.value = state.genre;
  }
}

if (countrySelect) {
  countrySelect.addEventListener('change', async () => {
    state.country = countrySelect.value;
    state.language = '';
    state.genre = '';
    syncUrl();
    try {
      await refreshFacetOptions();
      load(true);
    } catch {
      showError('The selected market filters could not be loaded. Please retry.');
    }
  });
}

if (mediaSelect) {
  mediaSelect.addEventListener('change', async () => {
    state.media = mediaSelect.value;
    state.language = '';
    state.genre = '';
    syncUrl();
    try {
      await refreshFacetOptions();
      load(true);
    } catch {
      showError('Filters for this media type could not be loaded. Please retry.');
    }
  });
}

if (languageSelect) languageSelect.addEventListener('change', () => select('language', languageSelect.value));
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

function select(key, value) {
  state[key] = value;
  syncUrl();
  load(true);
}

function syncUrl() {
  const next = new URL(window.location.href);
  const set = (key, value) => {
    if (value) next.searchParams.set(key, value);
    else next.searchParams.delete(key);
  };
  set('country', state.country);
  set('media', state.media === 'all' ? '' : state.media);
  set('language', state.language);
  set('genre', state.genre);
  set('year', state.year);
  set('sort', state.sort === 'popularity.desc' ? '' : state.sort);
  set('q', state.q);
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
    state.items = [];
    state.totalResults = 0;
    state.hasMore = false;
    showSkeletons();
    if (loadMoreWrap) loadMoreWrap.style.display = 'none';
    if (countLabel) countLabel.textContent = 'Loading worldwide titles…';
    if (statusLabel) statusLabel.textContent = '';
  }

  const sequence = state.sequence;
  state.loading = true;
  setLoading(true);
  try {
    const data = await getWorldCatalog({
      country: state.country,
      media: state.media,
      language: state.language,
      genre: state.genre,
      year: state.year,
      q: state.q,
      sort: state.sort,
      page: state.page
    });
    if (sequence !== state.sequence) return;

    const items = Array.isArray(data?.items) ? data.items : [];
    state.items.push(...items);
    state.items = sortItems(state.items, state.sort);
    if (state.items.length) {
      clear(grid);
      const fragment = document.createDocumentFragment();
      state.items.forEach((item) => fragment.appendChild(createPosterCard(item)));
      grid.appendChild(fragment);
    } else if (state.page === 1) clear(grid);

    state.page = (Number(data?.page) || state.page) + 1;
    state.totalResults = Number(data?.totalResults) || 0;
    state.hasMore = Boolean(data?.hasMore) && state.page <= 500;

    if (!state.items.length) {
      if (state.hasMore && statusLabel) statusLabel.textContent = 'No matches on this page. Load more to continue.';
      else showEmpty();
    }

    if (countLabel) {
      countLabel.textContent = state.totalResults
        ? `${state.totalResults.toLocaleString()} titles`
        : `${state.items.length} ${state.items.length === 1 ? 'title' : 'titles'} loaded`;
    }
    if (statusLabel && state.items.length) {
      const market = state.country ? countries.find((country) => country.code === state.country)?.name : 'All countries and territories';
      const dataSource = data?.source === 'cinemeta' ? 'global Cinemeta catalog' : 'Wikidata country records';
      statusLabel.textContent = `${state.items.length} loaded · ${market || 'Global'} · ${dataSource} · ${countries.length} markets indexed.`;
    }
    if (loadMoreWrap) loadMoreWrap.style.display = state.hasMore ? 'flex' : 'none';
    refreshSavedButtons();
  } catch (error) {
    if (sequence !== state.sequence) return;
    if (state.page === 1) {
      showError(error?.message || 'World catalog could not be loaded. Please try again.');
      if (countLabel) countLabel.textContent = 'Unavailable';
    } else if (statusLabel) {
      statusLabel.textContent = 'Could not load more titles. Please retry.';
    }
  } finally {
    if (sequence === state.sequence) {
      state.loading = false;
      setLoading(false);
    }
  }
}

function sortItems(items, sort) {
  const date = (item) => Date.parse(item.releaseDate || '') || (Number(item.year) || 0) * 10000;
  const byName = (a, b) => String(a.name).localeCompare(String(b.name));
  if (sort === 'primary_release_date.desc') return [...items].sort((a, b) => date(b) - date(a) || byName(a, b));
  if (sort === 'vote_average.desc') return [...items].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0) || byName(a, b));
  if (sort === 'vote_count.desc') return [...items].sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0) || byName(a, b));
  return [...items].sort((a, b) => Number(b.popularity || 0) - Number(a.popularity || 0) || byName(a, b));
}

function setLoading(loading) {
  if (!loadMoreButton) return;
  loadMoreButton.disabled = loading;
  loadMoreButton.innerHTML = loading ? '<span class="spinner"></span><span>Loading…</span>' : '<span>Load more</span>';
}

function showEmpty() {
  clear(grid);
  const wrap = el('div', 'empty-state');
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.film;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'No titles match'));
  wrap.appendChild(el('p', '', 'Try another country, media type, language, genre or search term.'));
  grid.appendChild(wrap);
}

function showError(message) {
  clear(grid);
  const wrap = el('div', 'empty-state');
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.info;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'World catalog unavailable'));
  wrap.appendChild(el('p', '', message));
  const retry = el('button', 'btn btn--primary btn--sm', 'Retry');
  retry.type = 'button';
  retry.addEventListener('click', () => boot());
  wrap.appendChild(retry);
  grid.appendChild(wrap);
}
