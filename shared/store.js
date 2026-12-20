import { books as catalog } from './catalog.js';
import { hashPassword, secret } from './security.js';
export const DAY = 86400000;
export const calendarDay = (ms) => Math.floor((ms + 6 * 3600000) / DAY);
export const dateAfter = (ms, days) =>
  new Date((calendarDay(ms) + days) * DAY).toISOString().slice(0, 10);
export const fail = (status, message, field) => {
  throw Object.assign(new Error(message), { status, field });
};
export const safeUser = ({ id, name, email, role, group, avatar, blocked }) => ({
  id,
  name,
  email,
  role,
  group,
  avatar: typeof avatar === 'string' && avatar.startsWith('data:image/') ? avatar : '',
  blocked,
});
export async function newUser(fields, password) {
  return {
    ...fields,
    id: crypto.randomUUID(),
    version: 1,
    blocked: false,
    avatar: '',
    ...(await hashPassword(password)),
  };
}
// Only mock databases supply this profile. Preserve existing users and manual unblocks.
export async function addBlockedDemo(db, { email, password, name, group }) {
  if (db.users.some((user) => user.email.toLowerCase() === email.toLowerCase())) return;
  const student = await newUser({ email, name, group, role: 'STUDENT' }, password);
  student.blocked = true;
  db.users.push(student);
}
export async function seed({ admin, student, blocked, now = Date.now() }) {
  const users = [
    await newUser({ ...admin, password: undefined, role: 'ADMIN', group: '' }, admin.password),
  ];
  if (student)
    users.push(await newUser({ ...student, password: undefined, role: 'STUDENT' }, student.password));
  const categories = [...new Set(catalog.map((b) => b.category))].map((name, i) => ({
    id: String(i + 1),
    name,
  }));
  const books = catalog.map((b, i) => ({
    ...b,
    id: String(b.id),
    qrCode: String(b.qrCode),
    categoryId: categories.find((c) => c.name === b.category).id,
    copies: 3 + (i % 4),
    added: dateAfter(now, i - 15),
    pdf: { sample: String(b.id) },
    popularity: 0,
  }));
  const loans = student
    ? [recordLoan(users[1], books[0], now - 9 * DAY, 5), recordLoan(users[1], books[1], now - DAY, 3)]
    : [];
  const db = { schema: 1, secret: secret(), users, categories, books, loans };
  if (blocked) await addBlockedDemo(db, blocked);
  return db;
}
export function recordLoan(user, book, now, days) {
  return {
    id: crypto.randomUUID(),
    studentId: user.id,
    studentName: user.name,
    bookId: book.id,
    title: book.title,
    issued: dateAfter(now, 0),
    due: dateAfter(now, days),
    returned: null,
    paid: false,
  };
}
export function loanView(loan, now) {
  const last = loan.returned || dateAfter(now, 0);
  const daysLeft = Math.round((Date.parse(loan.due) - Date.parse(last)) / DAY);
  const assessed = Math.max(0, -daysLeft) * 5;
  return {
    ...loan,
    daysLeft,
    status: loan.returned ? 'returned' : daysLeft < 0 ? 'late' : daysLeft <= 3 ? 'soon' : 'onTime',
    assessed,
    fine: loan.paid ? 0 : assessed,
  };
}
export function bookView(db, book) {
  const { pdf, readerContent, ...meta } = book;
  const issued = db.loans.filter((l) => l.bookId === book.id);
  return {
    ...meta,
    category: db.categories.find((c) => c.id === book.categoryId)?.name || '',
    available: book.copies - issued.filter((l) => !l.returned).length,
    popularity: issued.length,
    hasPdf: Boolean(pdf),
    sample: Boolean(pdf?.sample),
  };
}
export function pageOf(items, query, defaultSize = 6) {
  const size = Math.min(100, Math.max(1, Number(query.get('size')) || defaultSize));
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.max(1, Math.min(pages, Math.floor(Number(query.get('page')) || 1)));
  return { items: items.slice((page - 1) * size, page * size), total: items.length, page, pages };
}
export function textField(body, key, label, max = 180) {
  const value = String(body[key] ?? '').trim();
  if (!value || value.length > max)
    fail(422, 'Заполните поле «' + label + '» (до ' + max + ' символов).', key);
  return value;
}
export function positive(value, key, max = 9999) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > max)
    fail(422, 'Введите целое число от 1 до ' + max + '.', key);
  return n;
}
export function passwordField(password, key = 'password') {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128)
    fail(422, 'Пароль должен содержать от 8 до 128 символов.', key);
  return password;
}
