import { loanPicker } from '../ui/loanPicker.js';
export { dashboard } from './dashboard.js';
import { booksApi, studentsApi, loansApi } from '../api/library.js';
import {
  esc,
  link,
  date,
  money,
  field,
  wrap,
  formHtml,
  wireForm,
  section,
  modal,
  confirmAction,
  toast,
  loading,
  empty,
  timeline,
  statuses,
} from '../ui/common.js';

const areas = [
  ['/admin', 'Обзор'],
  ['/admin/books', 'Книги'],
  ['/admin/categories', 'Категории'],
  ['/admin/students', 'Студенты'],
  ['/admin/loans', 'Выдача и возврат'],
];
function heading(title, path) {
  return `<nav class="section-tabs" aria-label="Разделы администратора">${areas.map(([url, label]) => link(url, label, url === path ? 'selected' : '')).join('')}</nav><h1>${esc(title)}</h1>`;
}
function button(label, action, id = '', cls = 'outline-btn') {
  return `<button class="${cls}" data-action="${action}" data-id="${esc(id)}">${esc(label)}</button>`;
}
function table(headers, rows) {
  return (
    '<div class="table-wrapper"><table class="admin-table"><thead><tr>' +
    headers.map((h) => '<th>' + h + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows.join('') +
    '</tbody></table></div>'
  );
}
function actions(root, handler) {
  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn || btn.disabled) return;
    btn.disabled = true;
    try {
      await handler(btn.dataset.action, btn.dataset.id);
    } catch (err) {
      toast(err.message);
    } finally {
      btn.disabled = false;
    }
  });
}
function exportLoans(rows) {
  const protect = (value) => {
    let v = String(value ?? '');
    if (/^\s*[=+@-]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  };
  const csv = [
    ['Студент', 'Книга', 'Выдана', 'Срок', 'Возврат', 'Статус', 'Штраф, сом', 'Оплачен'],
    ...rows.map((l) => [
      l.studentName,
      l.title,
      l.issued,
      l.due,
      l.returned,
      statuses[l.status],
      l.fine,
      l.paid ? 'Да' : l.fine ? 'Нет' : '',
    ]),
  ]
    .map((row) => row.map(protect).join(';'))
    .join('\r\n');
  const file = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = file;
  a.download = 'LibraryHub-loans.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(file), 1500);
}
export { adminBooks } from './manageBooks.js';
export { categories } from './categories.js';
export { students } from './students.js';
export async function loans(root, ctx) {
  root.innerHTML =
    heading('Выдача и возврат', '/admin/loans') +
    '<div class="toolbar">' +
    button('Выдать книгу', 'issue', '', 'primary-btn') +
    '<button class="outline-btn" data-export-loans>Скачать CSV</button>' +
    '</div><div data-list>' +
    loading +
    '</div>';
  async function refresh() {
    const [data, debt] = await Promise.all([loansApi.list(), loansApi.debtors()]);
    const download = root.querySelector('[data-export-loans]');
    download.disabled = !data.active.length && !data.history.length;
    download.onclick = () => exportLoans([...data.active, ...data.history]);
    const rows = data.active.map(
      (l) =>
        `<tr><td>${esc(l.studentName)}</td><td>${esc(l.title)}</td><td>${date(l.due)}<br><span class="due ${esc(l.status)}">${esc(statuses[l.status])}</span></td><td>${money(l.fine)}</td><td>${button('Принять возврат', 'return', l.id)}</td></tr>`,
    );
    const debts = debt.map(
      (d) =>
        `<tr><td>${esc(d.name)}</td><td>${money(d.fine)}</td><td>${d.loans.map((l) => `<div>${esc(l.title)} · ${money(l.fine)} ${l.returned ? button('Штраф оплачен', 'pay', l.id) : '<small>(книга на руках)</small>'}</div>`).join('')}</td></tr>`,
    );
    root.querySelector('[data-list]').innerHTML =
      section(
        'Активные выдачи',
        rows.length
          ? table(['Студент', 'Книга', 'Срок', 'Штраф', 'Действие'], rows)
          : empty('Активных выдач пока нет'),
      ) +
      section(
        'Должники',
        debts.length ? table(['Студент', 'Сумма', 'Выдачи'], debts) : empty('Должников нет'),
      ) +
      section('История возвратов', timeline(data.history));
  }
  await refresh();
  actions(root, async (action, id) => {
    if (action === 'issue') {
      const fields =
        field('searchStudent', 'Поиск студента', 'search', '', 'placeholder="ФИО или группа"') +
        wrap('studentId', 'Студент', '<select name="studentId" required></select>') +
        field('searchBook', 'Поиск книги', 'search', '', 'placeholder="Название или автор"') +
        wrap('bookId', 'Доступная книга', '<select name="bookId" required></select>') +
        field('days', 'Срок в днях', 'number', '14', 'required min="1" max="365" step="1"');
      const d = modal('Выдать книгу', formHtml(fields, 'Подтвердить выдачу'));
      const f = d.querySelector('form');
      wireForm(f, async (body) => {
        await loansApi.issue(body);
        d.close();
        toast('Книга выдана');
        await refresh();
      });
      await Promise.all([
        loanPicker(f, {
          inputName: 'searchStudent',
          selectName: 'studentId',
          search: studentsApi.list,
          label: 'name',
          rows: (students) =>
            students
              .filter((u) => !u.blocked)
              .map((u) => ({ ...u, name: u.name + ' · ' + u.group + ' · ' + u.email })),
        }),
        loanPicker(f, {
          inputName: 'searchBook',
          selectName: 'bookId',
          search: booksApi.available,
          label: 'title',
          rows: (data) => data.items.map((b) => ({ ...b, title: b.title + ' · ' + b.author })),
        }),
      ]);
      return;
    }
    const returning = action === 'return';
    if (
      await confirmAction(
        returning ? 'Принять возврат?' : 'Отметить оплату?',
        returning ? 'Экземпляр снова станет доступен для выдачи.' : 'Оплата будет записана в историю.',
        returning ? 'Принять' : 'Подтвердить',
      )
    ) {
      const result = await (returning ? loansApi.acceptReturn(id) : loansApi.markPaid(id));
      toast(returning ? 'Возврат принят. Штраф: ' + money(result.assessed) : 'Оплата записана');
      await refresh();
    }
  });
  if (ctx.query.get('issue') === '1') {
    ctx.replaceQuery(new URLSearchParams());
    root.querySelector('[data-action=issue]').click();
  }
}
