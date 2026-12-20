import { auth } from '../api/library.js';
import { session } from '../store/session.js';
import { wireForm, money, toast, routeUrl, date } from '../ui/common.js';
import { el, box, button, anchor, paragraph, sectionView, heading } from '../ui/dom.js';
import { input, formView } from '../ui/forms.js';
import { statusBadge, historyTable } from '../ui/tables.js';
import { svgIcon } from '../ui/icons.js';
import { portrait, hasPhoto, wireAvatar } from '../ui/avatar.js';

function loanCard(loan) {
  const path = '/books/' + loan.bookId;
  return el(
    'article',
    { class: 'loan-row' },
    statusBadge(loan.status),
    el('h3', {}, anchor(routeUrl(path), loan.title, '')),
    paragraph('Выдана ' + date(loan.issued) + ' · Вернуть до ' + date(loan.due)),
    anchor(routeUrl(path + '/read'), 'Читать онлайн →'),
    loan.fine ? el('span', { class: 'debt' }, 'Штраф ' + money(loan.fine)) : null,
  );
}
function loansView(data) {
  const fine = el('span', { class: 'fine' }, 'Штрафы ', el('strong', {}, money(data.fine)));
  const active = data.active.length
    ? box('loan-grid', data.active.map(loanCard))
    : el(
        'p',
        { class: 'empty' },
        'У вас пока нет книг. ',
        anchor(routeUrl('/books'), 'Открыть каталог'),
      );
  return [
    box('section-heading', el('h2', {}, 'Книги на руках'), fine),
    active,
    sectionView('История выдач', historyTable(data.history, 'Возвращённых книг пока нет')),
  ];
}
function identity(user) {
  const role = user.role === 'STUDENT' ? 'Студент' : 'Администратор';
  const name = box(
    'user-meta',
    el('h2', {}, user.name),
    paragraph(user.email),
    paragraph(role + (user.group ? ' · ' + user.group : '')),
  );
  const photo = button(
    [portrait(user), el('span', {}, svgIcon('camera', 16))],
    { 'aria-label': 'Изменить фото профиля', 'data-photo': true },
    'portrait-button',
  );
  const controls = box(
    'table-actions',
    button(hasPhoto(user) ? 'Изменить фото' : 'Загрузить фото', { 'data-photo': true }),
    hasPhoto(user) && button('Удалить фото', { 'data-remove-avatar': true }, 'delete-btn'),
  );
  return el('section', { class: 'identity sheet' }, photo, name, controls);
}
function settings(user) {
  const form = formView(
    [
      input('name', 'ФИО', 'text', user.name, { maxlength: 80 }),
      input('currentPassword', 'Текущий пароль', 'password', '', { autocomplete: 'current-password' }),
      input('newPassword', 'Новый пароль (от 8 символов)', 'password', '', {
        required: false,
        minlength: 8,
        maxlength: 128,
        autocomplete: 'new-password',
      }),
      input('confirm', 'Повторите новый пароль', 'password', '', {
        required: false,
        autocomplete: 'new-password',
      }),
    ],
    'Сохранить изменения',
  );
  return el(
    'details',
    { class: 'sheet settings', open: user.role !== 'STUDENT' },
    el('summary', {}, 'Имя и пароль'),
    paragraph('Чтобы изменить только имя, оставьте поля нового пароля пустыми.', 'muted'),
    form,
  );
}
export async function profile(root, ctx) {
  const user = ctx.user;
  const data = user.role === 'STUDENT' ? await auth.myLoans() : null;
  root.replaceChildren(
    heading(data ? 'Мои книги' : 'Мой профиль'),
    identity(user),
    ...(data ? loansView(data) : []),
    settings(user),
  );
  wireAvatar(root, ctx);
  wireForm(root.querySelector('form'), async ({ name, currentPassword, newPassword }) => {
    const result = await auth.profile({ name, currentPassword, newPassword });
    session.set(result.token);
    ctx.setUser(result.user);
    toast('Профиль сохранён');
    await ctx.refresh();
  });
}
