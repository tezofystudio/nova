/**
 * Home page: cinematic billboard, continue watching and curated catalog rows.
 */

import { initChrome, createRow, createPosterCard, loadRow, openTrailer } from '../components.js';
import { getCatalog } from '../api.js';
import { getContinueWatching } from '../store.js';
import {
  qs,
  el,
  clear,
  yearOf,
  formatRuntime,
  matchScore,
  backdropUrl,
  logoUrl,
  trailerSource,
  titleHref
} from '../dom.js';
import { ICONS } from '../icons.js';

initChrome('home');

const hero = qs('#hero');
const slidesHost = qs('#heroSlides');
const dotsHost = qs('#heroDots');
const progress = qs('#heroProgress');
const rowsHost = qs('#rows');

let featured = [];
let current = 0;
let timer = null;
let paused = false;

const ROWS = [
  { title: 'Top 10 Movies Today', type: 'movie', catalog: 'top', ranked: true, limit: 10, href: '/movies' },
  {
    title: 'Classics — Free to Watch',
    subtitle: 'Public domain · Internet Archive',
    classics: true,
    posters: true,
    render: createPosterCard,
    limit: 20,
    href: '/classics'
  },
  {
    title: 'Indian Cinema',
    subtitle: 'Indian-language films · Legal options',
    india: true,
    posters: true,
    render: createPosterCard,
    limit: 20,
    href: '/india'
  },
  {
    title: 'World Cinema',
    subtitle: 'Films and television across markets',
    world: true,
    posters: true,
    render: createPosterCard,
    limit: 20,
    href: '/world'
  },
  { title: 'Popular Series', type: 'series', catalog: 'top', limit: 20, href: '/series' },
  { title: 'New Releases', type: 'movie', catalog: 'year', limit: 20, href: '/movies?sort=year' },
  { title: 'Critically Acclaimed', type: 'movie', catalog: 'top', sortByRating: true, limit: 20, href: '/movies?sort=rating' },
  { title: 'Action & Adventure', type: 'movie', catalog: 'top', genre: 'Action', limit: 20, href: '/movies?genre=Action' },
  { title: 'Sci-Fi & Fantasy', type: 'movie', catalog: 'top', genre: 'Sci-Fi', limit: 20, href: '/movies?genre=Sci-Fi' },
  { title: 'Comedies', type: 'movie', catalog: 'top', genre: 'Comedy', limit: 20, href: '/movies?genre=Comedy' },
  { title: 'Documentaries', type: 'movie', catalog: 'top', genre: 'Documentary', limit: 20, href: '/movies?genre=Documentary' }
];

boot();

async function boot() {
  const continueRow = buildContinueRow();
  if (continueRow) rowsHost.appendChild(continueRow);

  ROWS.forEach((config) => loadRow(rowsHost, config));

  try {
    const [movies, series] = await Promise.all([
      getCatalog({ type: 'movie', catalog: 'top' }),
      getCatalog({ type: 'series', catalog: 'top' })
    ]);

    featured = pickFeatured(movies, series);

    if (featured.length === 0) {
      renderHeroFallback();
      return;
    }

    renderHero(featured);
    showSlide(0);
    startRotation();
  } catch {
    renderHeroFallback();
  }
}

function pickFeatured(movies, series) {
  const pool = [
    ...movies.slice(0, 3).map((item) => ({ ...item, type: 'movie' })),
    ...series.slice(0, 2).map((item) => ({ ...item, type: 'series' })),
    ...movies.slice(3).map((item) => ({ ...item, type: 'movie' })),
    ...series.slice(2).map((item) => ({ ...item, type: 'series' }))
  ];

  const strong = pool.filter((item) => item.background && item.logo && item.description);
  const usable = strong.length >= 3 ? strong : pool.filter((item) => item.background && item.description);

  const seen = new Set();
  const picked = [];

  for (const item of usable) {
    const id = item.id || item.imdb_id;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    picked.push(item);
    if (picked.length === 5) break;
  }

  return picked;
}

function buildContinueRow() {
  const items = getContinueWatching();
  if (!items.length) return null;
  return createRow({ title: 'Continue Watching', items, href: '/my-list' });
}

