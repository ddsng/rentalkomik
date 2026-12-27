import { getChapter, getPages, updateChapters } from '../api.js';
import { h, loading, toast } from '../ui.js';

const MODES = { vertical: 'Gulir', rtl: 'Kanan ke kiri', ltr: 'Kiri ke kanan' };
const MODE_KEY = 'reader-mode';
const SAVE_DELAY = 600;

export async function readerView(root, param, signal) {
  const chapter = await getChapter(Number(param));
  const { manga } = chapter;
  root.replaceChildren(loading(`Mengambil ${chapter.name}…`));
  const pages = await getPages(chapter.id);
  if (signal.aborted) return;
  if (!pages.length) throw new Error('Chapter ini tidak punya halaman.');

  const siblings = [...manga.chapters.nodes].sort((a, b) => a.sourceOrder - b.sourceOrder);
  const index = siblings.findIndex((item) => item.id === chapter.id);
  const previous = siblings[index - 1];
  const next = siblings[index + 1];
  const lastPage = pages.length - 1;

  let mode = localStorage.getItem(MODE_KEY);
  if (!Object.hasOwn(MODES, mode)) mode = 'vertical';
  // Chapter yang sudah tamat dibuka dari awal lagi.
  let page = chapter.isRead ? 0 : Math.min(chapter.lastPageRead, lastPage);
  let finished = chapter.isRead;
  let observer;

  // --- Progres ---
  let pending = null;
  let saveTimer;

  function flush() {
    clearTimeout(saveTimer);
    if (!pending) return;
    const patch = pending;
    pending = null;
    updateChapters([chapter.id], patch).catch((error) => toast(`Progres gagal disimpan: ${error.message}`));
  }

  function setPage(value) {
    page = value;
    if (page === lastPage) finished = true;
    pending = finished ? { lastPageRead: page, isRead: true } : { lastPageRead: page };
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, SAVE_DELAY);
    counter.textContent = `${page + 1} / ${pages.length}`;
    slider.value = page;
  }

  // --- Navigasi ---
  // replace() membuat tombol Kembali di browser langsung menuju halaman manga.
  const openChapter = (target) => location.replace(`#/baca/${target.id}`);
  const close = () => { location.hash = `#/manga/${manga.id}`; };

  function step(delta) {
    const target = page + delta;
    if (target > lastPage) {
      if (next) openChapter(next);
      else toast('Ini chapter terakhir');
    } else if (target < 0) {
      if (previous) openChapter(previous);
      else toast('Ini chapter pertama');
    } else {
      goTo(target);
    }
  }

  function goTo(target) {
    if (mode === 'vertical') {
      stage.children[target].scrollIntoView();
      setPage(target); // pengamat gulir bisa telat, jadi dicatat langsung
    } else {
      drawSingle(target);
    }
  }

  // --- Gambar ---
  function pageImage(number, lazy) {
    const box = h('div', { className: 'page waiting', 'data-page': number });
    const load = (attempt) => {
      const url = attempt ? `${pages[number]}${pages[number].includes('?') ? '&' : '?'}retry=${attempt}` : pages[number];
      const image = h('img', {
        alt: `Halaman ${number + 1}`,
        loading: lazy ? 'lazy' : 'eager',
        onload: () => {
          // Saat gambar di atas layar selesai dimuat, posisi baca jangan ikut bergeser.
          const before = box.getBoundingClientRect();
          box.classList.remove('waiting');
          if (mode === 'vertical' && before.bottom <= 0) window.scrollBy(0, box.offsetHeight - before.height);
        },
        onerror: () => box.replaceChildren(h('button', {
          className: 'button',
          onclick: (event) => { event.stopPropagation(); load(attempt + 1); },
        }, `Halaman ${number + 1} gagal dimuat. Coba lagi`)),
      });
      image.src = url;
      box.replaceChildren(image);
    };
    load(0);
    return box;
  }

  function drawVertical() {
    stage.replaceChildren(...pages.map((_, number) => pageImage(number, number !== page)),
      h('div', { className: 'chapter-end' },
        h('p', {}, `${chapter.name} selesai`),
        next
          ? h('button', { className: 'button primary', onclick: () => openChapter(next) }, `Lanjut: ${next.name}`)
          : h('button', { className: 'button', onclick: close }, 'Kembali ke daftar chapter')));
    stage.children[page].scrollIntoView();
    setPage(page);
    observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).at(-1);
      if (visible) setPage(Number(visible.target.dataset.page));
    }, { rootMargin: '-50% 0px -49.9% 0px' });
    for (const box of [...stage.children].slice(0, pages.length)) observer.observe(box);
  }

  const cache = new Map();
  function drawSingle(number) {
    // Dua halaman berikutnya dimuat lebih dulu supaya perpindahan terasa langsung.
    for (const n of [number, number + 1, number + 2]) {
      if (n <= lastPage && !cache.has(n)) cache.set(n, pageImage(n, false));
    }
    stage.replaceChildren(cache.get(number));
    setPage(number);
  }

  function setMode(value) {
    mode = value;
    localStorage.setItem(MODE_KEY, mode);
    observer?.disconnect();
    stage.className = `stage ${mode === 'vertical' ? 'vertical' : 'single'}`;
    slider.dir = mode === 'rtl' ? 'rtl' : 'ltr';
    if (mode === 'vertical') {
      drawVertical();
    } else {
      window.scrollTo(0, 0);
      drawSingle(page);
    }
  }

  // --- Tampilan ---
  const counter = h('output', { className: 'counter' });
  const slider = h('input', { type: 'range', min: 0, max: lastPage, 'aria-label': 'Halaman', oninput: (e) => goTo(Number(e.target.value)) });
  const stage = h('div', {
    className: 'stage',
    onclick: (event) => {
      if (event.target.closest('button')) return;
      const position = event.clientX / window.innerWidth;
      if (mode === 'vertical' || (position > 0.3 && position < 0.7)) return shell.classList.toggle('bars-hidden');
      const forward = mode === 'rtl' ? position <= 0.3 : position >= 0.7;
      step(forward ? 1 : -1);
    },
  });
  const chapterButton = (target, label) =>
    h('button', { className: 'button', disabled: !target, onclick: () => openChapter(target) }, label);
  const modeSelect = h('select', { 'aria-label': 'Mode baca', onchange: (e) => { setMode(e.target.value); e.target.blur(); } },
    Object.entries(MODES).map(([value, label]) => h('option', { value, selected: value === mode }, label)));

  const shell = h('div', { className: 'reader' },
    h('header', { className: 'bar top' },
      h('button', { className: 'button', onclick: close }, '← Kembali'),
      h('div', { className: 'bar-title' }, h('strong', {}, manga.title), h('span', { className: 'small' }, chapter.name)),
      modeSelect),
    stage,
    h('footer', { className: 'bar bottom' },
      chapterButton(previous, 'Sebelumnya'), slider, counter, chapterButton(next, 'Berikutnya')));

  root.replaceChildren(shell);
  setMode(mode);

  window.addEventListener('keydown', (event) => {
    if (event.target.closest('input, select') || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'Escape') return close();
    if (mode === 'vertical') return;
    const forward = mode === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backward = mode === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (event.key === forward) step(1);
    else if (event.key === backward) step(-1);
  }, { signal });
  window.addEventListener('pagehide', flush, { signal });
  signal.addEventListener('abort', () => { observer?.disconnect(); flush(); });
}
