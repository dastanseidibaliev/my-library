import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { seed, fail } from '../shared/store.js';
import { handle } from '../shared/operations.js';
export function createService(env = process.env) {
  const dir = resolve(env.DATA_DIR || 'data');
  const file = join(dir, 'library.json');
  let tail = Promise.resolve();
  async function save(db) {
    await mkdir(dir, { recursive: true });
    await writeFile(file + '.tmp', JSON.stringify(db), { mode: 0o600 });
    await rename(file + '.tmp', file);
  }
  async function load() {
    try {
      return JSON.parse(await readFile(file, 'utf8'));
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 8)
      fail(503, 'Для запуска общего API задайте ADMIN_EMAIL и ADMIN_PASSWORD в .env.');
    const db = await seed({
      admin: {
        email: env.ADMIN_EMAIL.trim().toLowerCase(),
        name: 'Библиотекарь',
        password: env.ADMIN_PASSWORD,
      },
    });
    await save(db);
    return db;
  }
  return (request) => {
    const task = tail.then(async () => {
      const db = await load();
      const result = await handle(db, request);
      if (request.method !== 'GET') await save(db);
      if (result?.pdf?.sample) {
        const bytes = await readFile(
          new URL('../public/demo-pdf/' + result.pdf.sample + '.pdf', import.meta.url),
        );
        return { ...result, pdf: { data: 'data:application/pdf;base64,' + bytes.toString('base64') } };
      }
      return result;
    });
    tail = task.catch(() => {});
    return task;
  };
}
export function middleware(env = process.env) {
  const service = createService(env);
  return async (req, res, next) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (env.VITE_USE_MOCKS === 'false' && /^\/(?:demo-pdf|demo-accounts\.json)(?:\/|$)/.test(pathname)) {
      res.writeHead(404);
      return res.end();
    }
    if (!req.url.startsWith('/api/')) return next();
    if (/^\/api\/(?:comments|moderation)\//.test(req.url)) return next();
    if (req.headers.origin === env.CORS_ORIGIN && env.CORS_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin', env.CORS_ORIGIN);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const chunks = [];
      let size = 0;
      for await (const buf of req) {
        size += buf.length;
        if (size > 15 * 1024 * 1024) fail(413, 'Слишком большой файл.');
        chunks.push(buf);
      }
      let body = {};
      try {
        if (size) body = JSON.parse(Buffer.concat(chunks).toString());
      } catch {
        fail(400, 'Некорректный JSON.');
      }
      if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400, 'Ожидался объект.');
      const token = (req.headers.authorization || '').replace(/^Bearer /, '');
      if (/^\/api\/text\//.test(req.url)) {
        await service({ method: 'GET', path: '/me', token });
        return next();
      }
      const data = await service({ method: req.method, path: req.url.slice(4), body, token });
      res.end(JSON.stringify(data));
    } catch (e) {
      res.statusCode = e.status || 500;
      res.end(
        JSON.stringify({
          message: e.status ? e.message : 'Не удалось выполнить запрос.',
          field: e.field,
        }),
      );
    }
  };
}
