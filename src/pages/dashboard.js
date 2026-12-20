import { loansApi } from '../api/library.js';
import { el, box, paragraph, anchor } from '../ui/dom.js';
import { routeUrl, money, date } from '../ui/common.js';
import { adminHeader } from '../ui/admin.js';
import { svgIcon } from '../ui/icons.js';

function bar({ count, day }, max) {
  const column = el('i');
  column.style.height = Math.round((count / max) * 98) + 3 + 'px';
  return box('bar', el('strong', {}, count), column, el('span', {}, date(day).slice(0, 5)));
}
function graph(days) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const title = el('h2', {}, svgIcon('chart'), ' Выдачи за 10 дней');
  return el(
    'section',
    { class: 'sheet activity' },
    title,
    box(
      'bars',
      days.map((d) => bar(d, max)),
    ),
  );
}
function statistics(data) {
  const card = (title, value) => box('stat-card', paragraph(title), el('h2', {}, value));
  return box(
    'stats-grid',
    card('Всего книг', data.books),
    card('Выдано сейчас', data.active),
    card('Должников', data.debtors),
    card('Неоплаченные штрафы', money(data.fines)),
  );
}
export async function dashboard(root) {
  const data = await loansApi.dashboard();
  const links = box(
    'table-actions',
    anchor(routeUrl('/admin/loans?issue=1'), 'Выдать книгу →', 'primary-btn'),
    anchor(routeUrl('/admin/books'), 'Управление книгами', 'outline-btn'),
  );
  root.replaceChildren(...adminHeader('Панель администратора', '/admin'), statistics(data));
  if (data.daily?.length) root.append(graph(data.daily));
  root.append(links);
}
