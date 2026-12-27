import { fetchManga, getManga, setInLibrary, updateChapters } from '../api.js';
import { h, loading, toast, withBusy } from '../ui.js';

const STATUS = {
  ONGOING: 'Berjalan', COMPLETED: 'Tamat', LICENSED: 'Dilisensikan', ON_HIATUS: 'Hiatus',
  CANCELLED: 'Dibatalkan', PUBLISHING_FINISHED: 'Selesai terbit',
};

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' });

function chapterToOpen(chapters) {
  const last = chapters.reduce((a, b) => (Number(b.lastReadAt) > Number(a?.lastReadAt ?? 0) ? b : a), null);
  if (last && !last.isRead) return last;
  return chapters.findLast((chapter) => !chapter.isRead) ?? chapters.at(-1);
}

export async function mangaView(root, param) {
  const id = Number(param);
  let { manga, chapters } = await getManga(id);

  async function refresh() {
    await fetchManga(id);
    ({ manga, chapters } = await getManga(id));
    draw();
  }

  function chapterRow(chapter) {
    const progress = !chapter.isRead && chapter.lastPageRead > 0 ? `halaman ${chapter.lastPageRead + 1}` : null;
    const date = Number(chapter.uploadDate) > 0 ? dateFormat.format(Number(chapter.uploadDate)) : null;
    const details = [date, chapter.scanlator, progress].filter(Boolean).join(', ');
    const label = chapter.isRead ? 'Tandai belum dibaca' : 'Tandai sudah dibaca';
    return h('li', { className: chapter.isRead ? 'row read' : 'row' },
      h('a', { className: 'row-main', href: `#/baca/${chapter.id}` },
        h('strong', {}, chapter.name), details && h('span', { className: 'muted small' }, details)),
      h('button', {
        className: 'check', title: label, 'aria-label': `${label}: ${chapter.name}`, 'aria-pressed': String(chapter.isRead),
        onclick: (event) => withBusy(event.currentTarget, async () => {
          await updateChapters([chapter.id], { isRead: !chapter.isRead });
          chapter.isRead = !chapter.isRead;
          draw();
        }),
      }, '✓'));
  }

  function draw() {
    const open = chapters.length ? chapterToOpen(chapters) : null;
    const started = chapters.some((chapter) => chapter.isRead || Number(chapter.lastReadAt) > 0);
    const people = [...new Set([manga.author, manga.artist].filter(Boolean))].join(', ');
    const facts = [people, STATUS[manga.status], manga.source?.displayName].filter(Boolean);
    const external = /^https?:\/\//.test(manga.realUrl ?? '') ? manga.realUrl : null;

    root.replaceChildren(
      h('article', { className: 'detail' },
        h('div', { className: 'cover' }, manga.thumbnailUrl && h('img', { src: manga.thumbnailUrl, alt: `Sampul ${manga.title}` })),
        h('div', { className: 'detail-text' },
          h('h1', {}, manga.title),
          h('p', { className: 'muted' }, facts.join(' / ')),
          h('div', { className: 'actions' },
            open && h('a', { className: 'button primary', href: `#/baca/${open.id}` }, `${started ? 'Lanjutkan' : 'Mulai baca'}: ${open.name}`),
            h('button', {
              className: 'button', 'aria-pressed': String(manga.inLibrary),
              onclick: (event) => withBusy(event.currentTarget, async () => {
                await setInLibrary(id, !manga.inLibrary);
                manga.inLibrary = !manga.inLibrary;
                toast(manga.inLibrary ? 'Ditambahkan ke perpustakaan' : 'Dihapus dari perpustakaan');
                draw();
              }),
            }, manga.inLibrary ? 'Hapus dari perpustakaan' : 'Tambah ke perpustakaan'),
            h('button', { className: 'button', onclick: (event) => withBusy(event.currentTarget, refresh) }, 'Cek chapter baru')),
          manga.description && h('p', { className: 'description' }, manga.description),
          manga.genre.length > 0 && h('p', { className: 'muted small' }, manga.genre.join(', ')),
          external && h('a', { href: external, target: '_blank', rel: 'noreferrer' }, 'Buka di situs asal'))),
      h('section', {},
        h('h2', {}, `${chapters.length} chapter`),
        chapters.length
          ? h('ol', { className: 'list' }, chapters.map(chapterRow))
          : h('p', { className: 'muted' }, 'Belum ada chapter dari sumber ini.')));
  }

  if (!manga.initialized || !chapters.length) {
    root.replaceChildren(loading('Mengambil detail dan chapter dari sumber…'));
    await refresh();
  } else {
    draw();
  }
}
