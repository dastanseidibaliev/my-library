import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveRoute } from '../src/routes/access.js';
import { checkFields, fieldError } from '../src/utils/validation.js';
import { createClient, sendHTTP } from '../src/api/client.js';
import { loanPicker } from '../src/ui/loanPicker.js';
import { start } from '../server/start.js';

test('Гость входит перед открытием защищённых страниц, а QR остаётся доступным', () => {
  for (const role of [undefined, 'GUEST']) {
    for (const path of ['/admin', '/admin/books/', '/admin/categories', '/profile', '/books/201/read']) {
      assert.deepEqual(resolveRoute(path, role), { redirect: '/login' });
    }
    assert.deepEqual(resolveRoute('/login', role), { path: '/login' });
    const code = 'Книга №5 + 7%';
    const route = resolveRoute('/books/qr/' + encodeURIComponent(code), role);
    assert.equal(route.view, 'qr');
    assert.equal(route.id, code);
    assert.equal(resolveRoute('/books/qr/%ZZ', role).path, '/404');
  }
});

test('Разделы администратора, профиль и вход учитывают роль', () => {
  for (const url of ['/admin', '/admin/books', '/admin/loans', '/admin/students', '/admin/categories']) {
    assert.equal(resolveRoute(url, 'STUDENT').path, '/403');
    assert.equal(resolveRoute(url, 'ADMIN').path, url);
  }
  assert.equal(resolveRoute('/login', 'ADMIN').redirect, '/admin');
  assert.equal(resolveRoute('/login/', 'STUDENT').redirect, '/profile');
  assert.equal(resolveRoute('/books/201/read', 'STUDENT').view, 'reader');
  assert.equal(resolveRoute('/books/201', 'STUDENT').view, 'book');
});

test('Несколько 401 завершают текущую сессию только один раз, старый ответ не прерывает новый вход', async () => {
  let token = crypto.randomUUID();
  let expired = 0;
  const storage = {
    get: () => token,
    clear: () => {
      token = '';
    },
  };
  const request = createClient(
    async () => {
      throw Object.assign(Error('Сессия истекла'), { status: 401 });
    },
    storage,
    () => expired++,
  );
  await assert.rejects(request('/auth/login', 'POST', {}, { anonymous: true }), { status: 401 });
  assert.equal(expired, 0);
  const old = request('/me');
  const fresh = crypto.randomUUID();
  token = fresh;
  await assert.rejects(old, { status: 401 });
  assert.equal(token, fresh);
  const pending = [request('/me'), request('/books')];
  await Promise.all(pending.map((task) => assert.rejects(task, { status: 401 })));
  assert.equal(expired, 1);
  assert.equal(token, '');
});

test('Поля проверяются до запроса, а ошибка подтверждения привязана к нужному полю', () => {
  const sample = { value: 'ok', willValidate: true, required: true, validity: { valid: true } };
  const controls = [
    { ...sample, type: 'text', name: 'name', value: '   ' },
    { ...sample, type: 'email', name: 'email', value: 'reader@example' },
    { ...sample, type: 'password', name: 'password', minLength: 8, value: 'x' },
    { ...sample, type: 'file', name: 'pdf', files: [{ size: 0 }] },
    {
      ...sample,
      type: 'number',
      name: 'days',
      value: '0',
      min: '1',
      max: '365',
      validity: { rangeUnderflow: true },
    },
  ];
  controls.confirm = { value: 'a' };
  controls.newPassword = { value: 'b' };
  const errors = checkFields(controls);
  assert.deepEqual([...errors.keys()], ['name', 'email', 'password', 'pdf', 'days', 'confirm']);
  assert.equal(errors.get('confirm'), 'Пароли не совпадают.');
  assert.equal(fieldError({ ...sample, type: 'email', value: 'reader@example.org' }), '');
  assert.equal(
    fieldError({ ...sample, type: 'password', required: false, value: '', minLength: 8 }),
    '',
  );
});

test('Поиск при выдаче блокирует отправку, пока не получен результат последнего запроса', async () => {
  const input = { value: '' },
    select = {
      ownerDocument: { createElement: (tag) => ({ tag }) },
      replaceChildren(...options) {
        this.options = options;
      },
    },
    submit = {},
    message = {};
  const form = {
    dataset: {},
    isConnected: true,
    elements: { q: input, book: select },
    querySelector: (selector) =>
      selector === 'select:disabled' ? select.disabled : selector === '[type=submit]' ? submit : message,
  };
  const first = Promise.withResolvers(),
    second = Promise.withResolvers();
  const nextRequest = Promise.withResolvers();
  const initial = loanPicker(form, {
    inputName: 'q',
    selectName: 'book',
    label: 'title',
    rows: (value) => value,
    search: (q) => {
      if (!q) return first.promise;
      nextRequest.resolve(q);
      return second.promise;
    },
  });
  input.value = 'А';
  input.oninput();
  input.value = 'Автор';
  input.oninput();
  assert.equal(submit.disabled, true);
  first.resolve([{ id: 1, title: 'Устаревший ответ' }]);
  await initial;
  assert.deepEqual(
    select.options.map((o) => o.textContent),
    ['Загрузка…'],
  );
  assert.equal(await nextRequest.promise, 'Автор');
  second.resolve([{ id: 2, title: 'Новая книга' }]);
  await second.promise;
  assert.deepEqual(
    select.options.map((o) => [o.value, o.textContent]),
    [
      ['', 'Выбрать'],
      ['2', 'Новая книга'],
    ],
  );
  assert.equal(submit.disabled, false);
});

test('Общий клиент и HTTP API передают JWT, ошибки полей и отзыв сессии', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lh-api-'));
  const admin = { email: 'test@example.org', password: crypto.randomUUID() };
  const env = {
    DATA_DIR: dir,
    ADMIN_EMAIL: admin.email,
    ADMIN_PASSWORD: admin.password,
    VITE_USE_MOCKS: 'false',
  };
  const app = start({ env, host: '127.0.0.1', port: 0 });
  try {
    await once(app, 'listening');
    const origin = 'http://127.0.0.1:' + app.address().port;
    let token = '',
      expired = 0;
    const request = createClient(
      (options) => sendHTTP(origin + '/api' + options.path, options),
      {
        get: () => token,
        clear: () => {
          token = '';
        },
      },
      () => expired++,
    );
    const login = await request('/auth/login', 'POST', admin, { anonymous: true });
    token = login.token;
    assert.equal((await request('/me')).role, 'ADMIN');
    assert.equal((await request('/dashboard')).books, 10);
    await assert.rejects(request('/categories', 'POST', { name: ' ' }), { status: 422, field: 'name' });
    assert.equal((await fetch(origin + '/demo-accounts.json')).status, 404);
    assert.equal((await fetch(origin + '/demo-pdf/201.pdf')).status, 404);
    await request('/auth/logout', 'POST', {});
    await assert.rejects(request('/me'), { status: 401 });
    assert.equal(expired, 1);
    assert.equal(token, '');
  } finally {
    await new Promise((done) => app.close(done));
    await rm(dir, { recursive: true, force: true });
  }
});