function renderHero(items) {
  hero.classList.add('is-ready');
  clear(slidesHost);
  clear(dotsHost);

  items.forEach((item, index) => {
    const slide = el('div', `hero-slide${index === 0 ? ' is-active' : ''}`);
    slide.dataset.index = String(index);
    slide.setAttribute('role', 'group');
    slide.setAttribute('aria-roledescription', 'slide');
    slide.setAttribute('aria-label', `${index + 1} of ${items.length}: ${item.name}`);

    const media = el('div', 'hero-media');
    const img = document.createElement('img');
    img.src = backdropUrl(item, 'large');
    img.alt = `${item.name} backdrop`;
    img.loading = index === 0 ? 'eager' : 'lazy';
    img.decoding = 'async';
    media.appendChild(img);

    const inner = el('div', 'hero-inner');
    const content = el('div', 'hero-content');

    content.appendChild(el('div', 'hero-kicker', item.type === 'series' ? 'Featured Series' : 'Featured Film'));

    const logoSrc = logoUrl(item, 'large');
    if (logoSrc) {
      const logo = document.createElement('img');
      logo.className = 'hero-logo';
      logo.src = logoSrc;
      logo.alt = item.name;
      logo.loading = 'eager';
      logo.addEventListener(
        'error',
        () => {
          const heading = el('h1', 'hero-title', item.name);
          logo.replaceWith(heading);
        },
        { once: true }
      );
      content.appendChild(logo);
    } else {
      content.appendChild(el('h1', 'hero-title', item.name));
    }

    const rating = Number(item.imdbRating);
    const meta = el('div', 'hero-meta');
    meta.appendChild(el('span', 'match', `${matchScore(item.id)}% Match`));
    meta.appendChild(el('span', 'dot'));
    meta.appendChild(el('span', '', yearOf(item) || '—'));
    if (item.runtime) {
      meta.appendChild(el('span', 'dot'));
      meta.appendChild(el('span', '', formatRuntime(item.runtime)));
    }
    if (Number.isFinite(rating)) {
      meta.appendChild(el('span', 'dot'));
      meta.appendChild(el('span', 'rating-inline', `★ ${rating.toFixed(1)}`));
    }
    meta.appendChild(el('span', 'badge', item.type === 'series' ? 'SERIES' : 'FILM'));
    meta.appendChild(el('span', 'badge', 'HD'));
    content.appendChild(meta);

    content.appendChild(el('p', 'hero-desc', item.description || 'A new story is waiting for you on NOVA.'));

    const actions = el('div', 'hero-actions');
    const trailer = trailerSource(item);

    if (trailer) {
      const play = el('button', 'btn btn--primary');
      play.type = 'button';
      play.innerHTML = `${ICONS.play}<span>Play Trailer</span>`;
      play.addEventListener('click', () => openTrailer(item));
      actions.appendChild(play);
    }

    const more = el('a', 'btn btn--ghost');
    more.href = titleHref(item);
    more.innerHTML = `${ICONS.info}<span>More Info</span>`;
    actions.appendChild(more);

    content.appendChild(actions);
    inner.appendChild(content);
    slide.append(media, inner);
    slidesHost.appendChild(slide);

    const dot = el('button', 'hero-dot');
    dot.type = 'button';
    dot.setAttribute('aria-label', `Show ${item.name}`);
    dot.addEventListener('click', () => {
      showSlide(index);
      startRotation();
    });
    dotsHost.appendChild(dot);
  });
}

function showSlide(index) {
  const slides = Array.from(slidesHost.children);
  const dots = Array.from(dotsHost.children);
  if (!slides.length) return;

  current = (index + slides.length) % slides.length;

  slides.forEach((slide, i) => {
    slide.classList.toggle('is-active', i === current);
    slide.setAttribute('aria-hidden', String(i !== current));
  });

  dots.forEach((dot, i) => {
    dot.classList.toggle('is-active', i === current);
    dot.setAttribute('aria-current', i === current ? 'true' : 'false');
  });

  restartProgress();

  const next = slides[(current + 1) % slides.length];
  const nextImage = next?.querySelector('img');
  if (nextImage && !nextImage.complete) nextImage.loading = 'eager';
}

function restartProgress() {
  if (!progress) return;
  progress.classList.remove('is-running');
  void progress.offsetWidth;
  if (!paused) progress.classList.add('is-running');
}

function startRotation() {
  stopRotation();
  if (featured.length < 2) return;

  timer = setInterval(() => {
    if (!paused && !document.hidden) showSlide(current + 1);
  }, 9000);
}

function stopRotation() {
  if (timer) clearInterval(timer);
  timer = null;
}

function renderHeroFallback() {
  stopRotation();
  hero.classList.add('is-ready');
  hero.classList.add('hero--fallback');
  clear(slidesHost);
  const slide = el('div', 'hero-slide is-active');
  slide.style.background =
    'radial-gradient(900px 500px at 20% 20%, rgba(229,9,20,.28), transparent 60%), linear-gradient(135deg,#101014,#08080a)';

  const inner = el('div', 'hero-inner');
  const content = el('div', 'hero-content');
  content.appendChild(el('div', 'hero-kicker', 'NOVA'));
  content.appendChild(el('h1', 'hero-title', 'Stories that stay with you.'));
  content.appendChild(
    el('p', 'hero-desc', 'The catalog could not be reached right now. Check your connection and try again.')
  );

  const retry = el('button', 'btn btn--primary');
  retry.type = 'button';
  retry.textContent = 'Try again';
  retry.addEventListener('click', () => window.location.reload());

  const browse = el('a', 'btn btn--ghost');
  browse.href = '/movies';
  browse.textContent = 'Browse movies';

  const actions = el('div', 'hero-actions');
  actions.append(retry, browse);
  content.appendChild(actions);
  inner.appendChild(content);
  slide.appendChild(inner);
  slidesHost.appendChild(slide);
}

if (hero) {
  hero.addEventListener('mouseenter', () => {
    paused = true;
    progress?.classList.remove('is-running');
  });
  hero.addEventListener('mouseleave', () => {
    paused = false;
    startRotation();
    restartProgress();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopRotation();
  else startRotation();
});
