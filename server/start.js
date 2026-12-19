import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { middleware } from './service.js';
import { createLibraryMiddleware } from './extras.mjs';
export function start({
  root = 'dist',
  env = process.env,
  port = Number(env.PORT || 4173),
  host = '0.0.0.0',
} = {}) {
  const api = middleware(env),
    extras = createLibraryMiddleware(undefined, { publicMode: true });
  const folder = resolve(root);
  const types = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.png': 'image/png',
    '.pdf': 'application/pdf',
    '.jpg': 'image/jpeg',
    '.txt': 'text/plain',
  };
  async function serve(req, res) {
    try {
      let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (path.startsWith('/api/') || path.includes('\0') || !['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(404);
        return res.end();
      }
      if (!extname(path)) path = '/index.html';
      const file = resolve(folder, '.' + path);
      if (!file.startsWith(folder + sep) || !(await stat(file)).isFile()) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
      res.end(req.method === 'HEAD' ? undefined : await readFile(file));
    } catch {
      res.writeHead(404);
      res.end();
    }
  }
  const app = createServer((req, res) => api(req, res, () => extras(req, res, () => serve(req, res))));
  app.on('listening', () => console.info('LibraryHub — http://localhost:' + app.address().port));
  return app.listen(port, host);
}

// Keep an existing server running. Local launches can use a free port instead.
export function launch(options, autoPort) {
  const app = start(options);
  app.once('error', (error) => {
    if (!autoPort || !['EADDRINUSE', 'EACCES'].includes(error.code)) throw error;
    console.info('Порт ' + options.port + ' недоступен. Выбираю свободный порт.');
    app.listen(0, '127.0.0.1');
  });
  return app;
}
if (
  process.argv[1] &&
  import.meta.url === (await import('node:url')).pathToFileURL(resolve(process.argv[1])).href
) {
  try {
    process.loadEnvFile();
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const { ensureSite } = await import('../scripts/assemble.js');
  const root = await ensureSite();
  const port = Number(process.env.PORT || 4173);
  launch({ root, port, host: process.env.PORT ? '0.0.0.0' : '127.0.0.1' }, !process.env.PORT);
}
