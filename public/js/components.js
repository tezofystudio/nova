/**
 * Shared chrome and UI components: navigation, cards, rows, search,
 * trailer modal and toasts.
 */

import { ICONS } from './icons.js';
import {
  qs,
  qsa,
  el,
  clear,
  yearOf,
  matchScore,
  isClassic,
  isIndiaMovie,
  isWorldItem,
  posterUrl,
  backdropUrl,
  attachImage,
  titleHref,
  debounce,
  trailerSource
} from './dom.js';
import { isSaved, toggleSaved, recordView } from './store.js';
import { getCatalog, getClassics, getIndiaCatalog, getWorldCatalog } from './api.js';

let initialized = false;

const TRENDING = ['Dune', 'Oppenheimer', 'The Last of Us', 'Breaking Bad', 'Interstellar', 'Severance'];

/* --------------------------------------------------------------------------
   Chrome
   -------------------------------------------------------------------------- */

export function initChrome(active = 'home') {
  if (!initialized) {
    renderNav(active);
    renderFooter();
    renderMobileNav(active);
    renderSearchOverlay();
    renderTrailerModal();
    renderToastStack();
    bindChromeEvents();
    initialized = true;
  }
  setActiveNav(active);
  refreshSavedButtons();
}

function renderNav(active) {
  const host = document.getElementById('site-nav');
  if (!host) return;

  const solid = active !== 'home' ? ' is-solid' : '';
  host.innerHTML = `
    <nav class="site-nav${solid}" id="siteNav" aria-label="Primary">
      <a class="brand" href="/" aria-label="NOVA home">
        <img src="/assets/nova-mark.svg" alt="" width="28" height="28">
        <span class="brand-word">NOVA</span>
      </a>
      <div class="nav-links">
        <a href="/" data-nav="home">Home</a>
        <a href="/movies" data-nav="movies">Movies</a>
        <a href="/series" data-nav="series">Series</a>
        <a href="/india" data-nav="india">India</a>
        <a href="/world" data-nav="world">World</a>
        <a href="/classics" data-nav="classics">Classics</a>
        <a href="/my-list" data-nav="my-list">My List</a>
      </div>
      <div class="nav-right">
        <button class="nav-search" type="button" data-search-open aria-label="Search">
          ${ICONS.search}
          <span>Search</span>
          <kbd>/</kbd>
        </button>
        <button class="icon-btn" type="button" data-notifications aria-label="Notifications">
          ${ICONS.bell}
        </button>
        <div class="profile-wrap">
          <button class="profile-btn" type="button" data-profile-toggle aria-haspopup="true" aria-expanded="false" aria-label="Profile menu">
            <span class="avatar">A</span>
            ${ICONS.chevronDown}
          </button>
          <div class="profile-menu" data-profile-menu>
            <div class="who">
              <b>Alex Morgan</b>
              <small>Premium plan</small>
            </div>
            <a href="/my-list">${ICONS.bookmark}<span>My List</span></a>
            <button type="button" data-coming-soon>${ICONS.user}<span>Manage profile</span></button>
            <button type="button" data-coming-soon>${ICONS.sparkles}<span>Account settings</span></button>
          </div>
        </div>
      </div>
    </nav>
  `;
}

