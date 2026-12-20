import { auth, booksApi, categoriesApi } from '../api/library.js';
import { session } from '../store/session.js';
import { landingPage } from '../routes/access.js';
import { asset, mock } from '../config.js';
import { routeUrl, field, formHtml, wireForm, debounce, listView } from '../ui/common.js';
import { heading, paragraph, anchor, box, el, option, pageControls } from '../ui/dom.js';
import { bookList, bookDetails } from '../ui/books.js';
import { guide, contacts, hero, shelf, noBookmarks } from '../ui/home.js';
import { savedBooks } from '../ui/saved.js';
export function about(root) {
  root.replaceChildren(heading('Как пользоваться LibraryHub'), guide(), contacts());
}
export async function favorites(root, ctx) {
  const books = await savedBooks();
  const text = ctx.user
    ? 'Ваши закладки в этом браузере.'
    : 'Гостевые закладки хранятся в этом браузере отдельно от профиля.';
  root.replaceChildren(
    heading('Избранное'),
    paragraph(text, 'lead'),
    books.length ? bookList(books) : noBookmarks(),
  );
}
export async function home(root, ctx) {
  const [fresh, popular] = await Promise.all([
    booksApi.list({ sort: 'new', size: 5 }),
    booksApi.list({ sort: 'popular', size: 10 }),
  ]);
  // Prefer a different title when books are tied by loan count.
  const newIds = new Set(fresh.items.map((b) => b.id));
  popular.items = popular.items
    .slice()
    .sort((a, b) => b.popularity - a.popularity || Number(newIds.has(a.id)) - Number(newIds.has(b.id)))
    .slice(0, 5);
  root.replaceChildren(
    hero(ctx.go),
    shelf('Новинки', fresh.items, 'new'),
    shelf('Популярные книги', popular.items, 'popular'),
    contacts(),
  );
}
export function filterBar(categories, q = new URLSearchParams()) {
  const search = el('input', {
    name: 'q',
    type: 'search',
    value: q.get('q') || '',
    placeholder: 'Название или автор',
  });
  const category = el(
    'select',
    { name: 'category' },
    option('', 'Все категории'),
    categories.map((c) => option(c.id, c.name, String(c.id) === q.get('category'))),
  );
  const sort = el(
    'select',
    { name: 'sort' },
    option('new', 'По дате'),
    option('title', 'По названию', q.get('sort') === 'title'),
    option('popular', 'Популярные', q.get('sort') === 'popular'),
  );
  const availability = el('input', { name: 'available', type: 'checkbox', checked: q.has('available') });
  return box(
    'filters',
    el('label', {}, 'Поиск', search),
    el('label', {}, 'Категория', category),
    el('label', {}, 'Сортировка', sort),
    el('label', { class: 'check' }, availability, 'В наличии'),
  );
}
export async function catalog(root, ctx) {
  const cats = await categoriesApi.list();
  const query = new URLSearchParams(ctx.query);
  const filters = filterBar(cats, query);
  const target = box('results');
  target.setAttribute('data-results', '');
  root.replaceChildren(heading('Каталог книг'), filters, target);
  query.set('size', '5');
  await wireCatalog(
    root,
    query,
    (data) =>
      [
        paragraph('Найдено книг: ' + data.total, 'muted'),
        bookList(data.items, 'По вашему запросу ничего не найдено'),
        pageControls(data),
      ].filter(Boolean),
    ctx,
  );
}
export async function wireCatalog(root, query, draw, ctx) {
  const target = root.querySelector('[data-results]');
  const refresh = listView(target, () => booksApi.list(query), draw);
  const update = async (key, value) => {
    if (!root.isConnected) return;
    if (value) query.set(key, value);
    else query.delete(key);
    if (key !== 'page') query.delete('page');
    ctx.replaceQuery(query);
    await refresh();
  };
  root.querySelector('[name=q]').oninput = debounce((e) => update('q', e.target.value));
  for (const key of ['category', 'sort'])
    root.querySelector('[name=' + key + ']').onchange = (e) => update(key, e.target.value);
  root.querySelector('[name=available]').onchange = (e) =>
    update('available', e.target.checked ? '1' : '');
  target.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-page]');
    if (btn) update('page', btn.dataset.page);
  });
  await refresh();
  return refresh;
}
export async function details(root, ctx, qr) {
  const book = await (qr ? booksApi.byQR(ctx.id) : booksApi.get(ctx.id));
  root.replaceChildren(anchor(routeUrl('/books'), '← Каталог'), bookDetails(book, ctx.user));
}
export function login(root, ctx) {
  root.innerHTML = `<div class="login-form standalone-form"><img src="${asset('logo.svg')}" width="50" height="50" alt=""><h1>Вход в библиотеку</h1><p>Аккаунт студента создаёт библиотекарь.</p>${formHtml(field('email', 'Email', 'email', '', 'required autocomplete="username"') + field('password', 'Пароль', 'password', '', 'required minlength="8" maxlength="128" autocomplete="current-password"'), 'Войти')}${mock ? '<div class="demo-logins"><p class="muted">Заполнить демо-данные</p><div class="table-actions"><button type="button" class="outline-btn" data-demo="student">Студент</button><button type="button" class="outline-btn" data-demo="admin">Администратор</button></div></div>' : ''}</div>`;
  if (mock)
    root.querySelectorAll('[data-demo]').forEach(
      (btn) =>
        (btn.onclick = async () => {
          try {
            const accounts = await auth.demoAccounts();
            const { email, password } = accounts[btn.dataset.demo];
            const f = root.querySelector('form');
            f.elements.email.value = email;
            f.elements.password.value = password;
            f.querySelector('button').focus();
          } catch {
            root.querySelector('.demo-logins').textContent =
              'Не удалось загрузить данные демо-аккаунтов.';
          }
        }),
    );
  wireForm(root.querySelector('form'), async (data) => {
    const result = await auth.login(data);
    session.set(result.token);
    ctx.setUser(result.user);
    ctx.go(landingPage(result.user.role), true);
  });
}
