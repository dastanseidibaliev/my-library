import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { seed, DAY } from '../shared/store.js';
import { handle } from '../shared/operations.js';
import { middleware } from '../server/service.js';
const credentials = JSON.parse(await readFile(new URL('../public/demo-accounts.json', import.meta.url)));
const now = Date.UTC(2026, 10, 15, 10);
async function fixture() {
  const db = await seed({ ...credentials, now });
  const call = (method, path, body, token, time = now) =>
    handle(db, { method, path, body, token, now: time });
  const login = async (key, time = now) => call('POST', '/auth/login', credentials[key], null, time);
  const admin = (await login('admin')).token,
    student = (await login('student')).token;
  return { db, call, login, admin, student };
}
const hasStatus = (code) => (e) => e.status === code;
const pixel =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
test('Фото меняется отдельно от пароля и хранится только в своём профиле', async () => {
  const { db, student, admin, call, login } = await fixture();
  db.users[1].avatar = '/avatars/1.webp';
  const me = async (token) => (await call('GET', '/me', {}, token)).avatar;
  assert.equal(await me(student), '');
  await assert.rejects(call('PATCH', '/me', { avatar: pixel }), hasStatus(401));
  for (const avatar of ['/avatars/2.webp', 'data:image/jpeg;base64,bm8=', null]) {
    await assert.rejects(call('PATCH', '/me', { avatar }, student), hasStatus(422));
  }
  await assert.rejects(
    call('PATCH', '/me', { avatar: pixel, name: 'Подмена' }, student),
    hasStatus(422),
  );
  await call('PATCH', '/me', { avatar: pixel }, student);
  assert.equal(await me(admin), '');
  assert.equal(await me(student), pixel);
  await call(
    'PATCH',
    '/me',
    { name: 'Читатель', currentPassword: credentials.student.password },
    student,
  );
  await call('POST', '/auth/logout', {}, student);
  const { token, user } = await login('student');
  assert.equal(user.avatar, pixel);
  await call('PATCH', '/me', { avatar: '' }, token);
  assert.equal(await me(token), '');
  await call('PATCH', '/me', { avatar: pixel }, admin);
  assert.equal(await me(admin), pixel);
  assert.equal(await me(token), '');
});
test('Каталог: поиск, порядок, категории, страницы и QR-карточка гостя', async () => {
  const { call } = await fixture();
  const books = await call('GET', '/books');
  assert.equal(books.total, 10);
  assert.equal(books.items.length, 6);
  const next = await call('GET', '/books?page=2');
  assert.equal(next.items.length, 4);
  const [book] = (await call('GET', '/books?q=' + encodeURIComponent('толстой'))).items;
  const filtered = await call('GET', '/books?category=' + book.categoryId + '&sort=title');
  assert.ok(filtered.items.every((b) => b.categoryId === book.categoryId));
  const qr = await call('GET', '/books/qr/' + book.qrCode);
  assert.equal(qr.id, book.id);
  assert.equal(qr.available, 2);
  assert.equal(qr.pdf, undefined);
  await assert.rejects(call('GET', '/books/' + book.id + '/content'), hasStatus(401));
});
test('Вход, роли, срок JWT, блокировка и повторный вход', async () => {
  const { call, admin, student, db, login } = await fixture();
  const id = db.users[1].id;
  await assert.rejects(call('GET', '/dashboard', {}, student), hasStatus(403));
  await assert.rejects(call('GET', '/me', {}, student, now + 3600001), hasStatus(401));
  await call('PATCH', '/students/' + id, { blocked: true }, admin);
  await assert.rejects(login('student'), (e) => e.status === 403 && e.message.includes('заблокирован'));
  await call('PATCH', '/students/' + id, { blocked: false }, admin);
  await assert.rejects(call('GET', '/me', {}, student), hasStatus(401));
  const next = await login('student');
  assert.equal(next.user.role, 'STUDENT');
  await call('POST', '/auth/logout', {}, next.token);
  await assert.rejects(call('GET', '/me', {}, next.token), hasStatus(401));
});
test('Студента создаёт администратор; смена пароля отзывает предыдущую сессию', async () => {
  const { call, admin, student } = await fixture();
  const newPassword = crypto.randomUUID();
  const body = { name: 'Тест', email: 'test@example.org', group: 'П-1', password: crypto.randomUUID() };
  await assert.rejects(call('POST', '/students', body, student), hasStatus(403));
  const u = await call('POST', '/students', body, admin);
  await assert.rejects(call('POST', '/students', body, admin), hasStatus(409));
  const { token } = await call('POST', '/auth/login', body);
  const updated = await call(
    'PATCH',
    '/me',
    { name: 'Тестовый читатель', newPassword, currentPassword: body.password },
    token,
  );
  assert.equal((await call('GET', '/me', {}, updated.token)).id, u.id);
  await assert.rejects(call('GET', '/me', {}, token), hasStatus(401));
  await assert.rejects(call('POST', '/auth/login', body), hasStatus(401));
  assert.equal(
    (await call('POST', '/auth/login', { ...body, password: newPassword })).user.name,
    'Тестовый читатель',
  );
});
test('Выдача, границы срока, возврат, оплата и история', async () => {
  const { call, db, admin, student, login } = await fixture();
  const bookId = '203',
    studentId = db.users[1].id;
  const loan = await call('POST', '/loans', { studentId, bookId, days: 4 }, admin);
  assert.equal(loan.status, 'onTime');
  await assert.rejects(call('POST', '/loans', { studentId, bookId, days: 4 }, admin), hasStatus(409));
  async function loansAt(day) {
    const t = now + day * DAY;
    return (await call('GET', '/me/loans', {}, (await login('student', t)).token, t)).active.find(
      (l) => l.id === loan.id,
    );
  }
  assert.equal((await loansAt(1)).status, 'soon');
  assert.equal((await loansAt(4)).fine, 0);
  assert.equal((await loansAt(6)).fine, 10);
  const before = (await call('GET', '/books/' + bookId)).available;
  const time = now + 6 * DAY,
    renewed = (await login('admin', time)).token;
  await call('POST', '/loans/' + loan.id + '/return', {}, renewed, time);
  await call('POST', '/loans/' + loan.id + '/return', {}, renewed, time);
  assert.equal((await call('GET', '/books/' + bookId)).available, before + 1);
  await call('POST', '/loans/' + loan.id + '/pay', {}, renewed, time);
  const card = await call('GET', '/students/' + studentId, {}, renewed, time);
  assert.equal(card.history.find((l) => l.id === loan.id).fine, 0);
  assert.equal(card.history.find((l) => l.id === loan.id).assessed, 10);
  assert.equal((await call('GET', '/me/loans', {}, student)).history.length, 1);
});
test('Добавление файлов, редактирование, удаление и проверка количества копий', async () => {
  const { call, admin, student } = await fixture();
  const category = await call('POST', '/categories', { name: 'Практикум' }, admin);

  const pdf = await readFile('public/demo-pdf/201.pdf');
  const book = {
    title: 'Практикум',
    author: 'Автор',
    description: 'Тест',
    categoryId: category.id,
    copies: 1,
    cover: pixel,
    pdf: 'data:application/pdf;base64,' + pdf.toString('base64'),
  };
  const added = await call('POST', '/books', book, admin);
  assert.equal((await call('GET', '/books/' + added.id + '/content', {}, student)).pdf.data, book.pdf);
  await assert.rejects(call('DELETE', '/categories/' + category.id, {}, admin), hasStatus(409));
  await call('PATCH', '/books/' + added.id, { ...book, title: 'Издание 2' }, admin);
  await call('PATCH', '/categories/' + category.id, { name: 'Обновлено' }, admin);
  assert.equal((await call('GET', '/books/qr/' + added.qrCode)).category, 'Обновлено');
  await assert.rejects(call('POST', '/books', { ...book, copies: -1 }, admin), hasStatus(422));
  await assert.rejects(call('POST', '/books', { ...book, pdf: book.cover }, admin), hasStatus(422));
  await call('DELETE', '/books/' + added.id, {}, admin);
  await call('DELETE', '/categories/' + category.id, {}, admin);
  await assert.rejects(call('GET', '/books/' + added.id), hasStatus(404));
});
test('HTTP API: две сессии, конкурентная выдача последнего экземпляра, сохранение после перезапуска', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'library-test-'));
  const env = {
    DATA_DIR: dir,
    ADMIN_EMAIL: 'librarian@example.org',
    ADMIN_PASSWORD: crypto.randomUUID(),
  };
  let server;
  const open = async () => {
    const app = middleware(env);
    server = createServer((req, res) => app(req, res, () => res.end()));
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  };
  const close = () => new Promise((ok) => server.close(ok));
  async function http(path, method = 'GET', body, token) {
    const r = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, data: await r.json() };
  }
  await open();
  try {
    const { token } = (
      await http('/auth/login', 'POST', { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD })
    ).data;
    const users = [];
    for (const email of ['a@example.org', 'b@example.org'])
      users.push(
        (
          await http(
            '/students',
            'POST',
            { email, name: 'Читатель', group: 'Т', password: crypto.randomUUID() },
            token,
          )
        ).data,
      );
    const book = (await http('/books/201')).data;
    assert.equal(
      (await http('/books/201', 'PATCH', { ...book, copies: 1, cover: undefined }, token)).status,
      200,
    );
    const results = await Promise.all(
      users.map((u) => http('/loans', 'POST', { studentId: u.id, bookId: book.id, days: 2 }, token)),
    );
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    await close();
    await open();
    assert.equal((await http('/books/201')).data.available, 0);
    assert.equal((await http('/dashboard', 'GET', null, token)).data.active, 1);
    const data = (await http('/books/201/content', 'GET', null, token)).data;
    assert.ok(data.pdf.data.startsWith('data:application/pdf;base64,JVBER'));
  } finally {
    await close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('График выдач включает десять дней и сохраняет выдачу после возврата', async () => {
  const { call, admin, db } = await fixture();
  const graph = async () => (await call('GET', '/dashboard', {}, admin)).daily;
  const d = await graph();
  assert.equal(d.length, 10);
  assert.equal(
    d.reduce((n, x) => n + x.count, 0),
    2,
  );
  const loan = await call(
    'POST',
    '/loans',
    { studentId: db.users[1].id, bookId: '203', days: 7 },
    admin,
  );
  await call('POST', '/loans/' + loan.id + '/return', {}, admin);
  assert.deepEqual((await graph()).at(-1), { day: loan.issued, count: 1 });
});
