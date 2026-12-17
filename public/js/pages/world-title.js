/** Global title details with a country-specific legal viewing search. */

import { initChrome, openTrailer, toast } from '../components.js';
import { getWorldConfig, getWorldTitle } from '../api.js';
import { qs, el, clear, backdropUrl, safeImageUrl, formatRuntime, formatDate } from '../dom.js';
import { isSaved, toggleSaved, recordView } from '../store.js';
import { ICONS } from '../icons.js';

initChrome('world');

const root = qs('#worldTitleRoot');
const params = new URLSearchParams(window.location.search);
const id = params.get('id') || '';
const countryCode = (params.get('country') || '').toUpperCase();
const marketCode = (params.get('market') || '').toUpperCase();
const media = params.get('media') || 'all';
const language = params.get('language') || '';

if (!/^(?:Q\d{1,12}|tt\d{7,10})$/i.test(id)) {
  renderError('That title link is incomplete.', 'Choose a title from the World Cinema catalog.');
} else {
  renderSkeleton();
  boot();
}

async function boot() {
  try {
    const [item, config] = await Promise.all([
      getWorldTitle({ id, country: countryCode, market: marketCode, media, language }),
      getWorldConfig()
    ]);
    render(item, Array.isArray(config?.countries) ? config.countries : []);
    recordView(item, 0);
  } catch (error) {
    if (error?.status === 404) {
      renderError('This title was not found for the selected market.', 'Try another country or go back to the World Cinema catalog.');
    } else {
      renderError('The title details could not be loaded.', 'The public movie catalog is temporarily unavailable. Please retry.');
    }
  }
}

function renderSkeleton() {
  root.innerHTML = `
    <section class="india-title-hero">
      <div class="sk" style="position:absolute;inset:0;border-radius:0"></div>
      <div class="india-title-content">
        <div class="sk" style="width:160px;height:12px;margin-bottom:18px"></div>
        <div class="sk" style="width:min(600px,80vw);height:64px;margin-bottom:20px"></div>
        <div class="sk" style="width:min(560px,80vw);height:54px;margin-bottom:24px"></div>
        <div class="sk" style="width:320px;height:44px"></div>
      </div>
    </section>
    <section class="india-detail-main">
      <div class="sk" style="height:220px;border-radius:10px"></div>
      <div class="sk" style="height:220px;border-radius:10px"></div>
    </section>
  `;
}

