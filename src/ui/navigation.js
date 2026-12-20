import { asset } from '../config.js';
import { routeUrl } from './common.js';
import { el, box, anchor, button } from './dom.js';
import { svgIcon } from './icons.js';
import { portrait } from './avatar.js';

function brand() {
  return anchor(
    routeUrl('/'),
    [el('img', { src: asset('logo.svg'), alt: '' }), el('span', {}, 'Library', el('span', {}, 'Hub'))],
    'brand',
  );
}
function menu(user, path) {
  function item(url, name) {
    const active = path === url || (url !== '/' && path.startsWith(url + '/'));
    return anchor(routeUrl(url), name, null, { 'aria-current': active ? 'page' : null });
  }
  return el(
    'nav',
    { 'aria-label': 'Главное меню' },
    item('/', 'Главная'),
    item('/books', 'Каталог'),
    user?.role === 'ADMIN' ? item('/admin', 'Управление') : item('/about', 'О библиотеке'),
    user && item('/profile', user.role === 'STUDENT' ? 'Мои книги' : 'Профиль'),
  );
}
function account(user) {
  if (!user) return anchor(routeUrl('/login'), [svgIcon('user', 17), 'Войти'], 'primary-btn signin');
  return [
    anchor(routeUrl('/profile'), portrait(user), 'account', {
      title: 'Мой профиль',
      'aria-label': 'Мой профиль',
    }),
    button(svgIcon('logout'), { id: 'logout', 'aria-label': 'Выйти', title: 'Выйти' }, 'icon-btn'),
  ];
}
function userMenu(user, path, dark) {
  const saved = anchor(
    routeUrl('/saved'),
    svgIcon('bookmark', 21),
    path === '/saved' ? 'icon-btn chosen' : 'icon-btn',
    { 'aria-label': 'Избранное', title: 'Избранное' },
  );
  const theme = button(
    svgIcon(dark ? 'sun' : 'moon', 21),
    { id: 'theme', 'aria-label': 'Переключить тему', title: dark ? 'Светлая тема' : 'Тёмная тема' },
    'icon-btn',
  );
  return box('nav-user', saved, theme, el('i'), account(user));
}
export function navigation(user, path, theme) {
  return box('nav-inner container', brand(), menu(user, path), userMenu(user, path, theme === 'dark'));
}
