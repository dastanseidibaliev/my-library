// Text children are appended as text nodes. Only component code chooses tags and attributes.
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    node.setAttribute(name, value === true ? '' : String(value));
  }
  node.append(...children.flat().filter((child) => child != null && child !== false));
  return node;
}
export const box = (className, ...children) => el('div', { class: className }, ...children);
export const paragraph = (text, className) => el('p', { class: className }, text);
export const heading = (text) => el('h1', {}, text);
export const loadingView = () => el('p', { class: 'load', role: 'status' }, 'Загрузка…');
export const emptyView = (text) => paragraph(text, 'empty');
export function button(text, attrs = {}, className = 'outline-btn') {
  return el('button', { type: 'button', class: className, ...attrs }, text);
}
export function anchor(href, text, className = 'text-link', attrs = {}) {
  return el('a', { href, class: className, 'data-route': true, ...attrs }, text);
}
export function sectionView(title, ...children) {
  return el('section', { class: 'sheet' }, el('h2', {}, title), ...children);
}
export function pageControls({ page, pages }) {
  if (pages <= 1) return null;
  return box(
    'pagination',
    button('← Назад', { 'data-page': page - 1, disabled: page === 1 }),
    el('span', {}, page + ' / ' + pages),
    button('Далее →', { 'data-page': page + 1, disabled: page >= pages }),
  );
}
export function option(value, text, selected = false, doc = document) {
  const node = doc.createElement('option');
  node.value = String(value);
  node.textContent = text;
  node.defaultSelected = selected;
  return node;
}
