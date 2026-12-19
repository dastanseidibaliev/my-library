import { asset, hashRoutes } from './config.js';
import { auth } from './api/library.js';
import { session, sessionKey } from './store/session.js';
import { resolveRoute } from './routes/access.js';
import { esc, link, loading, toast, routeUrl, errorText, onCoverError } from './ui/common.js';
import { icon } from './ui/icons.js';
import { avatar } from './ui/avatar.js';
import { selectShelf, toggleMark } from './ui/saved.js';
import { home, catalog, details, login, favorites, about } from './pages/public.js';
import { profile } from './pages/profile.js';
import { reader } from './pages/reader.js';
import { dashboard, adminBooks, categories, students, loans } from './pages/admin.js';
const adminPages = {
  '/admin': dashboard,
  '/admin/books': adminBooks,
  '/admin/categories': categories,
  '/admin/students': students,
  '/admin/loans': loans,
};
let theme = localStorage.getItem('lh-theme') || 'light';
let user = null,
  version = 0,
  dispose = [];
const current = () =>
  new URL(
    hashRoutes ? location.hash.slice(1) || '/' : location.pathname + location.search,
    location.origin,
  );
function nav() {
  document.documentElement.dataset.theme = theme;
  selectShelf(user);
  const path = current().pathname;
  const item = (url, title) =>
    `<a data-route href="${routeUrl(url)}" ${(url === '/' ? path === '/' : path === url || path.startsWith(url + '/')) ? 'aria-current="page"' : ''}>${title}</a>`;
  const me = user
    ? `<a data-route class="account" title="Мой профиль" aria-label="Мой профиль" href="${routeUrl('/profile')}">${avatar(user)}</a>
   <button id="logout" class="icon-btn" aria-label="Выйти" title="Выйти">${icon('logout')}</button>`
    : `<a data-route href="${routeUrl('/login')}" class="primary-btn signin">${icon('user', 17)}Войти</a>`;
  const dark = theme === 'dark';
  document.getElementById('nav').innerHTML =
    `<div class="nav-inner container"><a data-route href="${routeUrl('/')}" class="brand"><img src="${asset('logo.svg')}" alt=""><span>Library<span>Hub</span></span></a>
  <nav aria-label="Главное меню">${item('/', 'Главная')}${item('/books', 'Каталог')}${user?.role === 'ADMIN' ? item('/admin', 'Управление') : item('/about', 'О библиотеке')}${user ? item('/profile', user.role === 'STUDENT' ? 'Мои книги' : 'Профиль') : ''}</nav>
  <div class="nav-user"><a data-route href="${routeUrl('/saved')}" aria-label="Избранное" title="Избранное" class="icon-btn ${path === '/saved' ? 'chosen' : ''}">${icon('bookmark', 21)}</a>
  <button id="theme" class="icon-btn" aria-label="Переключить тему" title="${dark ? 'Светлая тема' : 'Тёмная тема'}">${icon(dark ? 'sun' : 'moon', 21)}</button>
  <i></i>${me}</div></div>`;
  document.getElementById('theme').onclick = () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('lh-theme', theme);
    nav();
  };
  const logout = document.getElementById('logout');
  if (logout)
    logout.onclick = async () => {
      logout.disabled = true;
      try {
        await auth.logout();
      } catch (e) {
        if (e.status === 401) return;
        toast('Вы вышли на этом устройстве. Сервер не подтвердил выход.');
      }
      session.clear();
      user = null;
      go('/', true);
    };
  document.querySelector('footer a').href = routeUrl('/books');
}
function go(path, replace = false) {
  history[replace ? 'replaceState' : 'pushState'](null, '', routeUrl(path));
  return render();
}
function errorPage(root, code, text) {
  root.innerHTML = `<section class="sheet"><h1>${code}</h1><p>${esc(text)}</p>${link('/', 'На главную', 'primary-btn')}</section>`;
}
async function render() {
  const n = ++version;
  for (const fn of dispose.splice(0)) fn();
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  nav();
  const u = current();
  const { path, redirect, view, id } = resolveRoute(u.pathname, user?.role);
  if (redirect) return go(redirect, true);
  const host = document.getElementById('page');
  host.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'route-view';
  root.innerHTML = loading;
  host.append(root);
  window.scrollTo(0, 0);
  const ctx = {
    user,
    query: u.searchParams,
    go,
    setUser: (value) => {
      user = value;
      nav();
    },
    refresh: render,
    replaceQuery: (query) => {
      if (n === version)
        history.replaceState(null, '', routeUrl(path + (String(query) ? '?' + query : '')));
    },
    onExit: (fn) => {
      if (n === version) dispose.push(fn);
      else fn();
    },
  };
  try {
    if (Object.hasOwn(adminPages, path)) await adminPages[path](root, ctx);
    else if (path === '/') await home(root, ctx);
    else if (path === '/saved') await favorites(root, ctx);
    else if (path === '/about') about(root);
    else if (path === '/login') login(root, ctx);
    else if (path === '/books') await catalog(root, ctx);
    else if (path === '/profile') await profile(root, ctx);
    else if (path === '/403') errorPage(root, 403, 'У вас нет доступа к этой странице.');
    else if (view === 'reader') await reader(root, { ...ctx, id });
    else if (view === 'qr' || view === 'book') await details(root, { ...ctx, id }, view === 'qr');
    else errorPage(root, 404, 'Страница не найдена.');
  } catch (e) {
    if (n !== version) return;
    if (e.status === 403) errorPage(root, 403, 'У вас нет доступа к этой странице.');
    else if (e.status === 404) errorPage(root, 404, 'Запись не найдена.');
    else {
      root.innerHTML =
        '<p class="error" role="alert">' +
        errorText(e) +
        '</p><button class="outline-btn">Повторить</button>';
      root.querySelector('button').onclick = render;
    }
  }
  if (n === version)
    document.title = (root.querySelector('h1')?.textContent || 'Библиотека') + ' · LibraryHub';
}
document.addEventListener('click', (event) => {
  const mark = event.target.closest('button[data-mark]');
  if (mark) {
    try {
      const active = toggleMark(mark);
      toast(active ? 'Книга добавлена в избранное' : 'Книга убрана из избранного');
      if (current().pathname === '/saved') render();
    } catch {
      toast('Браузер не разрешил сохранить изменения.');
    }
    return;
  }
  const a = event.target.closest('a[data-route]');
  if (!a || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
    return;
  event.preventDefault();
  const u = new URL(a.href);
  go(hashRoutes ? u.hash.slice(1) : u.pathname + u.search);
});
document.addEventListener('error', onCoverError, true);
window.addEventListener('popstate', render);
window.addEventListener('library-expired', () => {
  user = null;
  toast('Сессия истекла');
  go('/login', true);
});
window.addEventListener('storage', (e) => {
  if (e.key === sessionKey || e.key === null) boot();
});
async function boot() {
  try {
    const token = session.get();
    const profile = token ? await auth.me() : null;
    if (session.get() !== token) return;
    user = profile;
  } catch (e) {
    if (e.status === 401) return;
    toast(e.message);
    user = null;
  }
  await render();
}
boot();
