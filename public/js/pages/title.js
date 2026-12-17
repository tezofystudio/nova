/**
 * Title detail page: artwork, facts, trailer, episode guide and recommendations.
 */

import {
  initChrome,
  createRow,
  createRowSkeleton,
  openTrailer,
  toast
} from '../components.js';
import { getMeta, getCatalog, getSeriesInfo } from '../api.js';
import {
  qs,
  el,
  clear,
  stripHtml,
  yearOf,
  formatRuntime,
  formatDate,
  matchScore,
  backdropUrl,
  logoUrl,
  safeImageUrl,
  trailerSource
} from '../dom.js';
import {
  isSaved,
  toggleSaved,
  recordView,
  getWatchedEpisodes,
  toggleWatchedEpisode
} from '../store.js';
import { ICONS } from '../icons.js';

const params = new URLSearchParams(window.location.search);
const id = params.get('id') || '';
const type = params.get('type') === 'series' ? 'series' : 'movie';

initChrome(type === 'series' ? 'series' : 'movies');

const root = qs('#detailRoot');

if (!/^tt\d{7,10}$/.test(id)) {
  renderError('That title link is incomplete.', 'Head back to the catalog and pick a title to explore.');
} else {
  renderSkeleton();
  boot();
}

async function boot() {
  try {
    const meta = await getMeta(type, id);
    renderDetail(meta);
    recordView({ ...meta, type }, 0);
    loadRecommendations(meta);
    if (type === 'series') loadEpisodes(meta);
  } catch (error) {
    if (error?.status === 404) {
      renderError('We could not find that title.', 'It may have been removed from the catalog.');
    } else {
      renderError('The title could not be loaded.', 'The metadata service is unavailable right now. Please try again.');
    }
  }
}

function renderSkeleton() {
  root.innerHTML = `
    <section class="detail-hero">
      <div class="detail-backdrop"><div class="sk" style="position:absolute;inset:0;border-radius:0"></div></div>
      <div class="detail-head">
        <div class="sk" style="width:90px;height:12px;margin-bottom:20px"></div>
        <div class="sk" style="width:min(420px,70vw);height:92px;margin-bottom:22px"></div>
        <div class="sk" style="width:280px;height:14px;margin-bottom:14px"></div>
        <div class="sk" style="width:min(560px,80vw);height:60px;margin-bottom:24px"></div>
        <div class="sk" style="width:220px;height:46px"></div>
      </div>
    </section>
    <div class="detail-main">
      <div>
        <div class="sk" style="width:100%;height:16px;margin-bottom:12px"></div>
        <div class="sk" style="width:92%;height:16px;margin-bottom:12px"></div>
        <div class="sk" style="width:76%;height:16px"></div>
      </div>
      <div class="sk" style="width:100%;height:280px;border-radius:10px"></div>
    </div>
  `;
}

