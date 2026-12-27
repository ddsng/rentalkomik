import { getLibrary } from '../api.js';
import { empty, h, mangaCard } from '../ui.js';

/** Chapter yang masuk akal untuk dibuka berikutnya, atau null bila semua sudah dibaca. */
export function nextChapter(manga) {
  const last = manga.lastReadChapter;
  if (last && Number(last.lastReadAt) > 0 && !last.isRead) return last;
  return manga.firstUnreadChapter;
}

function continueRow(mangas) {
  const recent = mangas
    .filter((manga) => Number(manga.lastReadChapter?.lastReadAt) > 0 && nextChapter(manga))
    .sort((a, b) => Number(b.lastReadChapter.lastReadAt) - Number(a.lastReadChapter.lastReadAt))
    .slice(0, 3);
  if (!recent.length) return null;
  return h('section', {},
    h('h2', {}, 'Lanjutkan membaca'),
    h('div', { className: 'continue' }, recent.map((manga) => {
      const chapter = nextChapter(manga);
      const page = chapter.lastPageRead > 0 ? `, halaman ${chapter.lastPageRead + 1}` : '';
      return h('a', { className: 'continue-item', href: `#/baca/${chapter.id}` },
        manga.thumbnailUrl && h('img', { src: manga.thumbnailUrl, alt: '' }),
        h('span', {}, h('strong', {}, manga.title), h('span', { className: 'muted small' }, chapter.name + page)));
    })));
}

export async function libraryView(root) {
  const mangas = await getLibrary();
  if (!mangas.length) {
    root.replaceChildren(h('h1', {}, 'Perpustakaan'),
      empty('Belum ada manga', 'Cari manga di Jelajah, lalu tambahkan ke perpustakaan.',
        h('a', { className: 'button primary', href: '#/jelajah' }, 'Buka Jelajah')));
    return;
  }

  const grid = h('div', { className: 'grid' });
  const show = (query = '') => {
    const found = mangas.filter((manga) => manga.title.toLowerCase().includes(query.trim().toLowerCase()));
    grid.replaceChildren(...(found.length
      ? found.map((manga) => mangaCard(manga, { badge: manga.unreadCount || null }))
      : [h('p', { className: 'muted' }, 'Tidak ada judul yang cocok.')]));
  };
  show();

  root.replaceChildren(
    h('header', { className: 'page-head' },
      h('h1', {}, 'Perpustakaan'),
      h('input', { type: 'search', placeholder: 'Cari di perpustakaan', 'aria-label': 'Cari di perpustakaan', oninput: (e) => show(e.target.value) })),
    ...[continueRow(mangas)].filter(Boolean),
    h('section', {}, h('h2', {}, `Semua manga (${mangas.length})`), grid));
}
