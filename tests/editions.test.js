import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { books } from '../shared/catalog.js';
import { editions, updateEditions } from '../shared/editions.js';
import { cover } from '../src/ui/common.js';
import { handle } from '../shared/operations.js';

test('10 изданий имеют уникальные ISBN и локальные обложки JPEG или PNG', async () => {
  assert.equal(books.length, 10);
  assert.equal(new Set(books.map((b) => b.isbn)).size, 10);
  for (const b of books) {
    const digits = b.isbn.replaceAll('-', '');
    assert.match(digits, /^\d{13}$/);
    assert.equal([...digits].reduce((sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1), 0) % 10, 0);
    assert.match(editions[b.id].source, /^https:\/\//);
    const bytes = await readFile(new URL('../public' + b.cover, import.meta.url));
    assert.ok(bytes.length > 4096);
    assert.equal(bytes.subarray(0, 3).toString('hex'), b.cover.endsWith('.png') ? '89504e' : 'ffd8ff');
    assert.ok(cover(b).includes(b.cover));
    assert.ok(cover(b).includes('Обложка книги «' + b.title + '»'));
  }
});

test('Обновление учебного каталога сохраняет загруженные обложки, свои названия и выдачи', async () => {
  const db = {
    books: books.map((b) => ({
      ...b,
      id: String(b.id),
      qrCode: String(b.qrCode),
      cover: '/covers/' + b.id + ([201, 204].includes(b.id) ? '-classic' : '') + '.svg',
    })),
    categories: [],
    loans: [{ bookId: '206', title: 'Человек-невидимка' }],
  };
  db.books[5].title = 'Человек-невидимка';
  db.books[3].cover = 'data:image/jpeg;base64,custom';
  db.books[7].title = 'Моё издание';
  updateEditions(db);
  updateEditions(db);
  assert.equal(db.books[0].cover, books[0].cover);
  assert.equal(db.books[3].cover, 'data:image/jpeg;base64,custom');
  assert.equal(db.books[7].title, 'Моё издание');
  assert.equal(db.loans[0].title, 'Невидимый человек');
  for (const q of ['Человек-невидимка', 'Невидимый человек', 'Эллисон']) {
    const result = await handle(db, { path: '/books?q=' + encodeURIComponent(q) });
    assert.equal(result.total, 1);
    assert.equal(result.items[0].id, '206');
  }
  assert.equal((await handle(db, { path: '/books/qr/206' })).cover, books[5].cover);
});