function renderDetail(meta) {
  document.title = `${meta.name} — NOVA`;
  clear(root);

  const rating = Number(meta.imdbRating);
  const genres = meta.genres || meta.genre || [];
  const trailer = trailerSource(meta);

  const hero = el('section', 'detail-hero');
  const backdrop = el('div', 'detail-backdrop');
  const bg = document.createElement('img');
  const bgUrl = backdropUrl(meta, 'large');
  if (bgUrl) {
    bg.src = bgUrl;
    bg.alt = `${meta.name} backdrop`;
    bg.addEventListener('error', () => bg.remove(), { once: true });
    backdrop.appendChild(bg);
  }
  hero.appendChild(backdrop);

  const head = el('div', 'detail-head');

  const kicker = el('div', 'hero-kicker');
  kicker.textContent = type === 'series' ? 'NOVA Series' : 'NOVA Film';
  head.appendChild(kicker);

  const logoSrc = logoUrl(meta, 'large');
  if (logoSrc) {
    const logo = document.createElement('img');
    logo.className = 'detail-logo';
    logo.src = logoSrc;
    logo.alt = meta.name;
    logo.addEventListener(
      'error',
      () => {
        const heading = el('h1', 'detail-title', meta.name);
        logo.replaceWith(heading);
      },
      { once: true }
    );
    head.appendChild(logo);
  } else {
    head.appendChild(el('h1', 'detail-title', meta.name));
  }

  const metaRow = el('div', 'detail-meta');
  metaRow.appendChild(el('span', 'match', `${matchScore(meta.id)}% Match`));
  metaRow.appendChild(el('span', 'dot'));
  metaRow.appendChild(el('span', '', yearOf(meta) || '—'));
  if (meta.runtime) {
    metaRow.appendChild(el('span', 'dot'));
    metaRow.appendChild(el('span', '', formatRuntime(meta.runtime)));
  }
  if (Number.isFinite(rating)) {
    metaRow.appendChild(el('span', 'dot'));
    metaRow.appendChild(el('span', 'rating-inline', `★ ${rating.toFixed(1)}`));
  }
  metaRow.appendChild(el('span', 'badge', type === 'series' ? 'SERIES' : 'FILM'));
  metaRow.appendChild(el('span', 'badge', 'HD'));
  head.appendChild(metaRow);

  head.appendChild(el('p', 'detail-desc', meta.description || 'No overview is available for this title yet.'));

  const actions = el('div', 'detail-actions');

  if (trailer) {
    const play = el('button', 'btn btn--primary');
    play.type = 'button';
    play.innerHTML = `${ICONS.play}<span>Play Trailer</span>`;
    play.addEventListener('click', () => openTrailer({ ...meta, type }));
    actions.appendChild(play);
  }

  const save = el('button', 'btn btn--outline');
  save.type = 'button';

  const paintSave = () => {
    const saved = isSaved(meta.id, type);
    save.classList.toggle('is-saved', saved);
    save.innerHTML = saved ? `${ICONS.check}<span>In My List</span>` : `${ICONS.plus}<span>My List</span>`;
  };

  save.addEventListener('click', () => {
    const added = toggleSaved({ ...meta, type });
    paintSave();
    toast(added ? `${meta.name} added to My List.` : `${meta.name} removed from My List.`);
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
      toast('Could not copy the link. You can copy it from the address bar.', { warn: true });
    }
  });
  actions.appendChild(share);

  const watch = el('a', 'btn btn--ghost');
  watch.href = `https://www.justwatch.com/us/search?q=${encodeURIComponent(meta.name)}`;
  watch.target = '_blank';
  watch.rel = 'noopener noreferrer';
  watch.innerHTML = `${ICONS.compass}<span>Where to Watch</span>`;
  actions.appendChild(watch);

  head.appendChild(actions);
  hero.appendChild(head);

  const main = el('div', 'detail-main');
  const left = el('div');
  const right = el('aside', 'fact-card');

  left.appendChild(el('p', 'section-label', 'Overview'));
  left.appendChild(el('p', 'detail-overview', meta.description || 'No overview is available for this title yet.'));

  const cast = Array.isArray(meta.cast) ? meta.cast.filter(Boolean) : [];
  if (cast.length) {
    left.appendChild(el('p', 'section-label', 'Cast'));
    const list = el('div', 'cast-list');
    cast.slice(0, 14).forEach((name) => list.appendChild(el('span', 'cast-chip', name)));
    left.appendChild(list);
  }

  const episodeHost = el('div');
  episodeHost.id = 'episodeHost';
  if (type === 'series') left.appendChild(episodeHost);

  right.innerHTML = '<h3>Title details</h3>';

  if (Number.isFinite(rating)) {
    const score = el('div', 'score-row');
    const ring = el('div', 'score-ring');
    ring.style.setProperty('--score-limit', String(Math.round(rating * 10)));
    const value = el('span', '', rating.toFixed(1));
    ring.appendChild(value);

    const copy = el('div', 'score-copy');
    copy.appendChild(el('small', '', 'IMDb rating'));
    copy.appendChild(el('b', '', rating >= 8 ? 'Must watch' : rating >= 7 ? 'Worth watching' : 'Mixed reviews'));
    score.append(ring, copy);
    right.appendChild(score);
  }

  right.appendChild(fact('Director', joinList(meta.director)));
  right.appendChild(fact('Writer', joinList(meta.writer)));
  right.appendChild(fact('Country', meta.country || '—'));
  right.appendChild(fact('Release', formatDate(meta.released) || meta.releaseInfo || yearOf(meta) || '—'));
  right.appendChild(fact('Runtime', formatRuntime(meta.runtime) || '—'));
  if (meta.awards) right.appendChild(fact('Awards', meta.awards));
  right.appendChild(fact('Type', type === 'series' ? 'Series' : 'Feature film'));

  main.append(left, right);

  const more = el('div');
  more.id = 'moreLikeThis';
  more.appendChild(createRowSkeleton('More Like This'));

  root.append(hero, main, more);
}

