import { asset } from '../config.js';
import { routeUrl } from './common.js';
import { el, box, paragraph, button, anchor } from './dom.js';
import { svgIcon } from './icons.js';
import { bookList } from './books.js';

export function contacts() {
  const address = el('div', {}, svgIcon('pin'), el('span', {}, 'Бишкек, Учебная улица, 1'));
  const hours = el('div', {}, svgIcon('clock'), el('span', {}, 'Пн–Пт, 09:00–17:00'));
  const email = el(
    'div',
    {},
    svgIcon('mail'),
    el('a', { href: 'mailto:library@example.org' }, 'library@example.org'),
  );
  return el(
    'section',
    { class: 'contacts sheet' },
    el('h2', {}, 'О библиотеке'),
    box('contact-row', address, hours, email),
    paragraph('Учебный проект группы ПвКС-24-9. Контакты приведены для примера.', 'muted'),
  );
}
function tip(title, text, action) {
  return el('article', { class: 'sheet' }, el('h2', {}, title), paragraph(text), action);
}
export function guide() {
  return box(
    'about-grid',
    tip(
      'Поиск книг',
      'В каталоге можно искать по названию и автору. Если у вас есть бумажная книга, откройте её QR-код камерой телефона.',
      anchor(routeUrl('/books'), 'Открыть каталог →'),
    ),
    tip(
      'Чтение онлайн',
      'Войдите под аккаунтом, который выдал библиотекарь. Откройте книгу и нажмите «Читать онлайн». Читалка запомнит последнюю страницу на этом устройстве.',
    ),
    tip(
      'Бумажные книги',
      'Получить и вернуть экземпляр можно у библиотекаря. Дата возврата и начисленные штрафы видны в разделе «Мои книги».',
    ),
  );
}
export function noBookmarks() {
  return box(
    'sheet blank',
    svgIcon('bookmark', 38),
    el('h2', {}, 'Здесь пока нет книг'),
    paragraph('Нажмите на закладку на обложке, чтобы добавить книгу.'),
    anchor(routeUrl('/books'), 'Перейти в каталог', 'primary-btn'),
  );
}
export function shelf(title, books, sort) {
  const more = anchor(routeUrl('/books?sort=' + sort), ['Весь каталог ', svgIcon('arrow', 18)]);
  return el(
    'section',
    { class: 'shelf' },
    box('section-heading', el('h2', {}, title), more),
    bookList(books),
  );
}
function quickSearch(go) {
  const hint = 'Название книги или автор';
  const input = el('input', {
    type: 'search',
    name: 'q',
    autocomplete: 'off',
    placeholder: hint,
    'aria-label': hint,
  });
  const form = el(
    'form',
    { class: 'quick-search', role: 'search' },
    svgIcon('search', 21),
    input,
    button('Найти', { type: 'submit' }, 'primary-btn'),
  );
  form.onsubmit = (event) => {
    event.preventDefault();
    const q = input.value.trim();
    go(q ? '/books?' + new URLSearchParams({ q }) : '/books');
  };
  return form;
}
export function hero(go) {
  const scene = box('scene', el('img', { class: 'coast', src: asset('coast.svg'), alt: '' }));
  const title = el('h1', {}, 'Что почитаем ', el('br'), el('em', {}, 'сегодня?'));
  return el('section', { class: 'hero' }, scene, box('hero-content', title, quickSearch(go)));
}
