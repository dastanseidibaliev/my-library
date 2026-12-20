import { booksApi, categoriesApi } from '../api/library.js';
import { adminHeader, toolbar, actions, editor, actionButton } from '../ui/admin.js';
import { el, box, option, loadingView, pageControls } from '../ui/dom.js';
import { input, labeled } from '../ui/forms.js';
import { table, row } from '../ui/tables.js';
import { toast, readUpload } from '../ui/common.js';
import { confirmAction } from '../ui/dialog.js';
import { filterBar, wireCatalog } from './public.js';
import { showQR } from '../ui/bookQR.js';

function bookRow(book) {
  const details = [el('strong', {}, book.title), el('br'), book.author];
  const controls = box(
    'table-actions',
    actionButton('Изменить', 'edit', book.id),
    actionButton('QR-код', 'qr', book.id),
    actionButton('Удалить', 'remove', book.id, 'delete-btn'),
  );
  return row(details, book.category, book.available + ' / ' + book.copies, controls);
}
function bookResults(data) {
  const list = table(
    ['Книга', 'Категория', 'Свободно', 'Действия'],
    data.items.map(bookRow),
    'Книги не найдены',
  );
  return [list, pageControls(data)].filter(Boolean);
}
function bookFields(book, categories) {
  const required = !book.id;
  const choices = categories.map((c) => option(c.id, c.name, String(c.id) === String(book.categoryId)));
  const category = el('select', { required: true }, option('', 'Выбрать'), choices);
  return [
    input('title', 'Название', 'text', book.title, { maxlength: 180 }),
    input('author', 'Автор', 'text', book.author, { maxlength: 180 }),
    labeled('categoryId', 'Категория', category),
    input('description', 'Описание', 'textarea', book.description, { maxlength: 4000 }),
    input('copies', 'Количество экземпляров', 'number', book.copies || 1, {
      min: 1,
      max: 9999,
      step: 1,
    }),
    input('cover', 'Обложка (JPG, PNG, WebP до 2 МБ)', 'file', '', {
      required,
      accept: 'image/png,image/jpeg,image/webp',
    }),
    input('pdf', 'PDF-файл до 8 МБ', 'file', '', { required, accept: 'application/pdf' }),
  ];
}
async function saveBook(id, body) {
  const cover = await readUpload(body.cover, 'cover');
  const pdf = await readUpload(body.pdf, 'pdf');
  await booksApi.save(id, { ...body, copies: Number(body.copies), cover, pdf });
  toast(id ? 'Книга обновлена' : 'Книга успешно добавлена');
}
export async function adminBooks(root, ctx) {
  const categories = await categoriesApi.list();
  const query = new URLSearchParams(ctx.query);
  root.replaceChildren(
    ...adminHeader('Управление книгами', '/admin/books'),
    toolbar('Добавить книгу'),
    filterBar(categories, query),
    el('div', { 'data-results': true }, loadingView()),
  );
  const refresh = await wireCatalog(root, query, bookResults, ctx);
  actions(root, async (action, id) => {
    const book = id ? await booksApi.get(id) : {};
    if (action === 'qr') return showQR(book);
    if (action === 'remove') {
      if (!(await confirmAction('Удалить книгу?', book.title, 'Удалить'))) return;
      await booksApi.remove(id);
      toast('Книга удалена');
      return refresh();
    }
    if (action === 'edit' || action === 'add') {
      editor(id ? 'Редактирование книги' : 'Новая книга', bookFields(book, categories), async (body) => {
        await saveBook(id, body);
        await refresh();
      });
    }
  });
}
