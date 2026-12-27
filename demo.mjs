// Tiruan API Suwayomi berisi data contoh, dipakai oleh `npm run demo`.
// Data hanya disimpan di memori dan kembali seperti semula saat server dimulai ulang.

const TITLES = [
  ['Penjaga Mercusuar', 'R. Laksana', 'Seorang penjaga mercusuar menerima surat dari kapal yang tenggelam seratus tahun lalu.', ['Misteri', 'Drama'], 'ONGOING', 205],
  ['Warung Tengah Malam', 'Dian Pertiwi', 'Warung kecil yang hanya buka lewat tengah malam, dan pelanggannya tidak selalu manusia.', ['Komedi', 'Supranatural'], 'ONGOING', 18],
  ['Sirkuit Hujan', 'Bayu Anggara', 'Tim balap amatir mengejar satu musim terakhir di sirkuit yang selalu diguyur hujan.', ['Olahraga'], 'COMPLETED', 350],
  ['Kota di Bawah Akar', 'Sekar M.', 'Di bawah pohon tertua di dunia ada kota yang tidak pernah melihat matahari.', ['Fantasi', 'Petualangan'], 'ONGOING', 140],
  ['Rumus Terakhir', 'Ilham K.', 'Dua siswa olimpiade matematika menemukan soal yang jawabannya mengubah kejadian kemarin.', ['Fiksi ilmiah'], 'ON_HIATUS', 265],
  ['Kucing Stasiun Tujuh', 'N. Arum', 'Catatan harian kepala stasiun yang kebetulan seekor kucing.', ['Keseharian', 'Komedi'], 'COMPLETED', 40],
  ['Peta Tanpa Laut', 'Gilang S.', 'Pembuat peta terakhir mencari laut yang hilang dari semua peta.', ['Petualangan'], 'ONGOING', 190],
  ['Simfoni Karat', 'Maya Ratri', 'Robot tua belajar memainkan biola di kota yang melarang musik.', ['Fiksi ilmiah', 'Drama'], 'ONGOING', 320],
];

const now = Math.floor(Date.now() / 1000);
const source = { id: '1001', name: 'Sumber Contoh', displayName: 'Sumber Contoh (ID)', lang: 'id', iconUrl: '/api/demo/icon/205', supportsLatest: true };

const mangas = TITLES.map(([title, author, description, genre, status, hue], i) => ({
  id: i + 1, title, author, artist: author, description, genre, status, hue,
  thumbnailUrl: `/api/demo/cover/${i + 1}`,
  inLibrary: i < 4, inLibraryAt: now - i * 1000, initialized: true, realUrl: null, source,
}));

const chapters = mangas.flatMap((manga) =>
  Array.from({ length: 6 + manga.id * 2 }, (_, i) => ({
    id: manga.id * 1000 + i + 1, mangaId: manga.id, name: `Chapter ${i + 1}`, chapterNumber: i + 1,
    sourceOrder: i + 1, scanlator: null, uploadDate: String((now - (30 - i) * 7 * 86400) * 1000),
    isRead: manga.id === 1 && i < 3, lastPageRead: manga.id === 1 && i === 3 ? 4 : 0,
    lastReadAt: manga.id === 1 && i <= 3 ? now - (4 - i) * 3600 : 0, pageCount: 8,
  })),
);

const DEMO_STORE = { indexUrl: 'https://example.com/repo/index.pb', name: 'Repo Contoh' };
const stores = [DEMO_STORE];
const extensions = [
  ['Sumber Contoh', 'id', 'SAFE', true, false, 205],
  ['Komik Nusantara', 'id', 'SAFE', false, false, 18],
  ['Panel House', 'en', 'SAFE', true, true, 350],
  ['Hon no Mori', 'ja', 'SAFE', false, false, 140],
  ['Semua Bahasa', 'all', 'MIXED', false, false, 265],
  ['Khusus Dewasa', 'en', 'NSFW', false, false, 0],
].map(([name, lang, contentWarning, isInstalled, hasUpdate, hue]) => ({
  pkgName: `demo.${name.toLowerCase().replaceAll(' ', '')}`, name, lang, contentWarning, isInstalled, hasUpdate,
  isObsolete: false, versionName: '1.6.1', iconUrl: `/api/demo/icon/${hue}`, storeIndexUrl: DEMO_STORE.indexUrl,
}));

const chaptersOf = (mangaId) => chapters.filter((c) => c.mangaId === mangaId);

function find(list, key, value) {
  const item = list.find((entry) => entry[key] === value);
  if (!item) throw new Error('Data tidak ditemukan');
  return item;
}

function withStats(manga) {
  const own = chaptersOf(manga.id);
  return {
    ...manga,
    unreadCount: own.filter((c) => !c.isRead).length,
    lastReadChapter: [...own].sort((a, b) => b.lastReadAt - a.lastReadAt)[0],
    firstUnreadChapter: own.find((c) => !c.isRead) ?? null,
  };
}

const mangaWithChapters = (id) => ({
  manga: withStats(find(mangas, 'id', id)),
  chapters: { nodes: chaptersOf(id).reverse() },
});

