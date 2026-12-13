import { createServer } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extname, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';

const dir = fileURLToPath(new URL('.', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.bin': 'application/octet-stream',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};
const compressed = new Map();
const port = Number(process.env.PORT || 5077);
createServer((req, res) => {
  try {
    const path =
      decodeURIComponent(new URL(req.url, 'http://localhost').pathname).replace(/^\//, '') || 'index.html';
    const file = resolve(dir, path);
    if (
      !file.startsWith(dir) ||
      !(/^(src|public)\//.test(path) || path === 'index.html') ||
      !types[extname(file)] ||
      path.includes('..') ||
      path.includes('\\')
    )
      throw Error();
    const stat = statSync(file);
    res.setHeader('Content-Type', types[extname(file)]);
    res.setHeader('Cache-Control', path.startsWith('public/assets/') ? 'private, max-age=600' : 'no-cache');
    if (path.endsWith('.bin') && req.headers['accept-encoding']?.includes('gzip')) {
      if (compressed.get(path)?.time !== stat.mtimeMs)
        compressed.set(path, { time: stat.mtimeMs, data: gzipSync(readFileSync(file), { level: 4 }) });
      res.setHeader('Content-Encoding', 'gzip');
      res.end(compressed.get(path).data);
    } else {
      res.setHeader('Content-Length', stat.size);
      createReadStream(file).pipe(res);
    }
  } catch {
    res.writeHead(404);
    res.end('Nicht gefunden');
  }
}).listen(port, '127.0.0.1', () => console.log('Aarau | http://127.0.0.1:' + port));
