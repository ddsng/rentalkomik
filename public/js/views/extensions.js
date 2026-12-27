import { addStore, fetchExtensions, getExtensions, removeStore, updateExtension } from '../api.js';
import { h, languageName, toast, withBusy } from '../ui.js';

const PAGE_SIZE = 60;

export async function extensionsView(root) {
  let { stores, extensions } = await getExtensions();
  const filter = { query: '', lang: '', adult: false, limit: PAGE_SIZE };

  const storeBox = h('div', {});
  const listBox = h('div', {});
  const langSelect = h('select', { 'aria-label': 'Bahasa', onchange: (e) => update({ lang: e.target.value }) });

  function update(change) {
    Object.assign(filter, { limit: PAGE_SIZE }, change);
    drawList();
  }

  async function reload() {
    ({ stores, extensions } = await getExtensions());
    draw();
  }

  function draw() {
    storeBox.replaceChildren(...stores.map((store) =>
      h('div', { className: 'row' },
        h('span', { className: 'row-main' }, h('strong', {}, store.name), h('span', { className: 'muted small wrap' }, store.indexUrl)),
        h('button', {
          className: 'button',
          onclick: (event) => {
            if (!confirm(`Hapus repo "${store.name}"? Ekstensi yang sudah terpasang tetap ada.`)) return;
            withBusy(event.currentTarget, async () => {
              await removeStore(store.indexUrl);
              await fetchExtensions();
              await reload();
            });
          },
        }, 'Hapus'))));
    const languages = [...new Set(extensions.map((extension) => extension.lang))].sort((a, b) => languageName(a).localeCompare(languageName(b)));
    if (!languages.includes(filter.lang)) filter.lang = '';
    langSelect.replaceChildren(h('option', { value: '' }, 'Semua'), ...languages.map((lang) => h('option', { value: lang }, languageName(lang))));
    langSelect.value = filter.lang;
    drawList();
  }

  function extensionRow(extension) {
    const act = (action, label, primary) => h('button', {
      className: primary ? 'button primary' : 'button',
      onclick: (event) => withBusy(event.currentTarget, async () => {
        await updateExtension(extension.pkgName, action);
        await reload();
        toast(`${extension.name}: ${action === 'uninstall' ? 'dihapus' : action === 'update' ? 'diperbarui' : 'terpasang'}`);
      }),
    }, label);
    const notes = [languageName(extension.lang), extension.versionName,
      extension.contentWarning === 'NSFW' && '18+', extension.contentWarning === 'MIXED' && 'sebagian 18+',
      extension.isObsolete && 'sudah tidak didukung'].filter(Boolean);
    return h('div', { className: 'row' },
      h('img', { className: 'icon', src: extension.iconUrl, alt: '', loading: 'lazy' }),
      h('span', { className: 'row-main' }, h('strong', {}, extension.name), h('span', { className: 'muted small' }, notes.join(', '))),
      extension.isInstalled && extension.hasUpdate && act('update', 'Perbarui', true),
      extension.isInstalled ? act('uninstall', 'Hapus') : act('install', 'Pasang'));
  }

  function drawList() {
    const query = filter.query.trim().toLowerCase();
    const found = extensions
      .filter((extension) => extension.name.toLowerCase().includes(query)
        && (!filter.lang || extension.lang === filter.lang)
        && (filter.adult || extension.isInstalled || extension.contentWarning !== 'NSFW'))
      .sort((a, b) => b.hasUpdate - a.hasUpdate || b.isInstalled - a.isInstalled || a.name.localeCompare(b.name));
    listBox.replaceChildren(
      h('div', { className: 'list' }, found.slice(0, filter.limit).map(extensionRow)),
      found.length > filter.limit
        ? h('div', { className: 'more' }, h('button', { className: 'button', onclick: () => { filter.limit += PAGE_SIZE; drawList(); } }, `Tampilkan lagi (${found.length - filter.limit})`))
        : '',
      found.length ? '' : h('p', { className: 'muted' }, extensions.length ? 'Tidak ada ekstensi yang cocok.' : 'Tambahkan repo di atas untuk melihat ekstensi.'));
  }

  const urlInput = h('input', { type: 'url', required: true, placeholder: 'https://…/index.pb', 'aria-label': 'URL repo ekstensi' });

  root.replaceChildren(
    h('h1', {}, 'Ekstensi'),
    h('section', {},
      h('h2', {}, 'Repo'),
      storeBox,
      h('form', {
        className: 'add-store',
        onsubmit: (event) => {
          event.preventDefault();
          withBusy(event.target.querySelector('button'), async () => {
            await addStore(urlInput.value.trim());
            await fetchExtensions();
            await reload();
            urlInput.value = '';
            toast('Repo ditambahkan');
          });
        },
      }, urlInput, h('button', { className: 'button primary' }, 'Tambah repo')),
      h('p', { className: 'muted small' }, 'Ekstensi adalah kode pihak ketiga yang dijalankan di komputer ini. Tambahkan hanya repo yang kamu percaya.')),
    h('section', {},
      h('h2', {}, 'Daftar ekstensi'),
      h('div', { className: 'toolbar' },
        h('input', { type: 'search', placeholder: 'Cari ekstensi', 'aria-label': 'Cari ekstensi', oninput: (e) => update({ query: e.target.value }) }),
        langSelect,
        h('label', { className: 'checkbox' }, h('input', { type: 'checkbox', onchange: (e) => update({ adult: e.target.checked }) }), 'Tampilkan 18+'),
        h('button', { className: 'button', onclick: (event) => withBusy(event.currentTarget, async () => { await fetchExtensions(); await reload(); }) }, 'Cek pembaruan')),
      listBox));
  draw();
}