function setActiveNav(active) {
  qsa('[data-nav]').forEach((link) => {
    if (link.dataset.nav === active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  qsa('[data-mobile]').forEach((link) => {
    link.classList.toggle('is-active', link.dataset.mobile === active);
  });
}

function renderFooter() {
  const host = document.getElementById('site-footer');
  if (!host) return;

  host.innerHTML = `
    <footer class="site-footer">
      <div class="footer-grid">
        <div>
          <div class="footer-brand">
            <img src="/assets/nova-mark.svg" alt="" width="22" height="22">
            <span>NOVA</span>
          </div>
          <p style="max-width:280px;line-height:1.7;color:#6f6f7b;margin:0 0 14px">
            A cinematic discovery experience. Find your next obsession, build a list, and keep watching.
          </p>
          <span style="color:#4b4b55;font-size:10px;letter-spacing:.08em;text-transform:uppercase">
            Global catalog data by Wikidata · Metadata by Cinemeta and TMDb · Availability by JustWatch
          </span>
        </div>
        <div class="footer-col">
          <h4>Browse</h4>
          <a href="/">Home</a>
          <a href="/movies">Movies</a>
          <a href="/series">Series</a>
          <a href="/india">Indian Cinema</a>
          <a href="/world">World Cinema</a>
          <a href="/classics">Classics</a>
          <a href="/my-list">My List</a>
        </div>
        <div class="footer-col">
          <h4>Company</h4>
          <a href="#" data-coming-soon>About</a>
          <a href="#" data-coming-soon>Careers</a>
          <a href="#" data-coming-soon>Press</a>
          <a href="#" data-coming-soon>Partners</a>
        </div>
        <div class="footer-col">
          <h4>Support</h4>
          <a href="#" data-coming-soon>Help Center</a>
          <a href="#" data-coming-soon>Terms</a>
          <a href="#" data-coming-soon>Privacy</a>
          <a href="#" data-coming-soon>Contact</a>
        </div>
      </div>
      <div class="footer-bottom">
        <span>© <span data-year>2026</span> NOVA. A demo experience for learning.</span>
        <span>Classic films are public domain and stream from the Internet Archive. No other video is hosted here.</span>
      </div>
    </footer>
  `;

  const year = qs('[data-year]', host);
  if (year) year.textContent = String(new Date().getFullYear());
}

function renderMobileNav(active) {
  const host = document.getElementById('mobile-nav');
  if (!host) return;

  host.innerHTML = `
    <nav class="mobile-nav" aria-label="Mobile">
      <a href="/" data-mobile="home">${ICONS.home}<span>Home</span></a>
      <button type="button" data-search-open>${ICONS.search}<span>Search</span></button>
      <a href="/movies" data-mobile="movies">${ICONS.film}<span>Movies</span></a>
      <a href="/series" data-mobile="series">${ICONS.tv}<span>Series</span></a>
      <a href="/india" data-mobile="india">${ICONS.compass}<span>India</span></a>
      <a href="/world" data-mobile="world">${ICONS.layers}<span>World</span></a>
      <a href="/classics" data-mobile="classics">${ICONS.sparkles}<span>Classics</span></a>
      <a href="/my-list" data-mobile="my-list">${ICONS.bookmark}<span>My List</span></a>
    </nav>
  `;
  setActiveNav(active);
}

function renderToastStack() {
  if (qs('.toast-stack')) return;
  const stack = el('div', 'toast-stack');
  stack.setAttribute('aria-live', 'polite');
  document.body.appendChild(stack);
}

function bindChromeEvents() {
  const nav = qs('#siteNav');

  const onScroll = () => {
    if (!nav) return;
    nav.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  document.addEventListener('click', (event) => {
    const profileButton = event.target.closest('[data-profile-toggle]');
    const profileMenu = qs('[data-profile-menu]');

    if (profileButton) {
      const open = !profileMenu?.classList.contains('is-open');
      profileMenu?.classList.toggle('is-open', open);
      profileButton.setAttribute('aria-expanded', String(open));
      return;
    }

    if (profileMenu?.classList.contains('is-open') && !event.target.closest('.profile-wrap')) {
      profileMenu.classList.remove('is-open');
      qs('[data-profile-toggle]')?.setAttribute('aria-expanded', 'false');
    }

    const comingSoon = event.target.closest('[data-coming-soon]');
    if (comingSoon) {
      event.preventDefault();
      toast('This section is part of the demo shell.');
    }

    const notification = event.target.closest('[data-notifications]');
    if (notification) toast('You are all caught up. No new notifications.');

    const saveButton = event.target.closest('[data-save-id]');
    if (saveButton) {
      event.preventDefault();
      event.stopPropagation();
      const item = {
        id: saveButton.dataset.saveId,
        type: saveButton.dataset.saveType,
        source: saveButton.dataset.source || '',
        originalLanguage: saveButton.dataset.language || '',
        languageId: saveButton.dataset.languageId || '',
        countryCode: saveButton.dataset.country || '',
        mediaType: saveButton.dataset.mediaType || '',
        name: saveButton.dataset.title || 'Untitled',
        poster: saveButton.dataset.poster || '',
        background: saveButton.dataset.background || '',
        year: saveButton.dataset.year || '',
        rating: saveButton.dataset.rating ? Number(saveButton.dataset.rating) : null,
        genres: (saveButton.dataset.genres || '').split('|').filter(Boolean),
        trailer: saveButton.dataset.trailer || ''
      };
      const added = toggleSaved(item);
      toast(added ? `${item.name} added to My List.` : `${item.name} removed from My List.`);
      refreshSavedButtons();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeSearch();
      closeTrailer();
      qs('[data-profile-menu]')?.classList.remove('is-open');
    }
  });

  window.addEventListener('nova:listchange', refreshSavedButtons);
}

/* --------------------------------------------------------------------------
   Cards
   -------------------------------------------------------------------------- */

function cardDataAttributes(item) {
  return [
    `data-save-id="${escapeAttr(item.id)}"`,
    `data-save-type="${item.type === 'series' ? 'series' : 'movie'}"`,
    `data-title="${escapeAttr(item.name)}"`,
    `data-poster="${escapeAttr(item.poster || '')}"`,
    `data-background="${escapeAttr(item.background || '')}"`,
    `data-year="${escapeAttr(yearOf(item))}"`,
    `data-rating="${item.rating ?? item.imdbRating ?? ''}"`,
    `data-genres="${escapeAttr((item.genres || item.genre || []).join('|'))}"`,
    `data-trailer="${escapeAttr(trailerSource(item))}"`,
    'aria-pressed="false"'
  ].join(' ');
}

function escapeAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function applySaveState(button, id, type, name) {
  const saved = isSaved(id, type);
  button.classList.toggle('is-saved', saved);
  button.setAttribute('aria-pressed', String(saved));
  button.setAttribute('aria-label', saved ? `Remove ${name} from My List` : `Add ${name} to My List`);
  button.innerHTML = saved ? ICONS.check : ICONS.plus;
}

export function refreshSavedButtons() {
  qsa('[data-save-id]').forEach((button) => {
    applySaveState(button, button.dataset.saveId, button.dataset.saveType, button.dataset.title || 'title');
  });
}

export function createLandscapeCard(raw, { rank = 0 } = {}) {
  const item = {
    ...raw,
    type: raw.type === 'series' ? 'series' : 'movie',
    id: raw.id || raw.imdb_id
  };
  const rating = Number(item.rating ?? item.imdbRating);
  const genres = item.genres || item.genre || [];
  const progress = Number(item.progress || 0);
  const trailer = trailerSource(item);
  const classic = isClassic(item);
  const india = isIndiaMovie(item);

  const article = el('article', 'card');
  article.dataset.id = item.id;

  const media = el('div', 'card-media');
  attachImage(media, {
    src: backdropUrl(item, 'small') || posterUrl(item, 'medium'),
    alt: `${item.name} artwork`,
    title: item.name
  });

  media.appendChild(el('div', 'card-shade'));

  const top = el('div', 'card-top');
  const badge = el('span', `badge${classic ? ' badge--free' : india ? ' badge--india' : ''}`, classic ? 'FREE' : india ? 'INDIA' : item.type === 'series' ? 'SERIES' : 'FILM');
  const save = el('button', 'card-add');
  save.type = 'button';
  save.dataset.saveId = item.id;
  save.dataset.saveType = item.type;
  save.dataset.source = item.source || '';
  save.dataset.language = item.originalLanguage || '';
  save.dataset.languageId = item.languageId || '';
  save.dataset.country = item.countryCode || '';
  save.dataset.mediaType = item.mediaType || '';
  save.dataset.title = item.name;
  save.dataset.poster = item.poster || '';
  save.dataset.background = item.background || '';
  save.dataset.year = yearOf(item);
  save.dataset.rating = Number.isFinite(rating) ? String(rating) : '';
  save.dataset.genres = genres.join('|');
  save.dataset.trailer = trailer;
  applySaveState(save, item.id, item.type, item.name);
  top.append(badge, save);

  const hit = el('a', 'card-hit');
  hit.href = titleHref(item);
  hit.setAttribute('aria-label', `View ${item.name}`);

  const body = el('div', 'card-body');
  const actions = el('div', 'card-actions');

  if (classic) {
    const play = el('a', 'round-btn round-btn--solid');
    play.href = titleHref(item);
    play.innerHTML = ICONS.play;
    play.setAttribute('aria-label', `Watch ${item.name}`);
    actions.appendChild(play);
  } else if (trailer) {
    const play = el('button', 'round-btn round-btn--solid');
    play.type = 'button';
    play.innerHTML = ICONS.play;
    play.setAttribute('aria-label', `Play trailer for ${item.name}`);
    play.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      openTrailer(item);
    });
    actions.appendChild(play);
  }

  const info = el('a', 'round-btn');
  info.href = titleHref(item);
  info.innerHTML = ICONS.info;
  info.setAttribute('aria-label', `More information about ${item.name}`);
  actions.appendChild(info);

  const title = el('h3', 'card-title', item.name);
  const meta = el('div', 'card-meta');
  if (classic) {
    meta.appendChild(el('span', 'badge badge--free', 'Public domain'));
  } else if (india) {
    meta.appendChild(el('span', 'badge badge--india', 'Indian cinema'));
  } else {
    meta.appendChild(el('span', 'match', `${matchScore(item.id)}% Match`));
  }
  meta.appendChild(el('span', 'dot'));
  meta.appendChild(el('span', '', yearOf(item) || '—'));
  if (Number.isFinite(rating)) {
    meta.appendChild(el('span', 'dot'));
    meta.appendChild(el('span', 'rating-inline', `★ ${rating.toFixed(1)}`));
  }

  const genreLine = el('div', 'card-genres', genres.slice(0, 3).join(' · '));
  body.append(actions, title, meta, genreLine);

  media.append(hit, top, body);

  if (progress > 0) {
    const bar = el('div', 'card-progress');
    const fill = el('span');
    fill.style.width = `${Math.min(progress, 95)}%`;
    bar.appendChild(fill);
    media.appendChild(bar);
  }

  article.appendChild(media);

  if (rank > 0) {
    const wrapper = el('div', 'rank-item');
    wrapper.appendChild(el('span', 'rank-num', String(rank)));
    wrapper.appendChild(article);
    return wrapper;
  }

  return article;
}

export function createPosterCard(raw, { hideInfo = false } = {}) {
  const item = {
    ...raw,
    type: raw.type === 'series' ? 'series' : 'movie',
    id: raw.id || raw.imdb_id
  };
  const rating = Number(item.rating ?? item.imdbRating);
  const genres = item.genres || item.genre || [];
  const trailer = trailerSource(item);
  const classic = isClassic(item);
  const india = isIndiaMovie(item);
  const world = isWorldItem(item);

  const article = el('article', 'poster-card');
  const media = el('div', 'poster-media');

  attachImage(media, {
    src: posterUrl(item, 'medium'),
    alt: `${item.name} poster`,
    title: item.name
  });

  if (classic) {
    const badge = el('span', 'poster-badge poster-badge--free');
    badge.innerHTML = `${ICONS.play}<span>FREE</span>`;
    media.appendChild(badge);
  } else if (Number.isFinite(rating)) {
    const badge = el('span', 'poster-badge');
    badge.innerHTML = `${ICONS.star}<span>${rating.toFixed(1)}</span>`;
    media.appendChild(badge);
  }

  const save = el('button', 'poster-add');
  save.type = 'button';
  save.dataset.saveId = item.id;
  save.dataset.saveType = item.type;
  save.dataset.source = item.source || '';
  save.dataset.language = item.originalLanguage || '';
  save.dataset.languageId = item.languageId || '';
  save.dataset.country = item.countryCode || '';
  save.dataset.mediaType = item.mediaType || '';
  save.dataset.title = item.name;
  save.dataset.poster = item.poster || '';
  save.dataset.background = item.background || '';
  save.dataset.year = yearOf(item);
  save.dataset.rating = Number.isFinite(rating) ? String(rating) : '';
  save.dataset.genres = genres.join('|');
  save.dataset.trailer = trailer;
  applySaveState(save, item.id, item.type, item.name);
  media.appendChild(save);

  const hover = el('div', 'poster-hover');
  const hoverRow = el('div', 'card-actions');
  hoverRow.style.marginBottom = '0';

  if (classic) {
    const play = el('a', 'round-btn round-btn--solid');
    play.href = titleHref(item);
    play.innerHTML = ICONS.play;
    play.setAttribute('aria-label', `Watch ${item.name}`);
    hoverRow.appendChild(play);
  } else if (trailer) {
    const play = el('button', 'round-btn round-btn--solid');
    play.type = 'button';
    play.innerHTML = ICONS.play;
    play.setAttribute('aria-label', `Play trailer for ${item.name}`);
    play.addEventListener('click', (event) => {
      event.preventDefault();
      openTrailer(item);
    });
    hoverRow.appendChild(play);
  }

  if (!hideInfo) {
    const info = el('a', 'round-btn');
    info.href = titleHref(item);
    info.innerHTML = ICONS.info;
    info.setAttribute('aria-label', `More information about ${item.name}`);
    hoverRow.appendChild(info);
  }

  hover.appendChild(hoverRow);

  const hit = el('a', 'poster-hit');
  hit.href = titleHref(item);
  hit.setAttribute('aria-label', `View ${item.name}`);

  media.append(hit, hover);

  const infoBlock = el('div', 'poster-info');
  infoBlock.appendChild(el('h3', 'poster-title', item.name));

  const sub = el('p', 'poster-sub');
  sub.appendChild(el('span', '', yearOf(item) || '—'));
  sub.appendChild(el('span', 'dot'));
  const tag = el('span', 'type-tag', classic ? (item.kind || 'Classic') : india ? (item.originalLanguage || 'India').toUpperCase() : world ? (item.originalLanguage || item.mediaType || 'World') : item.type === 'series' ? 'Series' : 'Film');
  sub.appendChild(tag);
  infoBlock.appendChild(sub);

  article.append(media, infoBlock);
  return article;
}

/* --------------------------------------------------------------------------
   Rows
   -------------------------------------------------------------------------- */

export function createRow({ title, subtitle = '', items = [], href = '', ranked = false, limit = 0, render = createLandscapeCard, posters = false }) {
  if (!Array.isArray(items) || items.length === 0) return null;

  const shown = limit > 0 ? items.slice(0, limit) : items;
  const section = el('section', 'row');

  const head = el('div', 'row-head');
  const heading = el('h2');
  heading.appendChild(el('span', 'accent'));
  heading.appendChild(document.createTextNode(title));

  if (subtitle) {
    const sub = el('span', '', subtitle);
    sub.style.cssText = 'font-size:11px;color:#6f6f7b;font-weight:400;letter-spacing:0';
    heading.appendChild(sub);
  }

  head.appendChild(heading);

  if (href) {
    const link = el('a', 'row-link');
    link.href = href;
    link.innerHTML = `Explore all ${ICONS.chevronRight}`;
    head.appendChild(link);
  }

  const shell = el('div', 'row-shell');
  const prev = el('button', 'row-arrow row-arrow--prev');
  prev.type = 'button';
  prev.innerHTML = ICONS.chevronLeft;
  prev.setAttribute('aria-label', 'Scroll left');

  const track = el('div', `row-track${posters ? ' row-track--posters' : ''}`);
  shown.forEach((item, index) => {
    track.appendChild(render(item, { rank: ranked ? index + 1 : 0 }));
  });

  const next = el('button', 'row-arrow row-arrow--next');
  next.type = 'button';
  next.innerHTML = ICONS.chevronRight;
  next.setAttribute('aria-label', 'Scroll right');

  shell.append(prev, track, next);
  section.append(head, shell);

  const update = () => {
    const max = track.scrollWidth - track.clientWidth;
    prev.disabled = track.scrollLeft <= 6;
    next.disabled = track.scrollLeft >= max - 6 || max <= 4;
  };

  prev.addEventListener('click', () => track.scrollBy({ left: -track.clientWidth * 0.86, behavior: 'smooth' }));
  next.addEventListener('click', () => track.scrollBy({ left: track.clientWidth * 0.86, behavior: 'smooth' }));
  track.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  requestAnimationFrame(update);

  return section;
}

export function createRowSkeleton(title) {
  const section = el('section', 'row');
  const head = el('div', 'row-head');
  const heading = el('h2');
  heading.appendChild(el('span', 'accent'));
  heading.appendChild(document.createTextNode(title));
  head.appendChild(heading);

  const track = el('div', 'sk-row');
  for (let i = 0; i < 6; i += 1) {
    track.appendChild(el('div', 'sk sk-card'));
  }

  section.append(head, track);
  return section;
}

export async function loadRow(container, config) {
  const placeholder = createRowSkeleton(config.title);
  container.appendChild(placeholder);

  try {
    let items = [];
    if (config.classics) {
      const data = await getClassics();
      items = [...(data?.items || [])].sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
    } else if (config.india) {
      const data = await getIndiaCatalog({ page: 1, sort: 'popularity.desc' });
      items = data?.items || [];
    } else if (config.world) {
      const data = await getWorldCatalog({ media: 'all', page: 1, sort: 'popularity.desc' });
      items = data?.items || [];
    } else {
      items = await getCatalog({
        type: config.type || 'movie',
        catalog: config.catalog || 'top',
        genre: config.genre || ''
      });
    }

    if (config.genre && !config.classics) {
      const target = config.genre.toLowerCase();
      const exact = items.filter((item) =>
        (item.genres || item.genre || []).some((genre) => String(genre).toLowerCase() === target)
      );
      if (exact.length >= 6) items = exact;
    }

    if (config.sortByRating) {
      items = items
        .filter((item) => Number(item.imdbRating) > 0)
        .sort((a, b) => Number(b.imdbRating) - Number(a.imdbRating));
    }

    const row = createRow({ ...config, items });
    if (row) placeholder.replaceWith(row);
    else placeholder.remove();
  } catch {
    placeholder.remove();
  }
}

/* --------------------------------------------------------------------------
   Search
   -------------------------------------------------------------------------- */

function renderSearchOverlay() {
  if (qs('#searchOverlay')) return;

  const overlay = el('div', 'search-overlay');
  overlay.id = 'searchOverlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Search NOVA');
  overlay.setAttribute('aria-hidden', 'true');

  overlay.innerHTML = `
    <div class="search-inner">
      <div class="search-top">
        ${ICONS.search}
        <input class="search-input" id="searchInput" type="search" placeholder="Search movies, series, people..."
          autocomplete="off" spellcheck="false" aria-label="Search movies and series">
        <button class="search-close" type="button" data-search-close aria-label="Close search">
          ${ICONS.close}
        </button>
      </div>
      <div class="search-hint">
        <span>Press <kbd>Esc</kbd> to close</span>
        <span>Search by title, year or keyword</span>
        <span><kbd>⌘</kbd> + <kbd>K</kbd> from anywhere</span>
      </div>
      <div id="searchBody"></div>
    </div>
  `;

  document.body.appendChild(overlay);

  qs('[data-search-close]', overlay).addEventListener('click', closeSearch);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closeSearch();
  });

  const input = qs('#searchInput', overlay);
  input.addEventListener('input', debounce(() => runSearch(input.value), 300));

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      runSearch(input.value);
    }
  });

  renderSearchIdle();

  qsa('[data-search-open]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      openSearch();
    });
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

    if ((event.key === '/' && !typing) || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k')) {
      event.preventDefault();
      openSearch();
    }
  });
}

