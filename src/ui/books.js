import { asset } from '../config.js';
import { editions, coverPath } from '../../shared/editions.js';
import { routeUrl } from './common.js';
import { el, box, anchor, emptyView, paragraph, heading } from './dom.js';
import { bookmark } from './saved.js';

export function coverAttributes(book) {
  const src = book.cover || '/book-icon.svg';
  const original = Object.hasOwn(editions, book.id) && src === coverPath(book.id);
  return {
    class: 'cover-image',
    loading: 'lazy',
    referrerpolicy: 'no-referrer',
    'data-edition': original ? book.id : null,
    src: /^(data:image\/|https?:\/\/)/i.test(src) ? src : asset(src),
    alt: 'Обложка книги «' + book.title + '»',
  };
}
export function onCoverError(event) {
  const img = event.target;
  if (!img.matches?.('img.cover-image')) return;
  const id = img.dataset.edition;
  if (id) {
    delete img.dataset.edition;
    if (Object.hasOwn(editions, id)) {
      img.src = editions[id].image;
      return;
    }
  }
  if (img.getAttribute('src') !== asset('book-icon.svg')) img.src = asset('book-icon.svg');
}
function availability({ available, copies }) {
  return el(
    'span',
    { class: available ? 'availability' : 'availability unavailable' },
    available ? 'Свободно ' + available + ' из ' + copies : 'Все экземпляры выданы',
  );
}
function bookCard(book) {
  const url = routeUrl('/books/' + book.id);
  const cover = anchor(url, el('img', coverAttributes(book)), 'cover-wrap');
  const info = box(
    'book-info',
    el('h3', {}, anchor(url, book.title, '')),
    paragraph(book.author),
    availability(book),
  );
  return el('article', { class: 'book' }, box('book-art', cover, bookmark(book)), info);
}
export function bookList(books, message = 'В каталоге пока нет книг') {
  return books.length ? box('book-list', books.map(bookCard)) : emptyView(message);
}
function readButton(book, user) {
  return user
    ? anchor(routeUrl('/books/' + book.id + '/read'), 'Читать онлайн', 'primary-btn')
    : anchor(routeUrl('/login'), 'Войдите, чтобы читать онлайн', 'primary-btn');
}
export function bookDetails(book, user) {
  const info = el(
    'div',
    {},
    el('span', { class: 'category' }, book.category),
    heading(book.title),
    paragraph(book.author, 'detail-author'),
    paragraph(book.description),
    el('strong', {}, 'Свободных экземпляров: ', book.available, ' из ', book.copies),
    book.sample && paragraph('В PDF доступен учебный обзор произведения.', 'muted'),
    box('detail-actions', readButton(book, user), bookmark(book)),
  );
  return el('article', { class: 'detail' }, box('detail-cover', el('img', coverAttributes(book))), info);
}
