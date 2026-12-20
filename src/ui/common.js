import { validateFile } from '../../shared/uploads.js';
import { checkFields } from '../utils/validation.js';

import { base, hashRoutes } from '../config.js';

export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const routeUrl = (path) => (hashRoutes ? base + '#' + path : base.replace(/\/$/, '') + path);
export function link(path, label, cls = 'text-link') {
  return '<a data-route class="' + cls + '" href="' + esc(routeUrl(path)) + '">' + esc(label) + '</a>';
}
export const money = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' сом';
export const date = (s) =>
  s ? new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC' }).format(new Date(s + 'T00:00:00Z')) : '—';
export const statuses = {
  onTime: 'В срок',
  soon: 'Осталось до 3 дней',
  late: 'Просрочено',
  returned: 'Возвращена',
};
export const errorText = (e) => esc(e.message || 'Не удалось выполнить действие.');
export function toast(text) {
  const root = document.getElementById('notice');
  root.textContent = text;
  root.className = 'toast';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    root.className = '';
    root.textContent = '';
  }, 4200);
}
export const empty = (text) => '<p class="empty">' + esc(text) + '</p>';
export const loading = '<p class="load" role="status">Загрузка…</p>';
export function options(items, value = '', label = 'name') {
  return items
    .map(
      (i) =>
        `<option value="${esc(i.id)}" ${String(i.id) === String(value) ? 'selected' : ''}>${esc(i[label])}</option>`,
    )
    .join('');
}
export function field(name, label, type = 'text', value = '', attrs = 'required') {
  const content =
    type === 'textarea'
      ? `<textarea name="${name}" ${attrs}>${esc(value)}</textarea>`
      : `<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}>`;
  return wrap(name, label, content);
}
let fieldNumber = 0;
export function wrap(name, label, input) {
  const id = 'field-' + ++fieldNumber;
  const control = input.replace(
    /^<(input|select|textarea)\b/,
    '<$1 id="' + id + '" aria-describedby="' + id + '-error"',
  );
  return `<div class="field"><label for="${id}">${esc(label)}</label>${control}<small class="field-error" id="${id}-error" data-field="${name}" aria-live="polite"></small></div>`;
}
export function pagination(data) {
  return data.pages <= 1
    ? ''
    : `<div class="pagination"><button class="outline-btn" data-page="${data.page - 1}" ${data.page === 1 ? 'disabled' : ''}>← Назад</button><span>${data.page} / ${data.pages}</span><button class="outline-btn" data-page="${data.page + 1}" ${data.page >= data.pages ? 'disabled' : ''}>Далее →</button></div>`;
}
export function debounce(fn, ms = 380) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
export function modal(title, html) {
  const d = document.createElement('dialog');
  d.className = 'lh-dialog';
  d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="dialog-head"><h2>${esc(title)}</h2><button class="outline-btn" data-close aria-label="Закрыть">×</button></div>${html}`;
  document.body.append(d);
  d.querySelector('[data-close]').onclick = () => d.close();
  d.addEventListener('close', () => d.remove(), { once: true });
  d.showModal();
  return d;
}
export function confirmAction(title, message, actionLabel = 'Подтвердить') {
  return new Promise((resolve) => {
    const d = modal(
      title,
      `<p>${esc(message)}</p><div class="table-actions"><button id="cancel" class="outline-btn">Отмена</button><button id="accept" class="primary-btn">${esc(actionLabel)}</button></div>`,
    );
    d.querySelector('#cancel').focus();
    d.querySelector('#cancel').onclick = () => d.close();
    d.querySelector('#accept').onclick = () => d.close('yes');
    d.addEventListener('close', () => resolve(d.returnValue === 'yes'), { once: true });
  });
}
export function formHtml(fields, submit) {
  return `<form novalidate class="library-form">${fields}<p class="form-error" role="alert"></p><button type="submit" class="primary-btn">${esc(submit)}</button></form>`;
}
export function wireForm(form, onSubmit) {
  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[type=submit]');
    if (form.dataset.busy || submit.disabled) return;
    const errorBox = form.querySelector('.form-error');
    const show = (key, msg) => {
      const field = key && form.querySelector('[data-field="' + CSS.escape(key) + '"]');
      (field || errorBox).textContent = msg;
      if (field) form.elements.namedItem(key)?.setAttribute('aria-invalid', 'true');
    };
    form.querySelectorAll('.field-error,.form-error').forEach((el) => (el.textContent = ''));
    form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
    const invalid = checkFields(form.elements);
    if (invalid.size) {
      for (const [key, message] of invalid) show(key, message);
      form.elements.namedItem(invalid.keys().next().value)?.focus();
      return;
    }
    const label = submit.textContent;
    form.dataset.busy = '1';
    submit.disabled = true;
    submit.textContent = label === 'Войти' ? 'Вход…' : 'Сохранение…';
    try {
      await onSubmit(Object.fromEntries(new FormData(form)), form);
    } catch (e) {
      show(e.field, e.message || 'Не удалось выполнить действие.');
      if (e.field) form.elements.namedItem(e.field)?.focus();
    } finally {
      delete form.dataset.busy;
      submit.disabled = Boolean(form.querySelector('select:disabled'));
      submit.textContent = label;
    }
  };
}
export async function readUpload(file, kind) {
  if (!file?.name && !file?.size) return undefined;
  const pdf = kind === 'pdf';
  const valid = pdf
    ? file.type === 'application/pdf'
    : ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
  if (!file.size || !valid || file.size > (pdf ? 8 : 2) * 1024 * 1024)
    throw Object.assign(Error(pdf ? 'Выберите PDF до 8 МБ.' : 'Выберите JPG, PNG или WebP до 2 МБ.'), {
      field: kind,
    });
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      if (!validateFile(r.result, kind)) {
        reject(
          Object.assign(Error(pdf ? 'Файл не является PDF.' : 'Неверный формат изображения.'), {
            field: kind,
          }),
        );
        return;
      }
      resolve(r.result);
    };
    r.onerror = () => reject(Object.assign(Error('Ошибка чтения файла.'), { field: kind }));
    r.readAsDataURL(file);
  });
}
export function timeline(loans, msg = 'Записей пока нет') {
  if (!loans.length) return empty(msg);
  return `<div class="table-wrapper"><table class="admin-table"><thead><tr><th>Книга</th><th>Выдана</th><th>Срок</th><th>Статус</th><th>Возврат</th><th>Штраф</th></tr></thead><tbody>${loans.map((l) => `<tr><td>${esc(l.title)}</td><td>${date(l.issued)}</td><td>${date(l.due)}</td><td><span class="due ${esc(l.status)}">${esc(statuses[l.status])}</span></td><td>${date(l.returned)}</td><td>${l.paid ? 'Оплачен' : money(l.fine)}</td></tr>`).join('')}</tbody></table></div>`;
}
export function section(title, contents) {
  return `<section class="sheet"><h2>${esc(title)}</h2>${contents}</section>`;
}
export function listView(root, load, draw) {
  let sequence = 0;
  return async () => {
    const n = ++sequence;
    root.setAttribute('aria-busy', 'true');
    try {
      const data = await load();
      if (n === sequence && root.isConnected) {
        const result = draw(data);
        if (Array.isArray(result)) root.replaceChildren(...result);
        else root.innerHTML = result;
      }
    } catch (e) {
      if (n === sequence) root.innerHTML = '<p class="error">' + errorText(e) + '</p>';
    } finally {
      if (n === sequence) root.removeAttribute('aria-busy');
    }
  };
}
