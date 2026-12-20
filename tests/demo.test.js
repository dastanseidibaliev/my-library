import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { seed, addBlockedDemo } from '../shared/store.js';
import { handle } from '../shared/operations.js';

const accounts = JSON.parse(await readFile(new URL('../public/demo-accounts.json', import.meta.url)));
const login = (db, body) => handle(db, { method: 'POST', path: '/auth/login', body });

test('Учебный аккаунт заблокирован, а данные из README соответствуют демо', async () => {
  const db = await seed(accounts);
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const { email, password } = accounts.blocked;
  assert.ok(readme.includes(email) && readme.includes(password));
  assert.ok(readme.includes('https://dastanseidibaliev.github.io/my-library/'));
  await assert.rejects(login(db, accounts.blocked), { status: 403, message: /заблокирован/ });
  await assert.rejects(login(db, { email, password: 'invalid123' }), { status: 401 });
  assert.equal((await login(db, accounts.student)).user.role, 'STUDENT');
});

test('Обновление старых моков не сбрасывает каталог, выдачи и разблокировку', async () => {
  const db = await seed({ admin: accounts.admin, student: accounts.student });
  db.books[0].title = 'Сохранённая книга';
  const previous = structuredClone(db);
  await addBlockedDemo(db, accounts.blocked);
  const added = db.users.at(-1);
  assert.equal(added.role, 'STUDENT');
  assert.equal(added.blocked, true);
  assert.equal(added.password, undefined);
  assert.deepEqual({ ...db, users: db.users.slice(0, -1) }, previous);
  await assert.rejects(login(db, accounts.blocked), { status: 403 });
  added.blocked = false;
  await addBlockedDemo(db, accounts.blocked);
  assert.equal(db.users.length, 3);
  assert.equal((await login(db, accounts.blocked)).user.id, added.id);
});

test('Серверный режим не получает учебных студентов', async () => {
  const { users } = await seed({ admin: accounts.admin });
  assert.deepEqual(
    users.map((u) => u.role),
    ['ADMIN'],
  );
});
