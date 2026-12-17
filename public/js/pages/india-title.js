/** Indian film details, official trailer and JustWatch availability for India. */

import { initChrome, openTrailer, toast } from '../components.js';
import { getIndiaMovie } from '../api.js';
import { qs, el, clear, backdropUrl, safeImageUrl, formatRuntime, formatDate } from '../dom.js';
import { isSaved, toggleSaved, recordView } from '../store.js';
import { ICONS } from '../icons.js';

initChrome('india');

const root = qs('#indiaTitleRoot');
const params = new URLSearchParams(window.location.search);
const id = params.get('id') || '';
const language = params.get('language') || '';

if (!/^(?:\d{1,10}|Q\d{1,12})$/i.test(id)) {
  renderError('That Indian film link is incomplete.', 'Choose a movie from the Indian Cinema catalog.');
} else {
  renderSkeleton();
  boot();
}

async function boot() {
  try {
    const item = await getIndiaMovie(id, language);
    render(item);
    recordView(item, 0);
  } catch (error) {
    if (error?.status === 404) {
      renderError('We could not find that Indian film.', 'It may have been removed from the catalog or is not listed as an Indian production.');
    } else if (error?.status === 503) {
      renderError('Indian Cinema is temporarily unavailable.', 'The public movie catalog could not be reached. Please try again shortly.');
    } else {
      renderError('The film details could not be loaded.', 'Check the server API setup and try again.');
    }
  }
}

function renderSkeleton() {
  root.innerHTML = `
    <section class="india-title-hero">
      <div class="sk" style="position:absolute;inset:0;border-radius:0"></div>
      <div class="india-title-content">
        <div class="sk" style="width:140px;height:12px;margin-bottom:18px"></div>
        <div class="sk" style="width:min(500px,72vw);height:64px;margin-bottom:20px"></div>
        <div class="sk" style="width:min(560px,80vw);height:54px;margin-bottom:24px"></div>
        <div class="sk" style="width:300px;height:44px"></div>
      </div>
    </section>
    <section class="india-detail-main">
      <div class="sk" style="height:220px;border-radius:10px"></div>
      <div class="sk" style="height:220px;border-radius:10px"></div>
    </section>
  `;
}

