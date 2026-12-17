/**
 * Shared browse page for Movies and Series.
 * Sorting and genre filters are reflected in the URL for shareable views.
 */

import { initChrome, createPosterCard, refreshSavedButtons } from '../components.js';
import { getCatalog } from '../api.js';
import { qs, el, clear } from '../dom.js';
import { ICONS } from '../icons.js';

const MOVIE_GENRES = [
  'Action', 'Adventure', 'Animation', 'Biography', 'Comedy', 'Crime', 'Documentary', 'Drama',
  'Family', 'Fantasy', 'History', 'Horror', 'Mystery', 'Romance', 'Sci-Fi', 'Sport', 'Thriller',
  'War', 'Western'
];

const SERIES_GENRES = [
  ...MOVIE_GENRES, 'Reality-TV', 'Talk-Show', 'Game-Show'
];

const type = document.body.dataset.type === 'series' ? 'series' : 'movie';
const genres = type === 'series' ? SERIES_GENRES : MOVIE_GENRES;

initChrome(type === 'series' ? 'series' : 'movies');

const grid = qs('#browseGrid');
const genreHost = qs('#genreChips');
const sortSelect = qs('#sortSelect');
const countLabel = qs('#pageCount');
const statusLabel = qs('#browseStatus');
const loadMoreWrap = qs('#loadMoreWrap');
const loadMoreBtn = qs('#loadMoreBtn');

const params = new URLSearchParams(window.location.search);
const initialSort = normalizeSort(params.get('sort'));
const initialGenre = genres.includes(params.get('genre')) ? params.get('genre') : '';

const state = {
  genre: initialGenre,
  sort: initialSort,
  skip: 0,
  items: [],
  loading: false,
  done: false,
  sequence: 0
};

renderGenreChips();
if (sortSelect) sortSelect.value = state.sort;
load(true);

function normalizeSort(value) {
  if (value === 'year' || value === 'newest') return 'year';
  if (value === 'rating' || value === 'imdbRating') return 'imdbRating';
  return 'top';
}

function renderGenreChips() {
  if (!genreHost) return;
  clear(genreHost);

  const all = el('button', `chip${state.genre === '' ? ' is-active' : ''}`, 'All');
  all.type = 'button';
  all.addEventListener('click', () => selectGenre(''));
  genreHost.appendChild(all);

  genres.forEach((genre) => {
    const chip = el('button', `chip${state.genre === genre ? ' is-active' : ''}`, genre);
    chip.type = 'button';
    chip.addEventListener('click', () => selectGenre(genre));
    genreHost.appendChild(chip);
  });
}

function selectGenre(genre) {
  if (state.genre === genre) return;
  state.genre = genre;
  renderGenreChips();
  syncUrl();
  load(true);
}

if (sortSelect) {
  sortSelect.addEventListener('change', () => {
    state.sort = normalizeSort(sortSelect.value);
    syncUrl();
    load(true);
  });
}

function syncUrl() {
  const next = new URL(window.location.href);
  if (state.genre) next.searchParams.set('genre', state.genre);
  else next.searchParams.delete('genre');

  if (state.sort !== 'top') next.searchParams.set('sort', state.sort);
  else next.searchParams.delete('sort');

  window.history.replaceState({}, '', next);
}

function showSkeletons(count = 12) {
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

function showEmpty() {
  clear(grid);
  const wrap = el('div', 'empty-state');
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.film;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'No titles found'));
  wrap.appendChild(el('p', '', 'Try a different genre, or clear the filters to browse the full catalog.'));

  const button = el('button', 'btn btn--primary btn--sm', 'Clear filters');
  button.type = 'button';
  button.addEventListener('click', () => {
    state.genre = '';
    state.sort = 'top';
    if (sortSelect) sortSelect.value = 'top';
    renderGenreChips();
    syncUrl();
    load(true);
  });
  wrap.appendChild(button);
  grid.appendChild(wrap);
}

function showError() {
  clear(grid);
  const wrap = el('div', 'empty-state');
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.info;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'The catalog is taking a break'));
  wrap.appendChild(el('p', '', 'We could not reach the metadata service. Check your connection and try again.'));

  const retry = el('button', 'btn btn--primary btn--sm', 'Retry');
  retry.type = 'button';
  retry.addEventListener('click', () => load(true));
  wrap.appendChild(retry);
  grid.appendChild(wrap);
}

async function load(reset) {
  if (state.loading) return;

  state.loading = true;
  const sequence = ++state.sequence;

  if (reset) {
    state.skip = 0;
    state.items = [];
    state.done = false;
    showSkeletons();
    if (loadMoreWrap) loadMoreWrap.style.display = 'none';
    if (countLabel) countLabel.textContent = 'Loading titles…';
    if (statusLabel) statusLabel.textContent = '';
  }

  setButtonLoading(true);

  try {
    const rawItems = await getCatalog({
      type,
      catalog: state.sort === 'imdbRating' ? 'top' : state.sort,
      genre: state.genre,
      skip: state.skip
    });

    let items = rawItems;

    if (state.genre) {
      const target = state.genre.toLowerCase();
      const exact = rawItems.filter((item) =>
        (item.genres || item.genre || []).some((genre) => String(genre).toLowerCase() === target)
      );
      if (exact.length > 0) items = exact;
    }

    if (state.sort === 'imdbRating') {
      items = [...items].sort((a, b) => Number(b.imdbRating || 0) - Number(a.imdbRating || 0));
    }

    if (sequence !== state.sequence) return;

    if (reset) clear(grid);

    if (reset && (rawItems.length === 0 || items.length === 0)) {
      state.done = true;
      showEmpty();
      if (countLabel) countLabel.textContent = '0 titles';
      if (statusLabel) statusLabel.textContent = '';
      return;
    }

    const fragment = document.createDocumentFragment();
    items.forEach((item) => {
      fragment.appendChild(createPosterCard({ ...item, type }));
    });
    grid.appendChild(fragment);

    state.items.push(...items);
    state.skip += rawItems.length;
    state.done = rawItems.length < 40 || state.skip >= 300;

    refreshSavedButtons();

    if (countLabel) {
      countLabel.textContent = `${state.items.length} ${state.items.length === 1 ? 'title' : 'titles'}`;
    }
    if (statusLabel) {
      statusLabel.textContent = state.done
        ? 'You have reached the end of this collection.'
        : 'Scroll for more titles.';
    }

    if (loadMoreWrap) {
      loadMoreWrap.style.display = state.done ? 'none' : 'flex';
    }
  } catch {
    if (sequence !== state.sequence) return;
    if (reset) {
      showError();
      if (countLabel) countLabel.textContent = 'Unavailable';
    }
  } finally {
    if (sequence === state.sequence) {
      state.loading = false;
      setButtonLoading(false);
    }
  }
}

function setButtonLoading(loading) {
  if (!loadMoreBtn) return;
  loadMoreBtn.disabled = loading;
  loadMoreBtn.innerHTML = loading
    ? '<span class="spinner"></span><span>Loading</span>'
    : '<span>Load more</span>';
}

if (loadMoreBtn) {
  loadMoreBtn.addEventListener('click', () => {
    if (!state.loading && !state.done) load(false);
  });
}

if (loadMoreWrap && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting) && !state.loading && !state.done && state.items.length > 0) {
        load(false);
      }
    },
    { rootMargin: '400px 0px' }
  );
  observer.observe(loadMoreWrap);
}
