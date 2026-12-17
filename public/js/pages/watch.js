/**
 * Watch page: full-length public-domain film streamed from the Internet
 * Archive in a native video element, with details, progress tracking and
 * more titles from the same shelf.
 */

import {
  initChrome,
  createRow,
  createRowSkeleton,
  createPosterCard,
  toast
} from '../components.js';
import { getClassics } from '../api.js';
import { qs, el, clear } from '../dom.js';
import { isSaved, toggleSaved, saveProgress } from '../store.js';
import { ICONS } from '../icons.js';

initChrome('classics');

const root = qs('#watchRoot');
const id = new URLSearchParams(window.location.search).get('id') || '';

if (!id) {
  renderError('No film selected.', 'Pick a classic from the shelf and press play.');
} else {
  renderSkeleton();
  boot();
}

async function boot() {
  try {
    const item = await getClassics(id);
    render(item);
    saveProgress(item, 0);
    loadMore(item);
  } catch (error) {
    if (error?.status === 404) {
      renderError('We could not find that film.', 'It may have been removed from the classics shelf.');
    } else {
      renderError('The film could not be loaded.', 'The catalog is unavailable right now. Please try again.');
    }
  }
}

function formatRuntime(value) {
  const match = String(value || '').match(/^(?:(\d+):)?(\d{1,2}):(\d{2})/);
  if (!match) return '';
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2]);
  if (hours && minutes) return `${hours}h ${minutes}m`;
  if (hours) return `${hours}h`;
  return `${minutes}m`;
}

function renderSkeleton() {
  root.innerHTML = `
    <section class="player">
      <div class="player-frame"><div class="sk" style="position:absolute;inset:0;border-radius:0"></div></div>
    </section>
    <section class="watch-info">
      <div>
        <div class="sk" style="width:160px;height:12px;margin-bottom:16px"></div>
        <div class="sk" style="width:min(520px,80vw);height:48px;margin-bottom:16px"></div>
        <div class="sk" style="width:260px;height:14px;margin-bottom:20px"></div>
        <div class="sk" style="width:100%;height:14px;margin-bottom:10px"></div>
        <div class="sk" style="width:70%;height:14px;margin-bottom:28px"></div>
        <div class="sk" style="width:300px;height:46px"></div>
      </div>
      <div class="sk" style="height:240px;border-radius:10px"></div>
    </section>
  `;
}

