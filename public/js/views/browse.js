import { browseSource, getSource, getSources } from '../api.js';
import { empty, h, languageName, loading, mangaCard } from '../ui.js';

export async function sourcesView(root) {
  const sources = await getSources();
  // Sumber lokal bawaan Suwayomi memakai id 0 dan membaca folder di komputer.
  sources.sort((a, b) => a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
  root.replaceChildren(h('h1', {}, 'Jelajah'), sources.length
    ? h('div', { className: 'list' }, sources.map((source) =>
      h('a', { className: 'row', href: `#/sumber/${source.id}` },
        h('img', { className: 'icon', src: source.iconUrl, alt: '' }),
        h('span', { className: 'row-main' }, h('strong', {}, source.name), h('span', { className: 'muted small' }, languageName(source.lang))))))
    : empty('Belum ada sumber', 'Pasang ekstensi dulu supaya ada manga yang bisa dijelajahi.',
      h('a', { className: 'button primary', href: '#/ekstensi' }, 'Buka Ekstensi')));
}

export async function sourceView(root, id) {
  const source = await getSource(id);
  const grid = h('div', { className: 'grid' });
  const footer = h('div', { className: 'more' });
  const tabs = h('div', { className: 'segments' });
  const search = h('input', { type: 'search', name: 'q', placeholder: 'Cari judul', 'aria-label': 'Cari judul di sumber ini' });

  let request = 0;

  async function load(type, page = 1, query) {
    const mine = ++request;
    if (page === 1) grid.replaceChildren();
    for (const button of tabs.children) button.setAttribute('aria-pressed', String(button.dataset.type === type));
    footer.replaceChildren(loading());
    try {
      const { mangas, hasNextPage } = await browseSource({ source: id, type, page, query });
      if (mine !== request) return; // sudah diganti pencarian lain
      grid.append(...mangas.map((manga) => mangaCard(manga, { note: manga.inLibrary ? 'Di perpustakaan' : null })));
      if (hasNextPage) footer.replaceChildren(h('button', { className: 'button', onclick: () => load(type, page + 1, query) }, 'Muat lagi'));
      else footer.replaceChildren(...(grid.children.length ? [] : [h('p', { className: 'muted' }, 'Tidak ada manga yang ditemukan.')]));
    } catch (error) {
      if (mine !== request) return;
      footer.replaceChildren(
        h('p', {}, `Sumber ini gagal dimuat: ${error.message}`),
        h('button', { className: 'button', onclick: () => load(type, page, query) }, 'Coba lagi'));
    }
  }

  const tab = (type, label) => h('button', { 'data-type': type, onclick: () => { search.value = ''; load(type); } }, label);
  tabs.append(tab('POPULAR', 'Populer'));
  if (source.supportsLatest) tabs.append(tab('LATEST', 'Terbaru'));

  root.replaceChildren(
    h('a', { className: 'back', href: '#/jelajah' }, '← Jelajah'),
    h('h1', {}, source.displayName),
    h('div', { className: 'toolbar' }, tabs,
      h('form', {
        onsubmit: (event) => {
          event.preventDefault();
          const query = search.value.trim();
          load(query ? 'SEARCH' : 'POPULAR', 1, query || undefined);
        },
      }, search, h('button', { className: 'button' }, 'Cari'))),
    grid, footer);
  await load('POPULAR');
}