function render(item, countries) {
  document.title = `${item.name} — World Cinema — NOVA`;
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
  const mediaLabel = item.mediaType ? item.mediaType.replace(/-/g, ' ') : item.type === 'series' ? 'TV series' : 'Film';
  content.appendChild(el('div', 'hero-kicker', `World Cinema · ${mediaLabel}`));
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
    meta.appendChild(el('span', 'badge badge--india', item.originalLanguage));
  }
  if (item.countryName) meta.appendChild(el('span', 'badge badge--india', item.countryName));
  content.appendChild(meta);

  const genres = el('div', 'india-title-genres');
  (item.genres || []).slice(0, 6).forEach((genre) => genres.appendChild(el('span', 'cast-chip', genre)));
  if (genres.childNodes.length) content.appendChild(genres);

  const actions = el('div', 'detail-actions');
  if (item.trailer) {
    const trailer = el('button', 'btn btn--primary');
    trailer.type = 'button';
    trailer.innerHTML = `${ICONS.play}<span>Play Trailer</span>`;
    trailer.addEventListener('click', () => openTrailer({ ...item, type: item.type || 'movie', source: 'world' }));
    actions.appendChild(trailer);
  }

  const save = el('button', 'btn btn--ghost');
  save.type = 'button';
  const paintSave = () => {
    const saved = isSaved(String(item.id), item.type === 'series' ? 'series' : 'movie');
    save.classList.toggle('is-saved', saved);
    save.innerHTML = saved ? `${ICONS.check}<span>In My List</span>` : `${ICONS.plus}<span>My List</span>`;
  };
  save.addEventListener('click', () => {
    const added = toggleSaved({ ...item, id: String(item.id), source: 'world' });
    paintSave();
    toast(added ? `${item.name} added to My List.` : `${item.name} removed from My List.`);
  });
  paintSave();
  actions.appendChild(save);
  content.appendChild(actions);
  hero.appendChild(content);

  const main = el('section', 'india-detail-main');
  const overview = el('div', 'india-overview panel');
  overview.appendChild(el('h2', '', 'Overview'));
  overview.appendChild(el('p', 'india-overview-copy', item.description || 'No overview is available for this title.'));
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
  details.appendChild(el('h3', '', 'Title details'));
  details.appendChild(fact('Release', formatDate(item.releaseDate) || item.year || '—'));
  details.appendChild(fact('Format', mediaLabel));
  details.appendChild(fact('Original language', item.originalLanguage || '—'));
  details.appendChild(fact('Country of origin', (item.countries || []).join(', ') || item.countryName || '—'));
  if (Number(item.voteCount) > 0) details.appendChild(fact('Votes', Number(item.voteCount).toLocaleString()));
  main.append(overview, details);

  const where = el('section', 'india-watch-section panel');
  const watchHead = el('div', 'india-watch-head');
  watchHead.appendChild(el('div', 'section-label', 'Legal viewing search'));
  watchHead.appendChild(el('h2', '', 'Choose a country or territory'));
  where.appendChild(watchHead);

  const marketRow = el('div', 'world-watch-market');
  const marketLabel = el('label', 'world-language-label', 'Search JustWatch in');
  marketLabel.htmlFor = 'worldWatchCountry';
  const market = el('select', 'sort-select');
  market.id = 'worldWatchCountry';
  market.setAttribute('aria-label', 'Choose a country for legal viewing search');
  market.appendChild(new Option('Choose a country or territory', ''));
  countries.forEach((country) => market.appendChild(new Option(`${country.name} (${country.code})`, country.code)));
  market.value = item.watch?.region || marketCode || item.countryCode || countryCode || '';
  marketRow.append(marketLabel, market);
  where.appendChild(marketRow);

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
  }

  const legal = el('p', 'india-watch-credit', groups.length
    ? 'Availability data by JustWatch via TMDb. Provider listings can change; NOVA does not host or stream these titles.'
    : 'This link searches JustWatch for the chosen market. Availability varies by country and can change; NOVA does not host or stream copyrighted titles.');
  where.appendChild(legal);
  const linkRow = el('div', 'india-watch-actions');
  const watchLink = el('a', 'btn btn--primary btn--sm', 'Choose a market');
  watchLink.target = '_blank';
  watchLink.rel = 'noopener noreferrer';
  linkRow.appendChild(watchLink);
  where.appendChild(linkRow);

  const updateWatchLink = () => {
    const selected = market.value;
    if (!selected) {
      watchLink.href = '#';
      watchLink.textContent = 'Choose a market';
      watchLink.setAttribute('aria-disabled', 'true');
      return;
    }
    const providerLink = selected === item.watch?.region ? safeTmdbLink(item.watch?.link) : '';
    watchLink.href = providerLink || `https://www.justwatch.com/${encodeURIComponent(selected.toLowerCase())}/search?q=${encodeURIComponent(item.name)}`;
    watchLink.textContent = providerLink ? `View legal options in ${selected}` : `Search JustWatch ${selected}`;
    watchLink.removeAttribute('aria-disabled');
  };
  market.addEventListener('change', () => {
    const next = new URLSearchParams({ id: String(item.id), media: item.mediaType || media });
    if (countryCode) next.set('country', countryCode);
    if (market.value) next.set('market', market.value);
    if (item.languageId) next.set('language', item.languageId);
    window.location.href = `/world-title?${next.toString()}`;
  });
  updateWatchLink();

  const sourceCredit = el('p', 'india-tmdb-credit', 'Country and language records from Wikidata; title metadata from Cinemeta when available.');
  root.append(hero, main, where, sourceCredit);
}

function safeTmdbLink(value) {
  if (!value) return '';
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' && parsed.hostname === 'www.themoviedb.org' ? parsed.href : '';
  } catch {
    return '';
  }
}

function fact(label, value) {
  const row = el('dl', 'fact');
  row.appendChild(el('dt', '', label));
  row.appendChild(el('dd', '', value || '—'));
  return row;
}

function renderError(title, message) {
  document.title = 'World title unavailable — NOVA';
  clear(root);
  const wrap = el('div', 'empty-state');
  wrap.style.paddingTop = 'calc(var(--nav-h) + 120px)';
  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.info;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', title));
  wrap.appendChild(el('p', '', message));
  const back = el('a', 'btn btn--primary btn--sm', 'Back to World Cinema');
  back.href = '/world';
  wrap.appendChild(back);
  root.appendChild(wrap);
}