function fact(label, value) {
  const row = el('dl', 'fact');
  row.appendChild(el('dt', '', label));
  row.appendChild(el('dd', '', value || '—'));
  return row;
}

function joinList(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join(', ');
  return value || '';
}

function renderError(title, message) {
  document.title = 'Title unavailable — NOVA';
  clear(root);
  const wrap = el('div', 'empty-state');
  wrap.style.paddingTop = 'calc(var(--nav-h) + 120px)';

  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.info;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', title));
  wrap.appendChild(el('p', '', message));

  const back = el('a', 'btn btn--primary btn--sm', 'Back to browse');
  back.href = '/movies';
  wrap.appendChild(back);

  root.appendChild(wrap);
}

/* --------------------------------------------------------------------------
   Episode guide
   -------------------------------------------------------------------------- */

async function loadEpisodes(meta) {
  const host = qs('#episodeHost');
  if (!host) return;

  let episodes = [];
  let showId = meta.id;

  try {
    const data = await getSeriesInfo(meta.id);
    showId = String(data?.show?.id || meta.id);
    episodes = (data?.episodes || []).map((episode) => ({
      season: episode.season,
      number: episode.number,
      name: episode.name,
      airdate: episode.airdate,
      runtime: episode.runtime,
      summary: episode.summary,
      image: episode.image
    }));
  } catch {
    episodes = [];
  }

  if (episodes.length === 0 && Array.isArray(meta.videos)) {
    episodes = meta.videos.map((video) => ({
      season: video.season,
      number: video.number,
      name: video.name,
      airdate: video.firstAired,
      runtime: video.runtime,
      summary: video.overview,
      image: ''
    }));
  }

  if (episodes.length === 0) {
    host.appendChild(el('p', 'section-label', 'Episodes'));
    host.appendChild(el('p', 'detail-overview', 'Episode data is not available for this series right now.'));
    return;
  }

  const seasons = Array.from(new Set(episodes.map((episode) => Number(episode.season) || 1))).sort((a, b) => a - b);
  let active = seasons[0];

  host.appendChild(el('p', 'section-label', 'Episodes'));

  const tabs = el('div', 'season-tabs');
  host.appendChild(tabs);

  const list = el('div', 'episode-list');
  host.appendChild(list);

  const paintTabs = () => {
    clear(tabs);
    seasons.forEach((season) => {
      const tab = el('button', `season-tab${season === active ? ' is-active' : ''}`, `Season ${season}`);
      tab.type = 'button';
      tab.addEventListener('click', () => {
        active = season;
        paintTabs();
        paintEpisodes();
      });
      tabs.appendChild(tab);
    });
  };

  const paintEpisodes = () => {
    clear(list);
    const watched = new Set(getWatchedEpisodes(showId));

    episodes
      .filter((episode) => Number(episode.season) === active)
      .sort((a, b) => Number(a.number) - Number(b.number))
      .forEach((episode) => {
        const key = `s${episode.season}e${episode.number}`;
        const row = el('article', `episode${watched.has(key) ? ' is-watched' : ''}`);

        const thumb = el('div', 'episode-thumb');
        const stillUrl = safeImageUrl(episode.image);
        if (stillUrl) {
          const img = document.createElement('img');
          img.src = stillUrl;
          img.alt = `${episode.name} still`;
          img.loading = 'lazy';
          img.addEventListener('error', () => img.remove(), { once: true });
          thumb.appendChild(img);
        } else {
          const fallback = el('div', 'media-fallback');
          fallback.appendChild(el('span', 'media-fallback-mark', `S${episode.season}`));
          fallback.appendChild(el('span', 'media-fallback-name', `E${episode.number}`));
          thumb.appendChild(fallback);
        }

        const check = el('button', 'ep-play');
        check.type = 'button';
        check.setAttribute('aria-label', watched.has(key) ? `Mark ${episode.name} as unwatched` : `Mark ${episode.name} as watched`);
        check.innerHTML = `<span>${ICONS.check}</span>`;

        const toggle = () => {
          const added = toggleWatchedEpisode(showId, key);
          row.classList.toggle('is-watched', added);
          check.setAttribute('aria-label', added ? `Mark ${episode.name} as unwatched` : `Mark ${episode.name} as watched`);
          if (added) {
            recordView({ ...meta, type }, 4);
            toast(`S${episode.season} E${episode.number} marked as watched.`);
          } else {
            toast(`S${episode.season} E${episode.number} marked as unwatched.`);
          }
        };

        check.addEventListener('click', toggle);
        thumb.appendChild(check);

        const copy = el('div', 'episode-copy');
        const top = el('div', 'episode-top');
        top.appendChild(el('span', 'episode-num', `S${episode.season} E${episode.number}`));
        top.appendChild(el('span', 'episode-name', episode.name));

        const info = el('div', 'episode-meta');
        if (episode.runtime) info.appendChild(el('span', '', formatRuntime(episode.runtime)));
        if (episode.airdate) {
          if (episode.runtime) info.appendChild(el('span', 'dot'));
          info.appendChild(el('span', '', formatDate(episode.airdate)));
        }

        const summary = el('p', 'episode-summary', stripHtml(episode.summary) || 'No episode synopsis available.');
        copy.append(top, info, summary);

        const side = el('div', 'episode-side');
        const sideButton = el('button', 'round-btn');
        sideButton.type = 'button';
        sideButton.innerHTML = ICONS.check;
        sideButton.setAttribute('aria-label', `Toggle watched for ${episode.name}`);
        sideButton.addEventListener('click', toggle);
        side.appendChild(sideButton);

        row.append(thumb, copy, side);
        list.appendChild(row);
      });
  };

  paintTabs();
  paintEpisodes();
}

/* --------------------------------------------------------------------------
   Recommendations
   -------------------------------------------------------------------------- */

async function loadRecommendations(meta) {
  const host = qs('#moreLikeThis');
  if (!host) return;

  const genres = meta.genres || meta.genre || [];
  const genre = genres.find((value) => value !== 'Documentary') || genres[0] || '';

  try {
    let items = await getCatalog({ type, catalog: 'top', genre });
    items = items.filter((item) => (item.id || item.imdb_id) !== meta.id).slice(0, 14);

    if (items.length === 0) {
      items = (await getCatalog({ type, catalog: 'top' }))
        .filter((item) => (item.id || item.imdb_id) !== meta.id)
        .slice(0, 14);
    }

    const row = createRow({
      title: 'More Like This',
      items,
      href: `/${type === 'series' ? 'series' : 'movies'}?genre=${encodeURIComponent(genre)}`
    });

    if (row) host.replaceChildren(row);
    else host.remove();
  } catch {
    host.remove();
  }
}
