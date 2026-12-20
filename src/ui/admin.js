import { el, box, anchor, heading, button, loadingView } from './dom.js';
import { routeUrl, toast, wireForm } from './common.js';
import { formView } from './forms.js';
import { dialog } from './dialog.js';

const areas = [
  ['/admin', 'Обзор'],
  ['/admin/books', 'Книги'],
  ['/admin/categories', 'Категории'],
  ['/admin/students', 'Студенты'],
  ['/admin/loans', 'Выдача и возврат'],
];
export function adminHeader(title, path) {
  const tabs = areas.map(([url, name]) => anchor(routeUrl(url), name, path === url ? 'selected' : ''));
  return [
    el('nav', { class: 'section-tabs', 'aria-label': 'Разделы администратора' }, tabs),
    heading(title),
  ];
}
export function actionButton(label, action, id = '', cls = 'outline-btn') {
  return button(label, { 'data-action': action, 'data-id': id }, cls);
}
export function toolbar(label, action = 'add', extra) {
  return box('toolbar', actionButton(label, action, '', 'primary-btn'), extra);
}
export function listContainer() {
  return el('div', { 'data-list': true }, loadingView());
}
export function actions(root, handler) {
  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('button[data-action]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    try {
      await handler(btn.dataset.action, btn.dataset.id);
    } catch (error) {
      toast(error.message);
    } finally {
      btn.disabled = false;
    }
  });
}
export function editor(title, fields, onSave, submit = 'Сохранить') {
  const form = formView(fields, submit);
  const d = dialog(title, form);
  wireForm(form, async (body) => {
    await onSave(body);
    d.close();
  });
}
