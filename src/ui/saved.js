import { icon } from './icons.js';
import { booksApi } from '../api/library.js';
let key;
let saved = [];
export function selectShelf(user) {
  key = 'library-saved:' + (user?.id || 'guest');
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    saved = Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    saved = [];
  }
}
export function markButton(book, esc) {
  const active = saved.includes(String(book.id));
  const label = (active ? 'Убрать из избранного' : 'Добавить в избранное') + ' · ' + book.title;
  return `<button data-mark="${esc(book.id)}" type="button" class="mark" aria-pressed="${active}" aria-label="${esc(label)}" title="${esc(label)}">${icon('bookmark', 18)}</button>`;
}
export function toggleMark(button) {
  const id = button.dataset.mark;
  const active = !saved.includes(id);
  const next = active ? [id, ...saved] : saved.filter((x) => x !== id);
  localStorage.setItem(key, JSON.stringify(next));
  saved = next;
  document.querySelectorAll('[data-mark]').forEach((b) => {
    if (b.dataset.mark !== id) return;
    b.setAttribute('aria-pressed', String(active));
    b.title =
      (active ? 'Убрать из избранного' : 'Добавить в избранное') + b.title.slice(b.title.indexOf(' · '));
    b.setAttribute('aria-label', b.title);
  });
  return active;
}
export async function savedBooks() {
  const rows = await Promise.all(
    saved.map((id) =>
      booksApi.get(id).catch((e) => {
        if (e.status !== 404) throw e;
        return null;
      }),
    ),
  );
  return rows.filter(Boolean);
}
