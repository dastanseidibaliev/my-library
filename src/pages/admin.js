import { loanPicker } from '../ui/loanPicker.js';
import { icon } from '../ui/icons.js';
import { booksApi, categoriesApi, studentsApi, loansApi } from '../api/library.js';
import {
  esc,
  link,
  date,
  money,
  field,
  wrap,
  formHtml,
  wireForm,
  options,
  section,
  modal,
  confirmAction,
  toast,
  readUpload,
  pagination,
  loading,
  empty,
  debounce,
  listView,
  timeline,
  statuses,
  routeUrl,
} from '../ui/common.js';
import { filterBar, wireCatalog } from './public.js';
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
function editor(title, fields, onSave, submit = 'Сохранить') {
  const d = modal(title, formHtml(fields, submit));
  wireForm(d.querySelector('form'), async (body) => {
    await onSave(body);
    d.close();
  });
}
function graph(days) {
  if (!days?.length) return '';
  const max = Math.max(1, ...days.map((d) => d.count));
  return `<section class="sheet activity"><h2>${icon('chart')} Выдачи за 10 дней</h2>
 <div class="bars">${days.map((d) => `<div class="bar"><strong>${esc(d.count)}</strong><i style="height:${Math.round((d.count / max) * 98) + 3}px"></i><span>${date(d.day).slice(0, 5)}</span></div>`).join('')}</div></section>`;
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
export async function dashboard(root) {
  const d = await loansApi.dashboard();
  root.innerHTML =
    heading('Панель администратора', '/admin') +
    '<div class="stats-grid">' +
    [
      ['Всего книг', d.books],
      ['Выдано сейчас', d.active],
      ['Должников', d.debtors],
      ['Неоплаченные штрафы', money(d.fines)],
    ]
      .map(([title, value]) => `<div class="stat-card"><p>${title}</p><h2>${esc(value)}</h2></div>`)
      .join('') +
    '</div>' +
    graph(d.daily) +
    '<div class="table-actions">' +
    link('/admin/loans?issue=1', 'Выдать книгу →', 'primary-btn') +
    link('/admin/books', 'Управление книгами', 'outline-btn') +
    '</div>';
}
async function showQR(book) {
  const [{ default: QRCode }, { default: levels }] = await Promise.all([
    import('../vendor/qr/index.js'),
    import('../vendor/qr/QRErrorCorrectLevel.js'),
  ]);
  const url = new URL(routeUrl('/books/qr/' + encodeURIComponent(book.qrCode)), location.origin).href;
  const qr = new QRCode(-1, levels.M);
  qr.addData(url);
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (qr.isDark(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    (size + 8) +
    ' ' +
    (size + 8) +
    '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' +
    path +
    '"/></svg>';
  const object = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const d = modal(
    'QR-код книги',
    `<div class="qr-print"><h3>${esc(book.title)}</h3><img class="qr" src="${object}" alt="QR-код книги"><p>${esc(url)}</p></div><div class="table-actions"><a class="primary-btn" download="qr-${esc(book.id)}.svg" href="${object}">Скачать SVG</a><button class="outline-btn" data-print>Печать</button></div>`,
  );
  d.querySelector('[data-print]').onclick = () => window.print();
  d.addEventListener('close', () => URL.revokeObjectURL(object), { once: true });
}
export async function adminBooks(root, ctx) {
  const cats = await categoriesApi.list();
  const query = new URLSearchParams(ctx.query);
  root.innerHTML =
    heading('Управление книгами', '/admin/books') +
    '<div class="toolbar">' +
    button('Добавить книгу', 'add', '', 'primary-btn') +
    '</div>' +
    '<div data-filters></div>' +
    '<div data-results>' +
    loading +
    '</div>';
  root.querySelector('[data-filters]').replaceWith(filterBar(cats, query));
  const refresh = await wireCatalog(
    root,
    query,
    (d) =>
      (d.total
        ? table(
            ['Книга', 'Категория', 'Свободно', 'Действия'],
            d.items.map(
              (b) =>
                `<tr><td><strong>${esc(b.title)}</strong><br>${esc(b.author)}</td><td>${esc(b.category)}</td><td>${esc(b.available)} / ${esc(b.copies)}</td><td><div class="table-actions">${button('Изменить', 'edit', b.id)}${button('QR-код', 'qr', b.id)}${button('Удалить', 'remove', b.id, 'delete-btn')}</div></td></tr>`,
            ),
          )
        : empty('Книги не найдены')) + pagination(d),
    ctx,
  );
  actions(root, async (action, id) => {
    const b = id ? await booksApi.get(id) : {};
    if (action === 'qr') return showQR(b);
    if (action === 'remove') {
      if (await confirmAction('Удалить книгу?', b.title, 'Удалить')) {
        await booksApi.remove(id);
        toast('Книга удалена');
        await refresh();
      }
      return;
    }
    if (!['add', 'edit'].includes(action)) return;
    const inputs =
      field('title', 'Название', 'text', b.title, 'required maxlength="180"') +
      field('author', 'Автор', 'text', b.author, 'required maxlength="180"') +
      wrap(
        'categoryId',
        'Категория',
        '<select name="categoryId" required><option value="">Выбрать</option>' +
          options(cats, b.categoryId) +
          '</select>',
      ) +
      field('description', 'Описание', 'textarea', b.description, 'required maxlength="4000"') +
      field(
        'copies',
        'Количество экземпляров',
        'number',
        b.copies || 1,
        'required min="1" max="9999" step="1"',
      ) +
      field(
        'cover',
        'Обложка (JPG, PNG, WebP до 2 МБ)',
        'file',
        '',
        (id ? '' : 'required ') + 'accept="image/png,image/jpeg,image/webp"',
      ) +
      field('pdf', 'PDF-файл до 8 МБ', 'file', '', (id ? '' : 'required ') + 'accept="application/pdf"');
    editor(id ? 'Редактирование книги' : 'Новая книга', inputs, async (body) => {
      const cover = await readUpload(body.cover, 'cover');
      const pdf = await readUpload(body.pdf, 'pdf');
      await booksApi.save(id, { ...body, copies: Number(body.copies), cover, pdf });
      toast(id ? 'Книга обновлена' : 'Книга успешно добавлена');
      await refresh();
    });
  });
}
export async function categories(root) {
  root.innerHTML =
    heading('Категории', '/admin/categories') +
    '<div class="toolbar">' +
    button('Новая категория', 'add', '', 'primary-btn') +
    '</div><div data-list>' +
    loading +
    '</div>';
  let cats = [];
  async function refresh() {
    cats = await categoriesApi.list();
    root.querySelector('[data-list]').innerHTML = cats.length
      ? table(
          ['Категория', 'Действия'],
          cats.map(
            (c) =>
              `<tr><td>${esc(c.name)}</td><td><div class="table-actions">${button('Изменить', 'edit', c.id)}${button('Удалить', 'remove', c.id, 'delete-btn')}</div></td></tr>`,
          ),
        )
      : empty('Категорий пока нет');
  }
  await refresh();
  actions(root, async (action, id) => {
    const c = cats.find((c) => String(c.id) === id);
    if (action === 'remove') {
      if (await confirmAction('Удалить категорию?', c.name, 'Удалить')) {
        await categoriesApi.remove(id);
        toast('Категория удалена');
        await refresh();
      }
      return;
    }
    editor(
      c ? 'Изменить категорию' : 'Новая категория',
      field('name', 'Название', 'text', c?.name, 'required maxlength="80"'),
      async (body) => {
        await categoriesApi.save(id, body);
        toast('Категория сохранена');
        await refresh();
      },
    );
  });
}
export async function students(root) {
  root.innerHTML =
    heading('Студенты', '/admin/students') +
    '<div class="toolbar">' +
    button('Добавить студента', 'add', '', 'primary-btn') +
    '</div><div class="filters"><label>Поиск студента<input type="search" placeholder="ФИО, группа или email"></label></div><div data-list></div>';
  const search = root.querySelector('[type=search]');
  let students = [];
  const refresh = listView(
    root.querySelector('[data-list]'),
    () => studentsApi.list(search.value),
    (data) => {
      students = data;
      return data.length
        ? table(
            ['Студент', 'Группа', 'Статус', 'Действия'],
            data.map(
              (u) =>
                `<tr><td><strong>${esc(u.name)}</strong><br>${esc(u.email)}</td><td>${esc(u.group)}</td><td>${u.blocked ? 'Заблокирован' : 'Активен'}</td><td><div class="table-actions">${button('Карточка', 'info', u.id)}${button(u.blocked ? 'Разблокировать' : 'Заблокировать', 'block', u.id)}</div></td></tr>`,
            ),
          )
        : empty('Студенты не найдены');
    },
  );
  search.oninput = debounce(refresh);
  await refresh();
  actions(root, async (action, id) => {
    if (action === 'add') {
      editor(
        'Новый студент',
        field('name', 'ФИО', 'text', '', 'required maxlength="80"') +
          field('email', 'Email', 'email') +
          field('group', 'Группа', 'text', '', 'required maxlength="50"') +
          field(
            'password',
            'Временный пароль',
            'password',
            '',
            'required minlength="8" maxlength="128" autocomplete="new-password"',
          ),
        async (body) => {
          await studentsApi.add(body);
          toast('Студент добавлен');
          await refresh();
        },
        'Создать аккаунт',
      );
      return;
    }
    const u = students.find((u) => String(u.id) === id);
    if (action === 'block') {
      const verb = u.blocked ? 'Разблокировать' : 'Заблокировать';
      if (await confirmAction(verb + ' студента?', u.name, verb)) {
        await studentsApi.block(id, !u.blocked);
        toast('Статус обновлён');
        await refresh();
      }
      return;
    }
    const d = await studentsApi.get(id);
    modal(
      d.student.name,
      '<p>' +
        esc(d.student.email) +
        ' · ' +
        esc(d.student.group) +
        '</p>' +
        section('Книги на руках', timeline(d.active)) +
        section('История выдач', timeline(d.history)) +
        '<p>Текущие штрафы: ' +
        money(d.fine) +
        '</p>',
    );
  });
}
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
