import { validateFile } from '../../shared/uploads.js';
import { checkFields } from '../utils/validation.js';

import { base, hashRoutes } from '../config.js';

import { paragraph } from './dom.js';
export const routeUrl = (path) => (hashRoutes ? base + '#' + path : base.replace(/\/$/, '') + path);
export const money = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' сом';
export const date = (s) =>
  s ? new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC' }).format(new Date(s + 'T00:00:00Z')) : '—';
export const statuses = {
  onTime: 'В срок',
  soon: 'Осталось до 3 дней',
  late: 'Просрочено',
  returned: 'Возвращена',
};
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
export function debounce(fn, ms = 380) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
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
export function listView(root, load, draw) {
  let sequence = 0;
  return async () => {
    const n = ++sequence;
    root.setAttribute('aria-busy', 'true');
    try {
      const data = await load();
      if (n === sequence && root.isConnected) {
        root.replaceChildren(...draw(data));
      }
    } catch (e) {
      if (n === sequence)
        root.replaceChildren(paragraph(e.message || 'Не удалось выполнить действие.', 'error'));
    } finally {
      if (n === sequence) root.removeAttribute('aria-busy');
    }
  };
}
