import { el, box, button } from './dom.js';

let fieldNumber = 0;
export function labeled(name, label, control) {
  const id = 'field-' + ++fieldNumber;
  control.id = id;
  control.name = name;
  control.setAttribute('aria-describedby', id + '-error');
  return box(
    'field',
    el('label', { for: id }, label),
    control,
    el('small', { class: 'field-error', id: id + '-error', 'data-field': name, 'aria-live': 'polite' }),
  );
}

export function input(name, label, type = 'text', value = '', attrs = {}) {
  const base = { required: true, ...attrs };
  const control =
    type === 'textarea' ? el('textarea', base, value) : el('input', { ...base, type, value });
  return labeled(name, label, control);
}
export function formView(fields, submit) {
  return el(
    'form',
    { novalidate: true, class: 'library-form' },
    fields,
    el('p', { class: 'form-error', role: 'alert' }),
    button(submit, { type: 'submit' }, 'primary-btn'),
  );
}
