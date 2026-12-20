import { date, money, statuses } from './common.js';
import { el, box, emptyView } from './dom.js';

export function table(headers, rows, emptyText) {
  if (!rows.length) return emptyView(emptyText);
  const head = el(
    'tr',
    {},
    headers.map((title) => el('th', { scope: 'col' }, title)),
  );
  return box(
    'table-wrapper',
    el('table', { class: 'admin-table' }, el('thead', {}, head), el('tbody', {}, rows)),
  );
}
export function row(...cells) {
  return el(
    'tr',
    {},
    cells.map((content) => el('td', {}, content)),
  );
}
export function statusBadge(status) {
  return el('span', { class: 'due ' + status }, statuses[status]);
}
function historyRow(loan) {
  return row(
    loan.title,
    date(loan.issued),
    date(loan.due),
    statusBadge(loan.status),
    date(loan.returned),
    loan.paid ? 'Оплачен' : money(loan.fine),
  );
}
export function historyTable(loans, message = 'Записей пока нет') {
  return table(
    ['Книга', 'Выдана', 'Срок', 'Статус', 'Возврат', 'Штраф'],
    loans.map(historyRow),
    message,
  );
}