export function openSearch(initialQuery = '') {
  const overlay = qs('#searchOverlay');
  const input = qs('#searchInput');
  if (!overlay || !input) return;

  overlay.classList.add('is-open');
  overlay.setAttribute('aria-hidden', 'false');
  document.body.classList.add('no-scroll');

  if (initialQuery) input.value = initialQuery;
  setTimeout(() => input.focus(), 60);
}

export function closeSearch() {
  const overlay = qs('#searchOverlay');
  if (!overlay || !overlay.classList.contains('is-open')) return;

  overlay.classList.remove('is-open');
  overlay.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('no-scroll');
}

function renderSearchIdle() {
  const host = qs('#searchBody');
  if (!host) return;

  clear(host);
  const title = el('div', 'search-section-title', 'Trending searches');
  const chips = el('div', 'search-chips');

  TRENDING.forEach((term) => {
    const chip = el('button', 'search-chip', term);
    chip.type = 'button';
    chip.addEventListener('click', () => {
      const input = qs('#searchInput');
      if (input) input.value = term;
      runSearch(term);
    });
    chips.appendChild(chip);
  });

  host.append(title, chips);
}

function renderSearchLoading() {
  const host = qs('#searchBody');
  if (!host) return;
  clear(host);
  const title = el('div', 'search-section-title', 'Searching…');
  const grid = el('div', 'search-grid');
  for (let i = 0; i < 8; i += 1) {
    const card = el('div');
    const sk = el('div', 'sk sk-poster');
    card.appendChild(sk);
    grid.appendChild(card);
  }
  host.append(title, grid);
}