function render(item) {
  document.title = `${item.name} — Indian Cinema — NOVA`;
  clear(root);

  const hero = el('section', 'india-title-hero');
  const backdrop = el('div', 'india-title-backdrop');
  const imageUrl = backdropUrl(item, 'large');
  if (imageUrl) {
    const image = document.createElement('img');
    image.src = imageUrl;
    image.alt = '';
    image.addEventListener('error', () => image.remove(), { once: true });
    backdrop.appendChild(image);
  }
  hero.appendChild(backdrop);

  const content = el('div', 'india-title-content');
  content.appendChild(el('div', 'hero-kicker', 'Indian Cinema · Legal viewing options'));
  content.appendChild(el('h1', 'india-title-heading', item.name));
  if (item.tagline) content.appendChild(el('p', 'india-title-tagline', item.tagline));

  const meta = el('div', 'detail-meta');
  if (item.year) meta.appendChild(el('span', '', String(item.year)));
  if (item.runtime) {
    if (meta.childNodes.length) meta.appendChild(el('span', 'dot'));
    meta.appendChild(el('span', '', formatRuntime(item.runtime)));
  }
  if (Number.isFinite(Number(item.rating)) && Number(item.rating) > 0) {
    if (meta.childNodes.length) meta.appendChild(el('span', 'dot'));
    meta.appendChild(el('span', 'rating-inline', `★ ${Number(item.rating).toFixed(1)}`));
  }
  if (item.originalLanguage) {
    if (meta.childNodes.length) meta.appendChild(el('span', 'dot'));
    meta.appendChild(el('span', 'badge badge--india', item.originalLanguage.toUpperCase()));
  }
  meta.appendChild(el('span', 'badge badge--india', 'INDIA'));
  content.appendChild(meta);

  const genres = el('div', 'india-title-genres');
  (item.genres || []).slice(0, 5).forEach((genre) => genres.appendChild(el('span', 'cast-chip', genre)));
  if (genres.childNodes.length) content.appendChild(genres);

  const actions = el('div', 'detail-actions');
  if (item.trailer) {
    const trailer = el('button', 'btn btn--primary');
    trailer.type = 'button';
    trailer.innerHTML = `${ICONS.play}<span>Play Trailer</span>`;
    trailer.addEventListener('click', () => openTrailer({ ...item, type: 'movie', source: 'india' }));
    actions.appendChild(trailer);
  }

  const watchLink = safeWatchLink(item.watch?.link) || `https://www.justwatch.com/in/search?q=${encodeURIComponent(item.name)}`;
  const watch = el('a', 'btn btn--outline');
  watch.href = watchLink;
  watch.target = '_blank';
  watch.rel = 'noopener noreferrer';
  watch.innerHTML = `${ICONS.compass}<span>${item.watch?.link ? 'See legal options in India' : 'Search JustWatch India'}</span>`;
  actions.appendChild(watch);

  const save = el('button', 'btn btn--ghost');
  save.type = 'button';
  const paintSave = () => {
    const saved = isSaved(String(item.id), 'movie');
    save.classList.toggle('is-saved', saved);
    save.innerHTML = saved ? `${ICONS.check}<span>In My List</span>` : `${ICONS.plus}<span>My List</span>`;
  };
  save.addEventListener('click', () => {
    const added = toggleSaved({ ...item, id: String(item.id), type: 'movie', source: 'india' });
    paintSave();
    toast(added ? `${item.name} added to My List.` : `${item.name} removed from My List.`);
  });
  paintSave();
  actions.appendChild(save);

  const share = el('button', 'btn btn--ghost');
  share.type = 'button';
  share.innerHTML = `${ICONS.share}<span>Share</span>`;
  share.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast('Link copied to your clipboard.');
    } catch {
      toast('Copy the link from your address bar.', { warn: true });
    }
  });
  actions.appendChild(share);
  content.appendChild(actions);
  hero.appendChild(content);

  const main = el('section', 'india-detail-main');
  const overview = el('div', 'india-overview panel');
  overview.appendChild(el('h2', '', 'Overview'));
  overview.appendChild(el('p', 'india-overview-copy', item.description || 'No overview is available for this film.'));
  if (item.cast?.length) {
    overview.appendChild(el('h3', 'india-section-subhead', 'Cast'));
    const cast = el('div', 'cast-list');
    item.cast.slice(0, 12).forEach((name) => cast.appendChild(el('span', 'cast-chip', name)));
    overview.appendChild(cast);
  }
  if (item.imdbId) {
    const imdb = el('a', 'india-imdb-link', 'View IMDb details');
    imdb.href = `https://www.imdb.com/title/${encodeURIComponent(item.imdbId)}/`;
    imdb.target = '_blank';
    imdb.rel = 'noopener noreferrer';
    overview.appendChild(imdb);
  }

  const details = el('aside', 'fact-card india-facts');
  details.appendChild(el('h3', '', 'Film details'));
  details.appendChild(fact('Release', formatDate(item.releaseDate) || item.year || '—'));
  details.appendChild(fact('Runtime', formatRuntime(item.runtime) || '—'));
  details.appendChild(fact('Original language', languageName(item.originalLanguage)));
  details.appendChild(fact('Production', (item.countries || []).join(', ') || 'India'));
  if (Number(item.voteCount) > 0) details.appendChild(fact('TMDb votes', Number(item.voteCount).toLocaleString()));
  main.append(overview, details);

  const where = el('section', 'india-watch-section panel');
  const watchHead = el('div', 'india-watch-head');
  watchHead.appendChild(el('div', 'section-label', 'Legal streaming availability'));
  watchHead.appendChild(el('h2', '', 'Where to watch in India'));
  where.appendChild(watchHead);

  const groups = Array.isArray(item.watch?.groups) ? item.watch.groups : [];
  if (groups.length) {
    const groupList = el('div', 'india-provider-groups');
    groups.forEach((group) => {
      const groupNode = el('div', 'india-provider-group');
      groupNode.appendChild(el('h3', '', group.label));
      const providers = el('div', 'india-provider-list');
      group.providers.forEach((provider) => {
        const card = el('div', 'india-provider');
        card.title = provider.name;
        const logoUrl = safeImageUrl(provider.logo);
        if (logoUrl) {
          const logo = document.createElement('img');
          logo.src = logoUrl;
          logo.alt = '';
          logo.loading = 'lazy';
          logo.addEventListener('error', () => logo.remove(), { once: true });
          card.appendChild(logo);
        }
        card.appendChild(el('span', '', provider.name));
        providers.appendChild(card);
      });
      groupNode.appendChild(providers);
      groupList.appendChild(groupNode);
    });
    where.appendChild(groupList);
  } else {
    const notice = item.catalogSource === 'tmdb'
      ? 'No streaming provider listing is currently available for this title in India. Check JustWatch for the latest options.'
      : 'Provider listings are not included in the public catalog. Search JustWatch India for current legal viewing options.';
    where.appendChild(el('p', 'india-no-providers', notice));
  }

  const availabilityCredit = item.catalogSource === 'tmdb'
    ? 'Availability data by JustWatch via TMDb. Provider listings and rights can change; this site does not host or stream these movies.'
    : 'JustWatch is an external search link. Availability and viewing rights can change; this site does not host or stream these movies.';
  const attribution = el('p', 'india-watch-credit', availabilityCredit);
  where.appendChild(attribution);
  const linkRow = el('div', 'india-watch-actions');
  const direct = el('a', 'btn btn--primary btn--sm', item.watch?.link ? 'Open provider options' : 'Search JustWatch India');
  direct.href = watchLink;
  direct.target = '_blank';
  direct.rel = 'noopener noreferrer';
  linkRow.appendChild(direct);
  where.appendChild(linkRow);

  const sourceCredit = item.catalogSource === 'tmdb'
    ? 'This product uses the TMDB API but is not endorsed or certified by TMDB.'
    : 'Film record from Wikidata; title metadata and artwork are supplied by Cinemeta when available.';
  const tmdbCredit = el('p', 'india-tmdb-credit', sourceCredit);
  root.append(hero, main, where, tmdbCredit);
}

