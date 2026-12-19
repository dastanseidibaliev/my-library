import { request, staticJSON } from './client.js';

const segment = (value) => encodeURIComponent(String(value));
const search = (params) => new URLSearchParams(params).toString();

export const auth = {
  async login({ email, password }) {
    try {
      const result = await request(
        '/auth/login',
        'POST',
        { email: email.trim(), password },
        { anonymous: true },
      );
      if (!['STUDENT', 'ADMIN'].includes(result?.user?.role) || !result.token)
        throw Error('Проверьте формат ответа на вход в API.');
      return result;
    } catch (error) {
      if (error.status === 401) throw Error('Неверный логин или пароль');
      if (error.status === 403) throw Error('Ваш аккаунт заблокирован, обратитесь в библиотеку');
      throw error;
    }
  },
  logout: () => request('/auth/logout', 'POST', {}),
  demoAccounts: () => staticJSON('demo-accounts.json'),
  me: () => request('/me'),
  profile: (fields) => request('/me', 'PATCH', fields),
  myLoans: () => request('/me/loans'),
};

export const booksApi = {
  list: (params) => request('/books?' + search(params)),
  get: (id) => request('/books/' + segment(id)),
  byQR: (code) => request('/books/qr/' + segment(code)),
  content: (id) => request('/books/' + segment(id) + '/content'),
  available: (q) => booksApi.list({ available: 1, size: 100, q }),
  save: (id, fields) =>
    id ? request('/books/' + segment(id), 'PATCH', fields) : request('/books', 'POST', fields),
  remove: (id) => request('/books/' + segment(id), 'DELETE'),
};

export const categoriesApi = {
  list: () => request('/categories'),
  save: (id, fields) =>
    id ? request('/categories/' + segment(id), 'PATCH', fields) : request('/categories', 'POST', fields),
  remove: (id) => request('/categories/' + segment(id), 'DELETE'),
};

export const studentsApi = {
  list: (q) => request('/students?' + search({ q })),
  get: (id) => request('/students/' + segment(id)),
  add: (fields) => request('/students', 'POST', fields),
  block: (id, blocked) => request('/students/' + segment(id), 'PATCH', { blocked }),
};

export const loansApi = {
  dashboard: () => request('/dashboard'),
  list: () => request('/loans'),
  debtors: () => request('/debtors'),
  issue: ({ studentId, bookId, days }) =>
    request('/loans', 'POST', { studentId, bookId, days: Number(days) }),
  acceptReturn: (id) => request('/loans/' + segment(id) + '/return', 'POST', {}),
  markPaid: (id) => request('/loans/' + segment(id) + '/pay', 'POST', {}),
};

export const readingApi = {
  edits: () => staticJSON('reading-edits.json'),
  text: (id, part) => request('/text/' + segment(id) + '?' + search({ part })),
  comments: (id) => request('/comments/' + segment(id)),
  post: (id, fields) => request('/comments/' + segment(id), 'POST', fields),
  pending: (id, moderationKey) =>
    request('/moderation/' + segment(id), 'GET', undefined, { moderationKey }),
  moderate: (id, moderationKey, fields) =>
    request('/moderation/' + segment(id), 'POST', fields, { moderationKey }),
};
