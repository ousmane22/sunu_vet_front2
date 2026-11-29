// Sert le build de production (avec service worker) en local pour tester l'installation PWA.
// `ng serve` ne peut pas exécuter de service worker : Chrome n'y propose jamais « Installer ».
// Usage : npm run start:pwa  →  http://localhost:4300
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = new URL('../dist/frontend2/browser/', import.meta.url).pathname;
const PORT = Number(process.env.PORT ?? 4300);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
};

async function resolveFile(urlPath) {
  const safe = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  const candidate = join(ROOT, safe);
  if (!candidate.startsWith(ROOT)) return join(ROOT, 'index.html');
  try {
    if ((await stat(candidate)).isFile()) return candidate;
  } catch {
    // fichier absent : repli SPA ci-dessous
  }
  // Route Angular (sans extension) → index.html ; fichier statique manquant → 404
  return extname(safe) ? null : join(ROOT, 'index.html');
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const file = await resolveFile(url.pathname);
  if (!file) {
    res.writeHead(404).end('Not found');
    return;
  }
  const body = await readFile(file);
  const isSw = /ngsw(-worker)?\.js$|ngsw\.json$/.test(file);
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': isSw ? 'no-cache' : 'public, max-age=300',
  });
  res.end(body);
}).listen(PORT, () => {
  console.log(`PWA locale (build production) : http://localhost:${PORT}`);
});
