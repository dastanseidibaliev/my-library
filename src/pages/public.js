import { auth, booksApi, categoriesApi } from '../api/library.js';
import { session } from '../store/session.js';
import { landingPage } from '../routes/access.js';
import { asset, mock } from '../config.js';
import {
  esc,
  mark,
  routeUrl,
  link,
  cover,
  card,
  field,
  formHtml,
  wireForm,
  options,
  pagination,
  debounce,
  empty,
  listView,
  loading,
} from '../ui/common.js';
import { coast } from '../ui/coast.js';
import { icon } from '../ui/icons.js';
import { savedBooks } from '../ui/saved.js';
function contacts() {
  return `<section class="contacts sheet"><h2>О библиотеке</h2>
 <div class="contact-row"><div>${icon('pin')}<span>Бишкек, Учебная улица, 1</span></div><div>${icon('clock')}<span>Пн–Пт, 09:00–17:00</span></div><div>${icon('mail')}<a href="mailto:library@example.org">library@example.org</a></div></div>
 <p class="muted">Учебный проект группы ПвКС-24-9. Контакты приведены для примера.</p></section>`;
}
export function about(root) {
  root.innerHTML = `<h1>Как пользоваться LibraryHub</h1><div class="about-grid">
 <article class="sheet"><h2>Поиск книг</h2><p>В каталоге можно искать по названию и автору. Если у вас есть бумажная книга, откройте её QR-код камерой телефона.</p>${link('/books', 'Открыть каталог →')}</article>
 <article class="sheet"><h2>Чтение онлайн</h2><p>Войдите под аккаунтом, который выдал библиотекарь. Откройте книгу и нажмите «Читать онлайн». Читалка запомнит последнюю страницу на этом устройстве.</p></article>
 <article class="sheet"><h2>Бумажные книги</h2><p>Получить и вернуть экземпляр можно у библиотекаря. Дата возврата и начисленные штрафы видны в разделе «Мои книги».</p></article></div>${contacts()}`;
}
export async function favorites(root, ctx) {
  const books = await savedBooks();
  root.innerHTML = `<h1>Избранное</h1><p class="lead">${ctx.user ? 'Ваши закладки в этом браузере.' : 'Гостевые закладки хранятся в этом браузере отдельно от профиля.'}</p>
 ${books.length ? `<div class="book-list">${books.map(card).join('')}</div>` : `<div class="sheet blank">${icon('bookmark', 38)}<h2>Здесь пока нет книг</h2><p>Нажмите на закладку на обложке, чтобы добавить книгу.</p>${link('/books', 'Перейти в каталог', 'primary-btn')}</div>`}`;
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
  const shelf = (
    title,
    data,
    sort,
  ) => `<section class="shelf"><div class="section-heading"><h2>${title}</h2>
 <a data-route class="text-link" href="${routeUrl('/books?sort=' + sort)}">Весь каталог ${icon('arrow', 18)}</a></div>
 ${data.items.length ? `<div class="book-list">${data.items.map(card).join('')}</div>` : empty('В каталоге пока нет книг')}</section>`;
  root.innerHTML = `<section class="hero"><div class="scene">${coast()}</div>
 <div class="hero-content"><h1>Что почитаем <br><em>сегодня?</em></h1>
 <form class="quick-search" role="search">${icon('search', 21)}<input type="search" name="q" autocomplete="off" placeholder="Название книги или автор" aria-label="Название книги или автор"><button type="submit" class="primary-btn">Найти</button></form>
 </div></section>${shelf('Новинки', fresh, 'new')}${shelf('Популярные книги', popular, 'popular')}${contacts()}`;
  root.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    const term = e.target.elements.q.value.trim();
    ctx.go(term ? '/books?' + new URLSearchParams({ q: term }) : '/books');
  };
}
export function filterBar(categories, q = new URLSearchParams()) {
  return `<div class="filters"><label>Поиск<input name="q" type="search" value="${esc(q.get('q'))}" placeholder="Название или автор"></label><label>Категория<select name="category"><option value="">Все категории</option>${options(categories, q.get('category'))}</select></label><label>Сортировка<select name="sort"><option value="new">По дате</option><option value="title" ${q.get('sort') === 'title' ? 'selected' : ''}>По названию</option><option value="popular" ${q.get('sort') === 'popular' ? 'selected' : ''}>Популярные</option></select></label><label class="check"><input name="available" type="checkbox" ${q.has('available') ? 'checked' : ''}>В наличии</label></div>`;
}
export async function catalog(root, ctx) {
  const cats = await categoriesApi.list();
  const query = new URLSearchParams(ctx.query);
  root.innerHTML =
    '<h1>Каталог книг</h1>' + filterBar(cats, query) + '<div data-results>' + loading + '</div>';
  query.set('size', '5');
  await wireCatalog(
    root,
    query,
    (data) =>
      `<p class="muted">Найдено книг: ${esc(data.total)}</p>${data.total ? '<div class="book-list">' + data.items.map(card).join('') + '</div>' : empty('По вашему запросу ничего не найдено')}${pagination(data)}`,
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
  root.innerHTML = `${link('/books', '← Каталог')}<article class="detail"><div class="detail-cover">${cover(book)}</div><div><span class="category">${esc(book.category)}</span><h1>${esc(book.title)}</h1><p class="detail-author">${esc(book.author)}</p><p>${esc(book.description)}</p><strong>Свободных экземпляров: ${esc(book.available)} из ${esc(book.copies)}</strong>${book.sample ? '<p class="muted">В PDF доступен учебный обзор произведения.</p>' : ''}<div class="detail-actions">${ctx.user ? link('/books/' + book.id + '/read', 'Читать онлайн', 'primary-btn') : link('/login', 'Войдите, чтобы читать онлайн', 'primary-btn')}${mark(book)}</div></div></article>`;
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