const operations = {
  Library: () => ({ mangas: { nodes: mangas.filter((m) => m.inLibrary).map(withStats) } }),
  Sources: () => ({ sources: { nodes: [source] } }),
  Source: () => ({ source }),
  BrowseSource: ({ input }) => {
    let list = mangas;
    if (input.type === 'SEARCH') list = mangas.filter((m) => m.title.toLowerCase().includes((input.query ?? '').toLowerCase()));
    if (input.type === 'LATEST') list = [...mangas].reverse();
    return { fetchSourceManga: { mangas: list.slice((input.page - 1) * 6, input.page * 6), hasNextPage: list.length > input.page * 6 } };
  },
  Manga: ({ id }) => mangaWithChapters(id),
  FetchManga: () => ({ fetchMangaAndChapters: { manga: { id: 0 } } }),
  SetInLibrary: ({ id, inLibrary }) => {
    const manga = find(mangas, 'id', id);
    manga.inLibrary = inLibrary;
    return { updateManga: { manga } };
  },
  Chapter: ({ id }) => {
    const chapter = find(chapters, 'id', id);
    const manga = find(mangas, 'id', chapter.mangaId);
    return { chapter: { ...chapter, manga: { ...manga, chapters: { nodes: chaptersOf(manga.id) } } } };
  },
  ChapterPages: ({ id }) => ({ fetchChapterPages: { pages: Array.from({ length: 8 }, (_, i) => `/api/demo/page/${id}/${i + 1}`) } }),
  UpdateChapters: ({ input }) => {
    for (const id of input.ids) {
      const chapter = find(chapters, 'id', id);
      Object.assign(chapter, input.patch);
      if (input.patch.lastPageRead != null) chapter.lastReadAt = Math.floor(Date.now() / 1000);
    }
    return { updateChapters: { chapters: input.ids.map((id) => ({ id })) } };
  },
  Extensions: () => ({ extensionStores: { nodes: stores }, extensions: { nodes: stores.length ? extensions : [] } }),
  FetchExtensions: () => ({ fetchExtensions: { extensions: [] } }),
  UpdateExtension: ({ input }) => {
    const extension = find(extensions, 'pkgName', input.id);
    if (input.patch.install) extension.isInstalled = true;
    if (input.patch.uninstall) extension.isInstalled = false;
    if (input.patch.install || input.patch.update) extension.hasUpdate = false;
    return { updateExtension: { extension } };
  },
  AddStore: ({ indexUrl }) => {
    const store = { indexUrl, name: new URL(indexUrl).hostname };
    if (!stores.some((s) => s.indexUrl === indexUrl)) stores.push(store);
    return { addExtensionStore: { extensionStore: store } };
  },
  RemoveStore: ({ indexUrl }) => {
    const index = stores.findIndex((s) => s.indexUrl === indexUrl);
    if (index >= 0) stores.splice(index, 1);
    return { removeExtensionStore: { extensionStore: { indexUrl } } };
  },
};

function coverSvg(id) {
  const { hue, title } = mangas[id - 1];
  const words = title.split(' ').map((w, i) => `<text x="24" y="${330 + i * 40}" font-size="34" font-weight="800" fill="#fff">${w}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 460" font-family="sans-serif">
    <rect width="320" height="460" fill="hsl(${hue} 45% 28%)"/>
    <circle cx="${90 + id * 18}" cy="150" r="96" fill="hsl(${hue} 70% 68%)"/>
    <path d="M0 ${230 + id * 6} L110 170 L200 240 L320 ${150 + id * 8} V460 H0Z" fill="hsl(${hue} 50% 18%)"/>${words}</svg>`;
}

function pageSvg(chapterId, page) {
  const { hue } = mangas[Math.floor(chapterId / 1000) - 1];
  const split = 340 + ((chapterId * 7 + page * 83) % 280);
  const panel = (x, y, w, height, tone) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${height}" fill="hsl(${hue} 12% ${tone}%)" stroke="#111" stroke-width="6"/>
     <circle cx="${x + w * 0.6}" cy="${y + height * 0.5}" r="${Math.min(w, height) * 0.28}" fill="hsl(${hue} 14% ${tone - 28}%)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1450" viewBox="0 0 1000 1450" font-family="sans-serif">
    <rect width="1000" height="1450" fill="#fff"/>
    ${panel(40, 40, 920, 420, 84)}${panel(40, 490, split - 40, 440, 72)}${panel(split + 30, 490, 930 - split, 440, 90)}${panel(40, 960, 920, 430, 78)}
    <ellipse cx="290" cy="170" rx="190" ry="80" fill="#fff" stroke="#111" stroke-width="5"/>
    <text x="290" y="182" font-size="34" text-anchor="middle" fill="#111">Halaman ${page}</text>
    <text x="500" y="1430" font-size="24" text-anchor="middle" fill="#555">Chapter ${chapterId % 1000} / ${page}</text></svg>`;
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  return JSON.parse(body);
}

export async function handleDemo(req, res, pathname) {
  if (pathname === '/api/graphql' && req.method === 'POST') {
    const { operationName, variables = {} } = await readBody(req);
    let result;
    try {
      if (!Object.hasOwn(operations, operationName)) throw new Error(`Operasi demo tidak dikenal: ${operationName}`);
      result = { data: operations[operationName](variables) };
    } catch (error) {
      result = { data: null, errors: [{ message: error.message }] };
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify(result));
  }

  let svg;
  let match;
  if ((match = pathname.match(/^\/api\/demo\/cover\/([1-8])$/))) svg = coverSvg(Number(match[1]));
  else if ((match = pathname.match(/^\/api\/demo\/page\/([1-8]\d{3})\/([1-8])$/))) svg = pageSvg(Number(match[1]), Number(match[2]));
  else if ((match = pathname.match(/^\/api\/demo\/icon\/(\d{1,3})$/))) {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="9" fill="hsl(${match[1]} 55% 45%)"/><path d="M11 10h18v20H11zM20 10v20" fill="none" stroke="#fff" stroke-width="2.5"/></svg>`;
  }
  res.writeHead(svg ? 200 : 404, { 'content-type': svg ? 'image/svg+xml' : 'text/plain' });
  res.end(svg ?? 'Not found');
}
