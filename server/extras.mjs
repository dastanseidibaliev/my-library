import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID, timingSafeEqual } from 'node:crypto';

const editions = { 208: 2199, 209: 1727, 210: 1342 };
export const parts = ['Том 1', 'Том 2', 'Том 3', 'Том 4', 'Эпилог'];
const cache = new Map();
export function textSource(id, part) {
  if (id === '201' && Number.isInteger(part) && part >= 0 && part < parts.length) {
    const page = `Война и мир (Толстой)/${parts[part]}`;
    const query = new URLSearchParams({
      action: 'parse',
      page,
      prop: 'text',
      format: 'json',
      formatversion: '2',
      redirects: '1',
    });
    return { url: `https://ru.wikisource.org/w/api.php?${query}`, type: 'wiki' };
  }
  if (Object.hasOwn(editions, id) && part === 0)
    return {
      url: `https://www.gutenberg.org/cache/epub/${editions[id]}/pg${editions[id]}.txt`,
      type: 'plain',
    };
  return null;
}
export function stripGutenberg(text) {
  const start = text.match(
    /^\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\r\n]*\*\*\*\s*$/im,
  );
  const end = text.match(/^\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\r\n]*\*\*\*/im);
  if (!start || !end || end.index <= start.index) throw Error('Некорректный текст источника');
  return text.slice(start.index + start[0].length, end.index).trim();
}
export function validateComment(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  if (!name || name.length > 30 || !text || text.length > 800)
    throw Error('Введите псевдоним (до 30 символов) и отзыв (до 800 символов).');
  if (/@|https?:|www\.|\+?\d[\d\s().-]{7,}\d/i.test(name + ' ' + text))
    throw Error('Не указывайте контакты, email, номера телефонов и ссылки.');
  return { name, text };
}
export function createLibraryMiddleware(
  file = resolve('data/comments.json'),
  { publicMode = false, moderationKey = process.env.COMMENT_MODERATION_KEY || '' } = {},
) {
  function authorized(req) {
    const expected = Buffer.from('Bearer ' + moderationKey);
    const actual = Buffer.from(req.headers.authorization || '');
    return (
      Boolean(moderationKey) && actual.length === expected.length && timingSafeEqual(actual, expected)
    );
  }
  function load() {
    try {
      return JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      if (e.code === 'ENOENT') return {};
      throw e;
    }
  }
  function save(data) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file + '.tmp', JSON.stringify(data, null, 2));
    renameSync(file + '.tmp', file);
  }
  function send(res, status, data) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(data));
  }
  return async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost');
    const m = url.pathname.match(/^\/api\/(comments|text|moderation)\/([a-zA-Z0-9-]{1,64})$/);
    if (!m) return next();
    const [, kind, id] = m;
    try {
      if (kind === 'text') {
        if (req.method !== 'GET') return send(res, 405, { error: 'Метод не поддерживается' });
        const part = Number(url.searchParams.get('part') || 0),
          source = textSource(id, part);
        if (!source) return send(res, 404, { error: 'Открытый текст не подключён' });
        const key = id + ':' + part;
        if (cache.has(key)) return send(res, 200, cache.get(key));
        const upstream = await fetch(source.url, {
          signal: AbortSignal.timeout(20000),
          headers: { 'User-Agent': 'LibraryHub educational reader/6.0' },
        });
        if (!upstream.ok) throw Error('Источник временно недоступен');
        const text =
          source.type === 'wiki'
            ? (await upstream.json()).parse?.text
            : stripGutenberg(await upstream.text());
        if (!text || text.length < 200) throw Error('Источник вернул неполный текст');
        const data = { type: source.type, text };
        cache.set(key, data);
        return send(res, 200, data);
      }
      if (kind === 'moderation') {
        if (!publicMode || !authorized(req))
          return send(res, 403, { error: 'Нужен ключ модерации сервера' });
        const data = load(),
          list = Object.hasOwn(data, id) ? data[id] : [];
        if (req.method === 'GET')
          return send(
            res,
            200,
            list.filter((c) => c.pending),
          );
        if (req.method !== 'POST') return send(res, 405, { error: 'Метод не поддерживается' });
        let raw = '';
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 3000) return send(res, 413, { error: 'Слишком длинный запрос' });
        }
        let body;
        try {
          body = JSON.parse(raw);
        } catch {
          return send(res, 400, { error: 'Некорректный запрос' });
        }
        if (
          !['approve', 'reject'].includes(body.action) ||
          !list.some((c) => c.id === body.id && c.pending)
        )
          return send(res, 400, { error: 'Отзыв не найден' });
        const changed =
          body.action === 'approve'
            ? list.map((c) => (c.id === body.id ? { ...c, pending: false } : c))
            : list.filter((c) => c.id !== body.id);
        Object.defineProperty(data, id, {
          value: changed,
          enumerable: true,
          configurable: true,
          writable: true,
        });
        save(data);
        return send(
          res,
          200,
          changed.filter((c) => c.pending),
        );
      }
      if (req.method === 'GET') {
        const data = load();
        const list = Object.hasOwn(data, id) ? data[id] : [];
        return send(res, 200, publicMode ? list.filter((c) => c.pending === false) : list);
      }
      if (req.method !== 'POST') return send(res, 405, { error: 'Метод не поддерживается' });
      if (publicMode && !moderationKey)
        return send(res, 503, { error: 'Публичные отзывы пока отключены: требуется модератор.' });
      // Same-origin local classroom demo; no public authentication or external service.
      if (
        req.headers.origin &&
        req.headers.origin !== `http://${req.headers.host}` &&
        req.headers.origin !== `https://${req.headers.host}`
      )
        return send(res, 403, { error: 'Запрос с другого сайта запрещён' });
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 6000) return send(res, 413, { error: 'Слишком длинный запрос' });
      }
      let body;
      try {
        body = validateComment(JSON.parse(raw));
      } catch (e) {
        return send(res, 400, { error: e.message });
      }
      const data = load();
      const list = Object.hasOwn(data, id) ? data[id] : [];
      if (list.length >= 500)
        return send(res, 409, { error: 'Достигнут лимит отзывов для учебного проекта' });
      const comment = { id: randomUUID(), ...body, date: new Date().toISOString(), pending: publicMode };
      // Keys are not used as object prototypes.
      Object.defineProperty(data, id, {
        value: [comment, ...list],
        enumerable: true,
        configurable: true,
        writable: true,
      });
      save(data);
      return publicMode ? send(res, 202, { pending: true }) : send(res, 201, data[id]);
    } catch (e) {
      return send(res, 502, {
        error:
          kind === 'text'
            ? 'Не удалось получить текст. Проверьте интернет и повторите попытку.'
            : 'Не удалось сохранить или загрузить отзывы.',
      });
    }
  };
}
export function libraryPlugin() {
  return {
    name: 'libraryhub-local-api',
    configureServer(server) {
      server.middlewares.use(createLibraryMiddleware());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createLibraryMiddleware());
    },
  };
}
