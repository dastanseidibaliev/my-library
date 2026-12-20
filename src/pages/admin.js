import { loanPicker } from '../ui/loanPicker.js';
import { booksApi, studentsApi, loansApi } from '../api/library.js';
import { wireForm, toast, money, statuses } from '../ui/common.js';
import { adminHeader, toolbar, listContainer, actions } from '../ui/admin.js';
import { button } from '../ui/dom.js';
import { dialog, confirmAction } from '../ui/dialog.js';
import { issueForm, loanTables } from '../ui/loans.js';
export { dashboard } from './dashboard.js';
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
async function issue(refresh) {
  const f = issueForm();
  const d = dialog('Выдать книгу', f);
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
}

export async function loans(root, ctx) {
  const download = button('Скачать CSV', { 'data-export-loans': true });
  const list = listContainer();
  root.replaceChildren(
    ...adminHeader('Выдача и возврат', '/admin/loans'),
    toolbar('Выдать книгу', 'issue', download),
    list,
  );
  async function refresh() {
    const [data, debt] = await Promise.all([loansApi.list(), loansApi.debtors()]);
    download.disabled = !data.active.length && !data.history.length;
    download.onclick = () => exportLoans([...data.active, ...data.history]);
    list.replaceChildren(...loanTables(data, debt));
  }
  await refresh();
  actions(root, async (action, id) => {
    if (action === 'issue') return issue(refresh);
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
