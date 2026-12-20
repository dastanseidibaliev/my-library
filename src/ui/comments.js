import { el, button, paragraph } from './dom.js';
import { formView, input } from './forms.js';
import { wireForm, toast } from './common.js';
import { readingApi } from '../api/library.js';

function review(item) {
  return el('article', { class: 'comment-item' }, el('strong', {}, item.name), paragraph(item.text));
}
function pendingReview(item) {
  const action = (label, act) => button(label, { 'data-id': item.id, 'data-act': act });
  return el('p', {}, item.text, ' ', action('Одобрить', 'approve'), ' ', action('Отклонить', 'reject'));
}
function moderation(id, refresh) {
  const form = formView(input('key', 'Ключ модерации', 'password'), 'Загрузить очередь');
  const queue = el('div', { 'data-queue': true });
  wireForm(form, async ({ key }) => {
    const rows = await readingApi.pending(id, key);
    queue.replaceChildren(...(rows.length ? rows.map(pendingReview) : ['Очередь пуста']));
    queue.onclick = async (event) => {
      const { act, id: reviewId } = event.target.dataset;
      if (!act) return;
      try {
        await readingApi.moderate(id, key, { action: act, id: reviewId });
        await refresh();
      } catch (error) {
        toast(error.message);
      }
    };
  });
  return el('details', {}, el('summary', {}, 'Модерация'), form, queue);
}
export async function comments(container, id, user) {
  const rows = await readingApi.comments(id);
  const refresh = () => comments(container, id, user);
  const form = formView(
    [
      input('name', 'Псевдоним', 'text', '', { maxlength: 30 }),
      input('text', 'Отзыв', 'textarea', '', { maxlength: 800 }),
    ],
    'Отправить на модерацию',
  );
  container.replaceChildren(el('h2', {}, 'Отзывы читателей'), ...rows.map(review), form);
  wireForm(form, async (body) => {
    await readingApi.post(id, body);
    toast('Отзыв отправлен на модерацию');
    await refresh();
  });
  if (user.role === 'ADMIN') container.append(moderation(id, refresh));
}
