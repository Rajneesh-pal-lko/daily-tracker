/* Serves the built site for the browser tests, under the same base path as the real site. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '', types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!path.startsWith(base + '/')) { res.writeHead(404).end(); return; }
  path = path.slice(base.length);
  if (path.endsWith('/')) path += 'index.html';
  try { const body = await readFile(join('out', path)); res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(body); }
  catch { res.writeHead(404).end(); }
}).listen(4173);
