/**
 * My List page: saved titles, library stats and recently viewed.
 */

import { initChrome, createPosterCard, createRow, toast } from '../components.js';
import { getList, clearList, getRecentlyViewed } from '../store.js';
import { qs, el, clear } from '../dom.js';
import { ICONS } from '../icons.js';

initChrome('my-list');

const statsHost = qs('#listStats');
const grid = qs('#listGrid');
const hint = qs('#listHint');
const clearButton = qs('#clearList');
const recentHost = qs('#recentRows');

let confirmTimer = null;
let confirmArmed = false;

render();

function render() {
  const list = getList().sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  renderStats(list);
  renderGrid(list);
  renderRecent();
}

function renderStats(list) {
  clear(statsHost);

  const movies = list.filter((item) => item.type === 'movie').length;
  const series = list.filter((item) => item.type === 'series').length;
  const rated = list.filter((item) => Number.isFinite(Number(item.rating)) && Number(item.rating) > 0);
  const average = rated.length
    ? (rated.reduce((sum, item) => sum + Number(item.rating), 0) / rated.length).toFixed(1)
    : '—';

  statsHost.appendChild(stat('Titles', list.length));
  statsHost.appendChild(stat('Films', movies));
  statsHost.appendChild(stat('Series', series));
  statsHost.appendChild(stat('Avg rating', average));
}

function stat(label, value) {
  const node = el('div', 'stat-pill');
  node.appendChild(el('b', '', String(value)));
  node.appendChild(el('span', '', label));
  return node;
}

function renderGrid(list) {
  clear(grid);

  if (list.length === 0) {
    showEmpty();
    if (clearButton) clearButton.style.display = 'none';
    if (hint) hint.textContent = 'Your list is empty.';
    return;
  }

  if (clearButton) clearButton.style.display = 'inline-flex';
  if (hint) hint.textContent = `${list.length} ${list.length === 1 ? 'title' : 'titles'} saved on this device.`;

  const fragment = document.createDocumentFragment();
  list.forEach((item) => fragment.appendChild(createPosterCard(item)));
  grid.appendChild(fragment);
}

function showEmpty() {
  const wrap = el('div', 'empty-state');
  wrap.style.gridColumn = '1 / -1';

  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.bookmark;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', 'Your list is waiting'));
  wrap.appendChild(
    el('p', '', 'Tap the + on any poster to save a film or series. Your list stays on this device.')
  );

  const browse = el('a', 'btn btn--primary btn--sm', 'Browse movies');
  browse.href = '/movies';
  wrap.appendChild(browse);

  const series = el('a', 'btn btn--outline btn--sm', 'Browse series');
  series.href = '/series';
  series.style.marginLeft = '8px';
  wrap.appendChild(series);

  grid.appendChild(wrap);
}

function renderRecent() {
  clear(recentHost);
  const recent = getRecentlyViewed(12);
  if (!recent.length) return;

  const row = createRow({ title: 'Recently Viewed', items: recent });
  if (row) recentHost.appendChild(row);
}

if (clearButton) {
  clearButton.addEventListener('click', () => {
    if (!confirmArmed) {
      confirmArmed = true;
      clearButton.textContent = 'Click again to confirm';
      clearButton.style.color = '#ff6b6b';
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(() => {
        confirmArmed = false;
        clearButton.textContent = 'Clear list';
        clearButton.style.color = '';
      }, 3500);
      return;
    }

    clearTimeout(confirmTimer);
    confirmArmed = false;
    clearButton.textContent = 'Clear list';
    clearButton.style.color = '';
    clearList();
    toast('Your list has been cleared.');
    render();
  });
}

window.addEventListener('nova:listchange', render);
window.addEventListener('nova:viewschange', renderRecent);
