// Semua panggilan ke GraphQL Suwayomi ada di file ini.

export class OfflineError extends Error {
  constructor(target) {
    super('Suwayomi-Server belum berjalan');
    this.target = target;
  }
}

// Pesan error Suwayomi diawali nama operasi dan diikuti stack trace; ambil intinya saja.
const cleanMessage = (message) => message.split(/\r?\n/)[0].replace(/^Exception while fetching data \([^)]*\) : /, '');

async function run(query, variables = {}) {
  const operationName = query.match(/(?:query|mutation)\s+(\w+)/)[1];
  const response = await fetch('/api/graphql', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ operationName, query, variables }),
    // Progres baca tetap terkirim walau halaman langsung ditutup.
    keepalive: operationName === 'UpdateChapters',
  });
  const body = await response.json().catch(() => null);
  if (body?.code === 'SUWAYOMI_OFFLINE') throw new OfflineError(body.target);
  if (body?.errors?.length) throw new Error(cleanMessage(body.errors[0].message));
  if (!response.ok || !body?.data) throw new Error(`Server menjawab dengan status ${response.status}`);
  return body.data;
}

// Progres yang sedang dikirim. Halaman yang menampilkan status baca menunggunya,
// supaya chapter yang baru selesai tidak muncul sebagai belum dibaca.
let saving = Promise.resolve();

export async function getLibrary() {
  await saving;
  return (await run(`query Library {
    mangas(condition: { inLibrary: true }, order: [{ by: IN_LIBRARY_AT, byType: DESC }]) {
      nodes {
        id title thumbnailUrl unreadCount
        lastReadChapter { id name lastPageRead lastReadAt isRead }
        firstUnreadChapter { id name }
      }
    }
  }`)).mangas.nodes;
}

export const getSources = async () =>
  (await run(`query Sources {
    sources { nodes { id name displayName lang iconUrl } }
  }`)).sources.nodes;

export const getSource = async (id) =>
  (await run(`query Source($id: LongString!) {
    source(id: $id) { id displayName supportsLatest }
  }`, { id })).source;

/** @param {{source: string, type: 'POPULAR'|'LATEST'|'SEARCH', page: number, query?: string}} input */
export const browseSource = async (input) =>
  (await run(`mutation BrowseSource($input: FetchSourceMangaInput!) {
    fetchSourceManga(input: $input) {
      hasNextPage
      mangas { id title thumbnailUrl inLibrary }
    }
  }`, { input })).fetchSourceManga;

export async function getManga(id) {
  await saving;
  const data = await run(`query Manga($id: Int!) {
    manga(id: $id) {
      id title author artist description genre status inLibrary initialized thumbnailUrl realUrl
      source { displayName }
    }
    chapters(condition: { mangaId: $id }, order: [{ by: SOURCE_ORDER, byType: DESC }]) {
      nodes { id name scanlator uploadDate isRead lastPageRead lastReadAt sourceOrder }
    }
  }`, { id });
  return { manga: data.manga, chapters: data.chapters.nodes };
}

/** Meminta Suwayomi mengambil ulang detail dan daftar chapter dari sumbernya. */
export const fetchManga = (id) =>
  run(`mutation FetchManga($id: Int!) {
    fetchMangaAndChapters(input: { id: $id, fetchManga: true, fetchChapters: true }) { manga { id } }
  }`, { id });

export const setInLibrary = (id, inLibrary) =>
  run(`mutation SetInLibrary($id: Int!, $inLibrary: Boolean!) {
    updateManga(input: { id: $id, patch: { inLibrary: $inLibrary } }) { manga { id } }
  }`, { id, inLibrary });

export const getChapter = async (id) =>
  (await run(`query Chapter($id: Int!) {
    chapter(id: $id) {
      id name isRead lastPageRead sourceOrder
      manga { id title chapters { nodes { id name sourceOrder } } }
    }
  }`, { id })).chapter;

export const getPages = async (id) =>
  (await run(`mutation ChapterPages($id: Int!) {
    fetchChapterPages(input: { chapterId: $id }) { pages }
  }`, { id })).fetchChapterPages.pages;

/** @param {{isRead?: boolean, lastPageRead?: number}} patch */
export function updateChapters(ids, patch) {
  const request = run(`mutation UpdateChapters($input: UpdateChaptersInput!) {
    updateChapters(input: $input) { chapters { id } }
  }`, { input: { ids, patch } });
  saving = Promise.allSettled([saving, request]);
  return request;
}

export async function getExtensions() {
  const data = await run(`query Extensions {
    extensionStores { nodes { indexUrl name } }
    extensions {
      nodes { pkgName name lang versionName iconUrl contentWarning isInstalled hasUpdate isObsolete }
    }
  }`);
  return { stores: data.extensionStores.nodes, extensions: data.extensions.nodes };
}

/** Meminta Suwayomi mengunduh ulang daftar ekstensi dari semua repo. */
export const fetchExtensions = () =>
  run(`mutation FetchExtensions {
    fetchExtensions(input: {}) { extensions { pkgName } }
  }`);

/** @param {'install'|'update'|'uninstall'} action */
export const updateExtension = (pkgName, action) =>
  run(`mutation UpdateExtension($input: UpdateExtensionInput!) {
    updateExtension(input: $input) { extension { pkgName } }
  }`, { input: { id: pkgName, patch: { [action]: true } } });

export const addStore = (indexUrl) =>
  run(`mutation AddStore($indexUrl: String!) {
    addExtensionStore(input: { indexUrl: $indexUrl }) { extensionStore { indexUrl } }
  }`, { indexUrl });

export const removeStore = (indexUrl) =>
  run(`mutation RemoveStore($indexUrl: String!) {
    removeExtensionStore(input: { indexUrl: $indexUrl }) { extensionStore { indexUrl } }
  }`, { indexUrl });
