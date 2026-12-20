import { el, box, button, option, paragraph, anchor } from './dom.js';
import { mock } from '../config.js';
import { routeUrl } from './common.js';

export function pdfControls() {
  const zoom = el(
    'select',
    { 'data-zoom': true },
    [80, 100, 125, 150].map((n) => option(n / 100, n + '%', n === 100)),
  );
  return box(
    'pdf-tools',
    button('← Назад', { 'data-prev': true }),
    el('span', { 'data-count': true, 'aria-live': 'polite' }),
    button('Далее →', { 'data-next': true }),
    el('label', {}, 'Масштаб ', zoom),
  );
}
export function pdfText() {
  return el(
    'details',
    { class: 'pdf-text' },
    el('summary', {}, 'Текст текущей страницы'),
    el('p', { 'data-text': true }),
  );
}
export function modeControls({ full, allowFull, volumes, part }) {
  const select =
    volumes &&
    el(
      'select',
      { 'aria-label': 'Том' },
      volumes.map((name, i) => option(i, name, i === part)),
    );
  return box(
    'pdf-tools',
    button(full ? 'Вернуться к обзору' : 'Обзор', { 'data-mode': true }),
    allowFull ? button('Полный текст', { 'data-full': true }) : null,
    select,
  );
}
export function paper(text, page, total) {
  const nav = box(
    'reading-nav',
    button('← Назад', { 'data-turn': -1, disabled: page <= 0 }),
    el('span', {}, page + 1 + ' / ' + total),
    button('Далее →', { 'data-turn': 1, disabled: page >= total - 1 }),
  );
  return box('reader-paper', paragraph(text, 'reading-text'), nav);
}
export function editControls() {
  return box(
    'pdf-tools',
    button('Изменить страницу', { 'data-edit': true }),
    button('Отменить правку', { 'data-undo': true }),
    button('Экспорт правок', { 'data-export': true }),
  );
}
function sources(list) {
  const links = list
    .filter((s) => s.url.startsWith('https://'))
    .map((s) =>
      el(
        'p',
        {},
        el('a', { class: 'text-link', rel: 'noopener', target: '_blank', href: s.url }, s.label, ' ↗'),
      ),
    );
  return box('sheet', el('h2', {}, 'Источники текста'), links);
}
export function readerView(book, data) {
  const label = data.pdf.sample || book.sample ? 'PDF · учебный обзор произведения' : 'PDF книги';
  const nodes = [
    anchor(routeUrl('/books/' + book.id), '← Карточка книги'),
    el('h1', { class: 'reader-title' }, book.title),
    paragraph(book.author + ' · ' + label, 'lead'),
    el('section', { class: 'pdf-panel' }),
  ];

  if (data.readerContent?.length)
    nodes.push(
      el(
        'details',
        { class: 'sheet' },
        el('summary', {}, 'Текстовый режим и редактор обзора'),
        el('div', { 'data-notes': true }),
      ),
    );
  if (data.readSources?.length) nodes.push(sources(data.readSources));
  if (!mock) nodes.push(el('section', { class: 'sheet', 'data-comments': true }));
  return nodes;
}
