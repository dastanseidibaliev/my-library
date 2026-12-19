import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { ensureSite } from '../scripts/assemble.js';
import { start, launch } from '../server/start.js';

test('Чистый запуск без dist, глубокие ссылки и повторный запуск при занятом порте', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'library-start-'));
  const root = join(folder, 'dist');
  const env = { VITE_USE_MOCKS: 'true' };
  const servers = [];
  try {
    await ensureSite(env, root);
    const app = start({ root, env, port: 0, host: '127.0.0.1' });
    servers.push(app);
    await once(app, 'listening');
    const get = (path, server = app) => fetch('http://127.0.0.1:' + server.address().port + path);
    for (const path of ['/', '/books', '/profile', '/books/qr/201', '/admin']) {
      const r = await get(path);
      assert.equal(r.status, 200);
      assert.match(await r.text(), /<base href="\/">/);
    }
    for (const path of [
      '/src/main.js',
      '/runtime-config.js',
      '/src/assets/App.css',
      '/demo-accounts.json',
      '/demo-pdf/201.pdf',
    ]) {
      assert.equal((await get(path)).status, 200);
    }
    const second = launch({ root, env, port: app.address().port, host: '127.0.0.1' }, true);
    servers.push(second);
    await new Promise((resolve, reject) => {
      second.once('listening', resolve);
      second.on('error', (err) => {
        if (!['EADDRINUSE', 'EACCES'].includes(err.code)) reject(err);
      });
    });
    assert.notEqual(app.address().port, second.address().port);
    assert.equal((await get('/', second)).status, 200);
    assert.equal((await get('/')).status, 200);
  } finally {
    for (const server of servers) await new Promise((done) => server.close(done));
    await rm(folder, { recursive: true, force: true });
  }
});
test('Готовая сборка Vite остаётся без изменений', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'library-ready-'));
  try {
    const index = join(dir, 'index.html'),
      html = '<script type="module" src="/assets/main.js"></script>';
    await writeFile(index, html);
    await ensureSite({}, dir);
    assert.equal(await readFile(index, 'utf8'), html);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Локальный запуск после build:pages сохраняет сборку с префиксом репозитория', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lh-pages-'));
  try {
    const target = join(dir, 'dist');
    await ensureSite({}, target);
    const html = '<script type="module" crossorigin src="/my-library/assets/index.js"></script>';
    const index = join(target, 'index.html');
    await writeFile(index, html);
    const local = await ensureSite({}, target);
    assert.notEqual(local, target);
    assert.equal(await readFile(index, 'utf8'), html);
    assert.match(await readFile(join(local, 'index.html'), 'utf8'), /runtime-config\.js/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
