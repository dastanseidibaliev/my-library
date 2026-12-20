import { studentsApi } from '../api/library.js';
import { el, box, paragraph, sectionView } from '../ui/dom.js';
import { actions, actionButton, adminHeader, toolbar, listContainer, editor } from '../ui/admin.js';
import { debounce, listView, money, toast } from '../ui/common.js';
import { dialog, confirmAction } from '../ui/dialog.js';
import { input } from '../ui/forms.js';
import { row, table, historyTable } from '../ui/tables.js';

function blockLabel(user) {
  return user.blocked ? 'Разблокировать' : 'Заблокировать';
}
function studentRow(user) {
  const name = [el('strong', {}, user.name), el('br'), user.email];
  const controls = box(
    'table-actions',
    actionButton('Карточка', 'info', user.id),
    actionButton(blockLabel(user), 'block', user.id),
  );
  return row(name, user.group, user.blocked ? 'Заблокирован' : 'Активен', controls);
}
function addStudent(refresh) {
  const fields = [
    input('name', 'ФИО', 'text', '', { maxlength: 80 }),
    input('email', 'Email', 'email'),
    input('group', 'Группа', 'text', '', { maxlength: 50 }),
    input('password', 'Временный пароль', 'password', '', {
      minlength: 8,
      maxlength: 128,
      autocomplete: 'new-password',
    }),
  ];
  editor(
    'Новый студент',
    fields,
    async (body) => {
      await studentsApi.add(body);
      toast('Студент добавлен');
      await refresh();
    },
    'Создать аккаунт',
  );
}
async function changeStatus(user, refresh) {
  const verb = blockLabel(user);
  if (!(await confirmAction(verb + ' студента?', user.name, verb))) return;
  await studentsApi.block(user.id, !user.blocked);
  toast('Статус обновлён');
  await refresh();
}
async function studentCard(id) {
  const { student, active, history, fine } = await studentsApi.get(id);
  dialog(
    student.name,
    paragraph(student.email + ' · ' + student.group),
    sectionView('Книги на руках', historyTable(active)),
    sectionView('История выдач', historyTable(history)),
    paragraph('Текущие штрафы: ' + money(fine)),
  );
}
export async function students(root) {
  const search = el('input', { type: 'search', placeholder: 'ФИО, группа или email' });
  const list = listContainer();
  root.replaceChildren(
    ...adminHeader('Студенты', '/admin/students'),
    toolbar('Добавить студента'),
    box('filters', el('label', {}, 'Поиск студента', search)),
    list,
  );
  let students = [];
  const refresh = listView(
    list,
    () => studentsApi.list(search.value),
    (data) => {
      students = data;
      return [
        table(['Студент', 'Группа', 'Статус', 'Действия'], data.map(studentRow), 'Студенты не найдены'),
      ];
    },
  );
  search.oninput = debounce(refresh);
  await refresh();
  actions(root, async (action, id) => {
    if (action === 'add') return addStudent(refresh);
    if (action === 'block')
      return changeStatus(
        students.find((u) => String(u.id) === id),
        refresh,
      );
    return studentCard(id);
  });
}
