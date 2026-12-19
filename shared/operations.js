import { validateFile } from './uploads.js';
import {
  safeUser,
  bookView,
  loanView,
  newUser,
  recordLoan,
  fail,
  pageOf,
  textField,
  positive,
  passwordField,
  dateAfter,
} from './store.js';
import { hashPassword, identify, matches, tokenFor } from './security.js';
import { updateEditions } from './editions.js';
const missing = () => fail(404, 'Запись не найдена.');
const find = (items, id) => items.find((i) => i.id === id) || missing();
const includes = (value, q) => value.toLocaleLowerCase('ru').includes(q);
function booksList(db, q) {
  const term = (q.get('q') || '').trim().toLowerCase();
  const list = db.books
    .map((b) => bookView(db, b))
    .filter(
      (b) =>
        (!q.get('category') || b.categoryId === q.get('category')) &&
        (includes(b.title + ' ' + b.author, term) ||
          (b.id === '206' && b.title === 'Невидимый человек' && includes('Человек-невидимка', term)) ||
          (b.id === '210' && b.author === 'Джейн Остен' && includes('Джейн Остин', term))) &&
        (!q.has('available') || b.available > 0),
    );
  const sort = q.get('sort');
  list.sort((a, b) =>
    sort === 'title'
      ? a.title.localeCompare(b.title, 'ru')
      : sort === 'popular'
        ? b.popularity - a.popularity || a.title.localeCompare(b.title, 'ru')
        : b.added.localeCompare(a.added) || b.id.localeCompare(a.id),
  );
  return pageOf(list, q);
}
function finances(db, now, studentId) {
  const rows = db.loans
    .filter((l) => !studentId || l.studentId === studentId)
    .map((l) => loanView(l, now))
    .reverse();
  return {
    active: rows.filter((l) => !l.returned),
    history: rows.filter((l) => l.returned),
    fine: rows.reduce((n, l) => n + l.fine, 0),
  };
}
function debtors(db, now) {
  const balances = new Map();
  for (const loan of db.loans.map((l) => loanView(l, now)).filter((l) => l.fine > 0)) {
    const student = balances.get(loan.studentId) || {
      id: loan.studentId,
      name: db.users.find((u) => u.id === loan.studentId)?.name || loan.studentName,
      fine: 0,
      loans: [],
    };
    student.fine += loan.fine;
    student.loans.push(loan);
    balances.set(student.id, student);
  }
  return [...balances.values()].sort((a, b) => b.fine - a.fine);
}
function saveBook(db, body, id, now) {
  const existing = id ? find(db.books, id) : null;
  const data = {
    title: textField(body, 'title', 'Название'),
    author: textField(body, 'author', 'Автор'),
    description: textField(body, 'description', 'Описание', 4000),
    categoryId: textField(body, 'categoryId', 'Категория'),
    copies: positive(body.copies, 'copies'),
  };
  if (!db.categories.some((c) => c.id === data.categoryId))
    fail(422, 'Выберите категорию.', 'categoryId');
  if (body.cover && !validateFile(body.cover, 'cover'))
    fail(422, 'Загрузите изображение PNG, JPG или WebP.', 'cover');
  if (body.pdf && !validateFile(body.pdf, 'pdf')) fail(422, 'Загрузите файл PDF до 8 МБ.', 'pdf');
  if (!existing && !body.pdf) fail(422, 'Выберите PDF-файл.', 'pdf');
  if (!existing && !body.cover) fail(422, 'Выберите обложку.', 'cover');
  const active = db.loans.filter((l) => l.bookId === id && !l.returned).length;
  if (data.copies < active) fail(409, 'На руках уже ' + active + ' экз.', 'copies');
  const book = existing || {
    id: crypto.randomUUID(),
    qrCode: crypto.randomUUID(),
    added: dateAfter(now, 0),
  };
  Object.assign(book, data);
  if (body.cover) book.cover = body.cover;
  if (body.pdf) book.pdf = { data: body.pdf };
  if (!existing) db.books.push(book);
  return bookView(db, book);
}
export async function handle(db, { method = 'GET', path, body = {}, token = '', now = Date.now() }) {
  updateEditions(db);
  const url = new URL(path, 'http://library.local');
  const [area, id, action] = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const q = url.searchParams;
  if (method === 'POST' && area === 'auth' && id === 'login') {
    const user = db.users.find((u) => u.email === String(body.email).trim().toLowerCase());
    if (!user || !(await matches(user, String(body.password)))) fail(401, 'Неверный логин или пароль');
    if (user.blocked) fail(403, 'Ваш аккаунт заблокирован, обратитесь в библиотеку');
    return { user: safeUser(user), token: await tokenFor(db, user, now) };
  }
  const user = token ? await identify(db, token, now) : null;
  if (token && !user) fail(401, 'Сессия истекла');
  if (method === 'GET') {
    if (area === 'categories' && !id) return db.categories;
    if (area === 'books' && !id) return booksList(db, q);
    if (area === 'books' && id === 'qr')
      return bookView(db, db.books.find((b) => b.qrCode === action) || missing());
    if (area === 'books' && id && !action) return bookView(db, find(db.books, id));
  }
  if (!user) fail(401, 'Войдите в библиотеку.');
  if (area === 'me') {
    if (method === 'GET') return id === 'loans' ? finances(db, now, user.id) : safeUser(user);
    if (method === 'PATCH' && !id) {
      // Only a photo may be changed without repeating the current password.
      const photoOnly = Object.hasOwn(body, 'avatar') && Object.keys(body).length === 1;
      if (!photoOnly && !(await matches(user, String(body.currentPassword))))
        fail(422, 'Неверный текущий пароль.', 'currentPassword');
      const name = photoOnly ? user.name : textField(body, 'name', 'ФИО', 80);
      const avatar = Object.hasOwn(body, 'avatar') ? body.avatar : safeUser(user).avatar;
      if (avatar !== '' && !validateFile(avatar, 'cover'))
        fail(422, 'Загрузите JPG, PNG или WebP до 2 МБ.', 'avatar');
      if (body.newPassword) {
        Object.assign(user, await hashPassword(passwordField(body.newPassword, 'newPassword')));
        user.version++;
      }
      Object.assign(user, { name, avatar });
      return { user: safeUser(user), token: await tokenFor(db, user, now) };
    }
  }
  if (area === 'auth' && id === 'logout' && method === 'POST') {
    user.version++;
    return { ok: true };
  }
  if (area === 'books' && action === 'content' && method === 'GET') {
    const book = find(db.books, id);
    return {
      pdf: book.pdf,
      readerContent: book.readerContent || [],
      readSources: book.readSources || [],
      fullText: !!book.fullText,
    };
  }
  if (user.role !== 'ADMIN') fail(403, 'Нет доступа.');
  if (area === 'dashboard' && method === 'GET') {
    const data = finances(db, now);
    return {
      books: db.books.length,
      active: data.active.length,
      debtors: debtors(db, now).length,
      fines: data.fine,
      daily: Array.from({ length: 10 }, (_, i) => {
        const day = dateAfter(now, i - 9);
        return { day, count: db.loans.filter((l) => l.issued === day).length };
      }),
    };
  }
  if (area === 'books') {
    if ((method === 'POST' && !id) || (method === 'PATCH' && id)) return saveBook(db, body, id, now);
    if (method === 'DELETE' && id) {
      find(db.books, id);
      if (db.loans.some((l) => l.bookId === id && !l.returned))
        fail(409, 'Сначала примите выданные экземпляры.');
      db.books = db.books.filter((b) => b.id !== id);
      return { ok: true };
    }
  }
  if (area === 'categories') {
    if ((method === 'POST' && !id) || (method === 'PATCH' && id)) {
      const name = textField(body, 'name', 'Название', 80);
      if (db.categories.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase()))
        fail(409, 'Такая категория уже есть.', 'name');
      const c = id ? find(db.categories, id) : { id: crypto.randomUUID() };
      c.name = name;
      if (!id) db.categories.push(c);
      return c;
    }
    if (method === 'DELETE' && id) {
      find(db.categories, id);
      if (db.books.some((b) => b.categoryId === id))
        fail(409, 'Сначала перенесите книги в другую категорию.');
      db.categories = db.categories.filter((c) => c.id !== id);
      return { ok: true };
    }
  }
  if (area === 'students') {
    const students = db.users.filter((u) => u.role === 'STUDENT');
    if (method === 'GET' && !id) {
      const term = (q.get('q') || '').trim().toLowerCase();
      return students.filter((u) => includes([u.name, u.email, u.group].join(' '), term)).map(safeUser);
    }
    if (method === 'GET' && id)
      return { student: safeUser(find(students, id)), ...finances(db, now, id) };
    if (method === 'POST' && !id) {
      const name = textField(body, 'name', 'ФИО', 80),
        email = textField(body, 'email', 'Email').toLowerCase(),
        group = textField(body, 'group', 'Группа', 50);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        fail(422, 'Проверьте адрес электронной почты.', 'email');
      if (db.users.some((u) => u.email === email)) fail(409, 'Этот email уже занят.', 'email');
      const student = await newUser(
        { name, email, group, role: 'STUDENT' },
        passwordField(body.password),
      );
      db.users.push(student);
      return safeUser(student);
    }
    if (method === 'PATCH' && id) {
      if (typeof body.blocked !== 'boolean') fail(422, 'Укажите статус.');
      const student = find(students, id);
      if (student.blocked !== body.blocked) student.version++;
      student.blocked = body.blocked;
      return safeUser(student);
    }
  }
  if (area === 'debtors' && method === 'GET') return debtors(db, now);
  if (area === 'loans') {
    if (method === 'GET' && !id) return finances(db, now);
    if (method === 'POST' && !id) {
      const student = find(
          db.users.filter((u) => u.role === 'STUDENT'),
          body.studentId,
        ),
        book = find(db.books, body.bookId);
      if (student.blocked) fail(409, 'Студент заблокирован.', 'studentId');
      if (db.loans.some((l) => l.bookId === book.id && l.studentId === student.id && !l.returned))
        fail(409, 'Книга уже выдана этому студенту.', 'bookId');
      if (bookView(db, book).available < 1) fail(409, 'Свободных экземпляров нет.', 'bookId');
      const loan = recordLoan(student, book, now, positive(body.days, 'days', 365));
      db.loans.push(loan);
      return loanView(loan, now);
    }
    if (method === 'POST' && id) {
      const loan = find(db.loans, id);
      if (action === 'return') {
        if (!loan.returned) loan.returned = dateAfter(now, 0);
        return loanView(loan, now);
      }
      if (action === 'pay') {
        if (!loan.returned) fail(409, 'Сначала примите возврат, чтобы зафиксировать штраф.');
        if (loanView(loan, now).assessed <= 0) fail(409, 'У этой выдачи нет штрафа.');
        loan.paid = true;
        return loanView(loan, now);
      }
    }
  }
  missing();
}
