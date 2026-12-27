import { OfflineError } from './api.js';
import { h, loading } from './ui.js';
import { libraryView } from './views/library.js';
import { sourcesView, sourceView } from './views/browse.js';
import { mangaView } from './views/manga.js';
import { extensionsView } from './views/extensions.js';
import { readerView } from './views/reader.js';

const routes = [
  [/^\/$/, libraryView, 'library'],
  [/^\/jelajah$/, sourcesView, 'browse'],
  [/^\/sumber\/(-?\d+)$/, sourceView, 'browse'],
  [/^\/manga\/(\d+)$/, mangaView, ''],
  [/^\/ekstensi$/, extensionsView, 'extensions'],
  [/^\/baca\/(\d+)$/, readerView, 'reader'],
];

let current;

function errorView(error) {
  const retry = h('button', { className: 'button primary', onclick: render }, 'Coba lagi');
  if (error instanceof OfflineError) {
    return h('div', { className: 'empty' },
      h('h2', {}, 'Suwayomi-Server belum berjalan'),
      h('p', {}, `Aplikasi ini mengambil manga lewat Suwayomi di ${error.target}. Jalankan Suwayomi, lalu coba lagi.`),
      retry);
  }
  return h('div', { className: 'empty' }, h('h2', {}, 'Halaman gagal dimuat'), h('p', {}, error.message), retry);
}

async function render() {
  const path = location.hash.slice(1) || '/';
  const route = routes.find(([pattern]) => pattern.test(path));
  if (!route) return location.replace('#/');
  const [pattern, view, tab] = route;

  // Listener milik halaman sebelumnya dilepas lewat signal ini.
  current?.abort();
  current = new AbortController();

  document.body.classList.toggle('reading', tab === 'reader');
  for (const link of document.querySelectorAll('.nav a')) {
    if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  // Tiap halaman mendapat wadah baru, jadi jawaban yang telat tidak menimpa halaman lain.
  const container = h('main', {}, loading());
  document.getElementById('view').replaceChildren(container);
  window.scrollTo(0, 0);
  try {
    await view(container, path.match(pattern)[1], current.signal);
  } catch (error) {
    console.error(error);
    container.replaceChildren(errorView(error));
  }
}

window.addEventListener('hashchange', render);
render();

fetch('/config.json')
  .then((response) => response.json())
  .then(({ demo }) => (document.getElementById('demo-flag').hidden = !demo));