function safeWatchLink(value) {
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'www.themoviedb.org') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function languageName(code) {
  const names = {
    as: 'Assamese', bn: 'Bengali', bho: 'Bhojpuri', brx: 'Bodo', doi: 'Dogri', en: 'English',
    gu: 'Gujarati', hi: 'Hindi', kn: 'Kannada', kok: 'Konkani', ks: 'Kashmiri', mai: 'Maithili',
    ml: 'Malayalam', mni: 'Manipuri', mr: 'Marathi', ne: 'Nepali', or: 'Odia', pa: 'Punjabi',
    sa: 'Sanskrit', sat: 'Santali', sd: 'Sindhi', ta: 'Tamil', te: 'Telugu', ur: 'Urdu'
  };
  return names[code] || code?.toUpperCase() || '—';
}

function fact(label, value) {
  const row = el('dl', 'fact');
  row.appendChild(el('dt', '', label));
  row.appendChild(el('dd', '', value || '—'));
  return row;
}

function renderError(title, message) {
  document.title = 'Indian film unavailable — NOVA';
  clear(root);
  const wrap = el('div', 'empty-state');
  wrap.style.paddingTop = 'calc(var(--nav-h) + 120px)';
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.info;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', title));
  wrap.appendChild(el('p', '', message));
  const back = el('a', 'btn btn--primary btn--sm', 'Back to Indian Cinema');
  back.href = '/india';
  wrap.appendChild(back);
  root.appendChild(wrap);
}
