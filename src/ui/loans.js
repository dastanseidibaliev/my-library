import { el, sectionView } from './dom.js';
import { input, labeled, formView } from './forms.js';
import { row, table, historyTable, statusBadge } from './tables.js';
import { date, money } from './common.js';
import { actionButton } from './admin.js';

function activeRow(loan) {
  const due = [date(loan.due), el('br'), statusBadge(loan.status)];
  return row(
    loan.studentName,
    loan.title,
    due,
    money(loan.fine),
    actionButton('Принять возврат', 'return', loan.id),
  );
}
function debtItem(loan) {
  const action = loan.returned
    ? actionButton('Штраф оплачен', 'pay', loan.id)
    : el('small', {}, '(книга на руках)');
  return el('div', {}, loan.title, ' · ', money(loan.fine), ' ', action);
}
function debtorRow(debtor) {
  return row(debtor.name, money(debtor.fine), debtor.loans.map(debtItem));
}
export function loanTables(data, debtors) {
  const active = table(
    ['Студент', 'Книга', 'Срок', 'Штраф', 'Действие'],
    data.active.map(activeRow),
    'Активных выдач пока нет',
  );
  const debt = table(['Студент', 'Сумма', 'Выдачи'], debtors.map(debtorRow), 'Должников нет');
  return [
    sectionView('Активные выдачи', active),
    sectionView('Должники', debt),
    sectionView('История возвратов', historyTable(data.history)),
  ];
}
export function issueForm() {
  return formView(
    [
      input('searchStudent', 'Поиск студента', 'search', '', {
        required: false,
        placeholder: 'ФИО или группа',
      }),
      labeled('studentId', 'Студент', el('select', { required: true })),
      input('searchBook', 'Поиск книги', 'search', '', {
        required: false,
        placeholder: 'Название или автор',
      }),
      labeled('bookId', 'Доступная книга', el('select', { required: true })),
      input('days', 'Срок в днях', 'number', 14, { min: 1, max: 365, step: 1 }),
    ],
    'Подтвердить выдачу',
  );
}
