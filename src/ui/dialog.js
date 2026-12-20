import { el, box, button, paragraph } from './dom.js';

export function dialog(title, ...content) {
  const close = button('×', { 'data-close': true, 'aria-label': 'Закрыть' });
  const header = box('dialog-head', el('h2', {}, title), close);
  const d = el('dialog', { class: 'lh-dialog', 'aria-label': title }, header, ...content);
  close.onclick = () => d.close();
  d.addEventListener('close', () => d.remove(), { once: true });
  document.body.append(d);
  d.showModal();
  return d;
}
export function confirmAction(title, message, actionLabel = 'Подтвердить') {
  return new Promise((resolve) => {
    const cancel = button('Отмена', { id: 'cancel' });
    const accept = button(actionLabel, { id: 'accept' }, 'primary-btn');
    const d = dialog(title, paragraph(message), box('table-actions', cancel, accept));
    cancel.focus();
    cancel.onclick = () => d.close();
    accept.onclick = () => d.close('yes');
    d.addEventListener('close', () => resolve(d.returnValue === 'yes'), { once: true });
  });
}