let searchSequence = 0;

async function runSearch(rawQuery) {
  const query = String(rawQuery || '').trim();
  if (!query) {
    renderSearchIdle();
    return;
  }

  const sequence = ++searchSequence;
  renderSearchLoading();

  try {
    const [movies, series] = await Promise.all([
      getCatalog({ type: 'movie', search: query }),
      getCatalog({ type: 'series', search: query })
    ]);

    if (sequence !== searchSequence) return;

    const seen = new Set();
    const results = [];

    [...movies.map((item) => ({ ...item, type: 'movie' })), ...series.map((item) => ({ ...item, type: 'series' }))]
      .forEach((item) => {
        const id = item.id || item.imdb_id;
        const key = `${item.type}:${id}`;
        if (!id || seen.has(key)) return;
        seen.add(key);
        results.push(item);
      });

    renderSearchResults(query, results);
  } catch {
    if (sequence !== searchSequence) return;
    const host = qs('#searchBody');
    if (!host) return;
    clear(host);
    host.appendChild(el('div', 'search-status', 'Search is unavailable right now. Please try again.'));
  }
}

function renderSearchResults(query, results) {
  const host = qs('#searchBody');
  if (!host) return;

  clear(host);

  if (results.length === 0) {
    const empty = el('div', 'search-status');
    empty.textContent = `No matches for “${query}”. Try another title or check the spelling.`;
    host.appendChild(empty);
    return;
  }

  const title = el('div', 'search-section-title');
  title.appendChild(el('span', '', `Results for “${query}”`));
  title.appendChild(el('span', '', `${results.length} titles`));

  const grid = el('div', 'search-grid');
  results.slice(0, 18).forEach((item) => grid.appendChild(createPosterCard(item)));

  host.append(title, grid);
}

