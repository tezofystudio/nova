/**
 * Classics browse page: the curated public-domain catalog, filtered by
 * category, genre and text, and sorted locally (the catalog is small).
 */

import { initChrome, createPosterCard, refreshSavedButtons } from '../components.js';
import { getClassics } from '../api.js';
import { qs, el, clear, debounce } from '../dom.js';
import { ICONS } from '../icons.js';

initChrome('classics');

const grid = qs('#browseGrid');
const kindHost = qs('#kindChips');
const genreSelect = qs('#genreSelect');
const sortSelect = qs('#sortSelect');
const searchInput = qs('#classicSearch');
const countLabel = qs('#pageCount');
const statusLabel = qs('#browseStatus');

const SORTS = ['popular', 'year-desc', 'year-asc', 'title'];
const params = new URLSearchParams(window.location.search);

const state = {
  kind: params.get('kind') || '',
  genre: params.get('genre') || '',
  sort: SORTS.includes(params.get('sort')) ? params.get('sort') : 'popular',
  q: (params.get('q') || '').trim()
};

let catalog = [];
let kinds = [];
let genres = [];

showSkeletons(18);
load();

async function load() {
  try {
    const data = await getClassics();
    catalog = Array.isArray(data?.items) ? data.items : [];
    kinds = Array.isArray(data?.kinds) ? data.kinds : [];
    genres = Array.isArray(data?.genres) ? data.genres : [];

    if (!kinds.includes(state.kind)) state.kind = '';
    if (!genres.includes(state.genre)) state.genre = '';

    renderKindChips();
    renderGenreOptions();
    if (sortSelect) sortSelect.value = state.sort;
    if (searchInput) searchInput.value = state.q;
    render();
  } catch {
    showError();
    if (countLabel) countLabel.textContent = 'Unavailable';
  }
}

function renderKindChips() {
  if (!kindHost) return;
  clear(kindHost);

  const all = el('button', `chip${state.kind === '' ? ' is-active' : ''}`, 'All');
  all.type = 'button';
  all.addEventListener('click', () => select('kind', ''));
  kindHost.appendChild(all);

  kinds.forEach((kind) => {
    const chip = el('button', `chip${state.kind === kind ? ' is-active' : ''}`, kind);
    chip.type = 'button';
    chip.addEventListener('click', () => select('kind', kind));
    kindHost.appendChild(chip);
  });
}

function renderGenreOptions() {
  if (!genreSelect) return;
  clear(genreSelect);
  genreSelect.appendChild(new Option('All genres', ''));
  genres.forEach((genre) => genreSelect.appendChild(new Option(genre, genre)));
  genreSelect.value = state.genre;
}

function select(key, value) {
  if (state[key] === value) return;
  state[key] = value;
  syncUrl();
  if (key === 'kind') renderKindChips();
  render();
}

if (genreSelect) {
  genreSelect.addEventListener('change', () => select('genre', genreSelect.value));
}

if (sortSelect) {
  sortSelect.addEventListener('change', () => {
    state.sort = SORTS.includes(sortSelect.value) ? sortSelect.value : 'popular';
    syncUrl();
    render();
  });
}

if (searchInput) {
  searchInput.addEventListener('input', debounce(() => {
    state.q = searchInput.value.trim();
    syncUrl();
    render();
  }, 180));
}

function syncUrl() {
  const next = new URL(window.location.href);
  const set = (key, value) => {
    if (value) next.searchParams.set(key, value);
    else next.searchParams.delete(key);
  };
  set('kind', state.kind);
  set('genre', state.genre);
  set('q', state.q);
  set('sort', state.sort === 'popular' ? '' : state.sort);
  window.history.replaceState({}, '', next);
}

function showSkeletons(count = 12) {
  if (!grid) return;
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

function currentItems() {
  const query = state.q.toLowerCase();

  let items = catalog.filter((item) => {
    if (state.kind && item.kind !== state.kind) return false;
    if (state.genre && !(item.genres || []).includes(state.genre)) return false;
    if (query) {
      const haystack = `${item.name} ${item.year} ${(item.genres || []).join(' ')} ${item.kind} ${item.director} ${(item.people || []).join(' ')} ${item.description}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  const year = (item) => Number(item.year) || 0;
  const byName = (a, b) => a.name.localeCompare(b.name);
  const byQuery = (a, b) => Number(b.name.toLowerCase().includes(query)) - Number(a.name.toLowerCase().includes(query));

  switch (state.sort) {
    case 'year-desc':
      items = [...items].sort((a, b) => byQuery(a, b) || year(b) - year(a) || byName(a, b));
      break;
    case 'year-asc':
      items = [...items].sort((a, b) => byQuery(a, b) || year(a) - year(b) || byName(a, b));
      break;
    case 'title':
      items = [...items].sort((a, b) => byQuery(a, b) || byName(a, b));
      break;
    default:
      items = [...items].sort((a, b) => byQuery(a, b) || (b.downloads || 0) - (a.downloads || 0) || byName(a, b));
  }

  return items;
}

function render() {
  if (!grid) return;
  const items = currentItems();
  clear(grid);

  if (items.length === 0) {
    showEmpty();
    if (countLabel) countLabel.textContent = '0 films';
    if (statusLabel) statusLabel.textContent = '';
    return;
  }

  const fragment = document.createDocumentFragment();
  items.forEach((item) => fragment.appendChild(createPosterCard(item)));
  grid.appendChild(fragment);
  refreshSavedButtons();

  if (countLabel) {
    countLabel.textContent = `${items.length} ${items.length === 1 ? 'film' : 'films'}`;
  }
  if (statusLabel) {
    const filtered = items.length !== catalog.length;
    statusLabel.textContent = filtered
      ? `Showing ${items.length} of ${catalog.length} classics. All are in the public domain.`
      : 'Every film here is in the public domain. Press play and it starts streaming.';
  }
}

function showEmpty() {
  const wrap = el('div', 'empty-state');
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.film;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'No classics match'));
  wrap.appendChild(el('p', '', 'Try a different category or genre, or clear the search to see the whole collection.'));

  const button = el('button', 'btn btn--primary btn--sm', 'Clear filters');
  button.type = 'button';
  button.addEventListener('click', () => {
    state.kind = '';
    state.genre = '';
    state.q = '';
    if (genreSelect) genreSelect.value = '';
    if (searchInput) searchInput.value = '';
    renderKindChips();
    syncUrl();
    render();
  });
  wrap.appendChild(button);
  grid.appendChild(wrap);
}

function showError() {
  if (!grid) return;
  clear(grid);
  const wrap = el('div', 'empty-state');
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.info;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'The classics shelf is out of reach'));
  wrap.appendChild(el('p', '', 'We could not load the catalog. Check your connection and try again.'));

  const retry = el('button', 'btn btn--primary btn--sm', 'Retry');
  retry.type = 'button';
  retry.addEventListener('click', () => {
    showSkeletons(18);
    if (countLabel) countLabel.textContent = 'Loading titles…';
    load();
  });
  wrap.appendChild(retry);
  grid.appendChild(wrap);
}
