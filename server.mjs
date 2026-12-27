// Server kecil: menyajikan aplikasi web dan meneruskan /api/* ke Suwayomi-Server.
//   node server.mjs          -> pakai Suwayomi sungguhan
//   node server.mjs --demo   -> pakai data contoh
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { isIP } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleDemo } from './demo.mjs';

const PORT = Number(process.env.PORT ?? 5180);
// Hanya bisa dibuka dari komputer ini. Isi HOST=0.0.0.0 untuk akses dari HP di Wi-Fi yang sama.
const HOST = process.env.HOST ?? '127.0.0.1';
const SUWAYOMI = new URL(process.env.SUWAYOMI_URL ?? 'http://127.0.0.1:4567');
const DEMO = process.argv.includes('--demo');
const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

// Suwayomi tidak memakai login secara bawaan, jadi situs lain yang sedang terbuka
// di browser tidak boleh bisa mengirim perintah lewat server ini.
function isTrusted(req) {
  let host;
  try {
    host = new URL(`http://${req.headers.host}`);
  } catch {
    return false;
  }
  const name = host.hostname.replace(/^\[|\]$/g, '');
  if (name !== 'localhost' && !isIP(name)) return false;
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  const { origin } = req.headers;
  return !origin || origin === host.origin;
}

function proxy(req, res) {
  const headers = { ...req.headers, host: SUWAYOMI.host };
  delete headers.origin;
  delete headers.referer;

  const upstream = http.request(
    {
      hostname: SUWAYOMI.hostname,
      port: SUWAYOMI.port || 80,
      path: req.url,
      method: req.method,
      headers,
    },
    (reply) => {
      res.writeHead(reply.statusCode, reply.headers);
      reply.pipe(res);
      reply.on('error', () => res.destroy());
    },
  );
  upstream.on('error', () => {
    if (res.headersSent) res.destroy();
    else sendJson(res, 502, { code: 'SUWAYOMI_OFFLINE', target: SUWAYOMI.origin });
  });
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
}

async function serveStatic(pathname, res) {
  const file = path.join(PUBLIC, pathname === '/' ? 'index.html' : pathname);
  if (!file.startsWith(PUBLIC + path.sep)) return sendJson(res, 404, { error: 'Not found' });
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': MIME[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
    });
    res.end(body);
  } catch {
    sendJson(res, 404, { error: 'Not found' });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    if (!isTrusted(req)) return sendJson(res, 403, { error: 'Forbidden' });
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/config.json') return sendJson(res, 200, { demo: DEMO });
    if (pathname.startsWith('/api/')) return DEMO ? await handleDemo(req, res, pathname) : proxy(req, res);
    await serveStatic(pathname, res);
  } catch (error) {
    if (res.headersSent) res.destroy();
    else sendJson(res, error instanceof URIError ? 400 : 500, { error: error.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Manga reader: http://localhost:${PORT}`);
  console.log(DEMO ? 'Mode demo (data contoh)' : `Suwayomi: ${SUWAYOMI.origin}`);
});
