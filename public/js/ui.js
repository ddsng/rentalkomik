/**
 * Membuat elemen DOM. Teks selalu masuk sebagai teks biasa (bukan HTML), jadi
 * judul atau deskripsi dari sumber luar tidak bisa menyisipkan skrip.
 */
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key in element && key !== 'list') element[key] = value;
    else element.setAttribute(key, value === true ? '' : value);
  }
  element.append(...children.flat().filter((child) => child != null && child !== false));
  return element;
}

let toastTimer;
export function toast(message) {
  const element = document.getElementById('toast');
  element.textContent = message;
  element.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (element.hidden = true), 4000);
}

/** Menonaktifkan tombol selama aksi berjalan dan menampilkan pesan bila gagal. */
export async function withBusy(button, action) {
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try {
    return await action();
  } catch (error) {
    toast(`Gagal: ${error.message}`);
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}

export const loading = (text = 'Memuat…') => h('p', { className: 'status', role: 'status' }, text);

export const empty = (title, text, action) =>
  h('div', { className: 'empty' }, h('h2', {}, title), h('p', {}, text), action);

export function mangaCard(manga, { badge, note } = {}) {
  return h('a', { className: 'card', href: `#/manga/${manga.id}` },
    h('div', { className: 'cover' },
      manga.thumbnailUrl && h('img', { src: manga.thumbnailUrl, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }),
      badge && h('span', { className: 'badge' }, badge)),
    h('span', { className: 'card-title' }, manga.title),
    note && h('span', { className: 'muted small' }, note));
}

const languageNames = new Intl.DisplayNames(['id'], { type: 'language', fallback: 'code' });
export function languageName(code) {
  if (code === 'all') return 'Semua bahasa';
  if (code === 'localsourcelang') return 'File di komputer ini';
  try {
    return languageNames.of(code);
  } catch {
    return code;
  }
}