/* --------------------------------------------------------------------------
   Trailer modal
   -------------------------------------------------------------------------- */

function renderTrailerModal() {
  if (qs('#trailerModal')) return;

  const modal = el('div', 'modal');
  modal.id = 'trailerModal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Trailer');
  modal.innerHTML = `
    <div class="modal-shell">
      <button class="modal-close" type="button" data-trailer-close aria-label="Close trailer">
        ${ICONS.close}
      </button>
      <div class="modal-frame">
        <iframe id="trailerFrame" title="Movie trailer" allow="autoplay; encrypted-media; picture-in-picture"
          allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
      </div>
      <div class="modal-caption">
        <div><b id="trailerTitle">Trailer</b><br><span>Official trailer</span></div>
        <a id="trailerLink" href="https://www.youtube.com" target="_blank" rel="noopener">Open on YouTube ${ICONS.arrowRight}</a>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  qs('[data-trailer-close]', modal).addEventListener('click', closeTrailer);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) closeTrailer();
  });
}

export function openTrailer(item) {
  const modal = qs('#trailerModal');
  const frame = qs('#trailerFrame');
  const title = qs('#trailerTitle');
  const link = qs('#trailerLink');

  if (!modal || !frame) return;

  const id = trailerSource(item);
  if (!id) {
    toast(`No trailer is available for ${item.name || 'this title'}.`, { warn: true });
    return;
  }

  frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  if (title) title.textContent = item.name || 'Trailer';
  if (link) link.href = `https://www.youtube.com/watch?v=${id}`;

  modal.classList.add('is-open');
  document.body.classList.add('no-scroll');
  qs('[data-trailer-close]', modal)?.focus();
  recordView(item, 8);
}

export function closeTrailer() {
  const modal = qs('#trailerModal');
  const frame = qs('#trailerFrame');
  if (!modal || !modal.classList.contains('is-open')) return;

  modal.classList.remove('is-open');
  document.body.classList.remove('no-scroll');
  if (frame) frame.src = '';
}

/* --------------------------------------------------------------------------
   Toast
   -------------------------------------------------------------------------- */

export function toast(message, { warn = false, duration = 2800 } = {}) {
  const stack = qs('.toast-stack') || (() => {
    const node = el('div', 'toast-stack');
    document.body.appendChild(node);
    return node;
  })();

  const node = el('div', `toast${warn ? ' is-warn' : ''}`);
  const tick = el('span', 'tick');
  tick.innerHTML = warn ? ICONS.info : ICONS.check;
  node.append(tick, el('span', '', message));
  stack.appendChild(node);

  requestAnimationFrame(() => node.classList.add('is-visible'));

  setTimeout(() => {
    node.classList.remove('is-visible');
    setTimeout(() => node.remove(), 300);
  }, duration);
}