function render(item) {
  document.title = `${item.name} — NOVA Classics`;
  clear(root);

  /* ---- Player -------------------------------------------------------- */
  const player = el('section', 'player');
  player.setAttribute('aria-label', `${item.name} player`);
  const frame = el('div', 'player-frame');

  const video = document.createElement('video');
  video.controls = true;
  video.preload = 'metadata';
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.poster = item.poster || '';
  video.src = item.stream;
  video.textContent = 'Your browser does not support embedded video.';

  const status = el('div', 'player-status');
  status.setAttribute('aria-live', 'polite');
  status.innerHTML = `<span class="spinner"></span><span>Loading film…</span>`;

  const failed = el('div', 'player-status player-status--error');
  failed.hidden = true;
  failed.innerHTML = `
    <div class="player-error-copy">
      <h2>This film could not be loaded</h2>
      <p>The Internet Archive did not respond. You can retry, or open the film there directly.</p>
      <div class="player-error-actions">
        <button class="btn btn--primary btn--sm" type="button" data-retry>Retry</button>
        <a class="btn btn--outline btn--sm" href="${escapeAttr(item.page)}" target="_blank" rel="noopener noreferrer">Open on Internet Archive ${ICONS.arrowRight}</a>
      </div>
    </div>
  `;

  const cover = el('button', 'player-cover');
  cover.type = 'button';
  cover.setAttribute('aria-label', `Play ${item.name}`);
  cover.innerHTML = `
    <span class="player-cover-shade"></span>
    <span class="player-play">${ICONS.play}</span>
    <span class="player-cover-copy">
      <small>Public domain · Internet Archive</small>
      <b>${escapeHtml(item.name)}</b>
    </span>
  `;

  frame.append(video, status, failed, cover);
  player.appendChild(frame);

  let ready = false;
  let lastSaved = 0;

  const showStatus = (visible) => {
    status.hidden = !visible;
  };

  video.addEventListener('loadstart', () => showStatus(true));
  video.addEventListener('waiting', () => { if (!ready) showStatus(true); });
  video.addEventListener('canplay', () => {
    ready = true;
    showStatus(false);
  });
  video.addEventListener('playing', () => {
    ready = true;
    showStatus(false);
    cover.classList.add('is-hidden');
  });

  video.addEventListener('timeupdate', () => {
    if (!video.duration || !Number.isFinite(video.duration)) return;
    const now = Date.now();
    if (now - lastSaved < 5000) return;
    lastSaved = now;
    saveProgress(item, Math.round((video.currentTime / video.duration) * 100));
  });

  video.addEventListener('ended', () => {
    saveProgress(item, 99);
    cover.classList.remove('is-hidden');
    cover.setAttribute('aria-label', `Replay ${item.name}`);
    cover.querySelector('.player-play').innerHTML = ICONS.play;
  });

  video.addEventListener('error', () => {
    showStatus(false);
    failed.hidden = false;
  });

  cover.addEventListener('click', () => {
    video.play().catch(() => {
      /* Autoplay policy: the native controls remain available. */
    });
  });

  failed.querySelector('[data-retry]').addEventListener('click', () => {
    failed.hidden = true;
    ready = false;
    showStatus(true);
    video.src = `${item.stream}${item.stream.includes('?') ? '&' : '?'}retry=${Date.now()}`;
    video.load();
    video.play().catch(() => {});
  });

  /* ---- Details ------------------------------------------------------- */
  const info = el('section', 'watch-info');
  const main = el('div', 'watch-main');
  const aside = el('aside', 'fact-card');

  main.appendChild(el('div', 'hero-kicker', 'NOVA Classics · Free to watch'));
  main.appendChild(el('h1', 'watch-title', item.name));

  const meta = el('div', 'detail-meta');
  if (item.year) meta.appendChild(el('span', '', String(item.year)));
  const runtime = formatRuntime(item.runtime);
  if (runtime) {
    if (meta.childNodes.length) meta.appendChild(el('span', 'dot'));
    meta.appendChild(el('span', '', runtime));
  }
  if (meta.childNodes.length) meta.appendChild(el('span', 'dot'));
  meta.appendChild(el('span', 'badge badge--free', 'Public domain'));
  meta.appendChild(el('span', 'badge', 'HD'));
  main.appendChild(meta);

  const genres = item.genres || [];
  if (genres.length) {
    const genreLine = el('div', 'watch-genres');
    genres.forEach((genre) => genreLine.appendChild(el('span', 'cast-chip', genre)));
    main.appendChild(genreLine);
  }

  main.appendChild(el('p', 'detail-desc', item.description || 'No overview is available for this film.'));

  const actions = el('div', 'detail-actions');

  const save = el('button', 'btn btn--outline');
  save.type = 'button';
  const paintSave = () => {
    const saved = isSaved(item.id, item.type);
    save.classList.toggle('is-saved', saved);
    save.innerHTML = saved ? `${ICONS.check}<span>In My List</span>` : `${ICONS.plus}<span>My List</span>`;
  };
  save.addEventListener('click', () => {
    const added = toggleSaved(item);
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
      toast('Could not copy the link. You can copy it from the address bar.', { warn: true });
    }
  });
  actions.appendChild(share);

  const source = el('a', 'btn btn--ghost');
  source.href = item.page;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.innerHTML = `${ICONS.link}<span>Internet Archive</span>`;
  actions.appendChild(source);
  main.appendChild(actions);

  aside.innerHTML = '<h3>Film details</h3>';
  const people = Array.isArray(item.people) ? item.people : [];
  if (people.length) aside.appendChild(fact('Featuring', people.join(', ')));
  if (item.director) aside.appendChild(fact('Director', item.director));
  aside.appendChild(fact('Year', item.year ? String(item.year) : '—'));
  aside.appendChild(fact('Runtime', runtime || '—'));
  aside.appendChild(fact('Shelf', item.kind || 'Classic'));
  aside.appendChild(fact('Source', 'Internet Archive'));
  aside.appendChild(fact('Rights', 'Public domain'));

  info.append(main, aside);

  const more = el('div');
  more.id = 'moreClassics';
  more.appendChild(createRowSkeleton('More Classics'));

  root.append(player, info, more);
}

function fact(label, value) {
  const row = el('dl', 'fact');
  row.appendChild(el('dt', '', label));
  row.appendChild(el('dd', '', value || '—'));
  return row;
}

async function loadMore(item) {
  const host = qs('#moreClassics');
  if (!host) return;

  try {
    const data = await getClassics();
    const pool = data?.items || [];
    let items = pool.filter((entry) => entry.id !== item.id && entry.kind === item.kind);
    if (items.length < 6) {
      items = items.concat(pool.filter((entry) => entry.id !== item.id && entry.kind !== item.kind));
    }
    items = items.slice(0, 16);

    const row = createRow({
      title: 'More Classics',
      subtitle: 'Free to watch',
      items,
      href: '/classics',
      posters: true,
      render: createPosterCard
    });

    if (row) host.replaceChildren(row);
    else host.remove();
  } catch {
    host.remove();
  }
}

function renderError(title, message) {
  document.title = 'Film unavailable — NOVA';
  clear(root);
  const wrap = el('div', 'empty-state');
  wrap.style.paddingTop = 'calc(var(--nav-h) + 120px)';

  const glyph = el('div', 'glyph');
  glyph.innerHTML = ICONS.info;
  wrap.appendChild(glyph);
  wrap.appendChild(el('h2', '', title));
  wrap.appendChild(el('p', '', message));

  const back = el('a', 'btn btn--primary btn--sm', 'Back to Classics');
  back.href = '/classics';
  wrap.appendChild(back);

  root.appendChild(wrap);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/"/g, '&quot;');
}
