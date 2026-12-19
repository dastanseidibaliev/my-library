import { auth } from '../api/library.js';
import { session } from '../store/session.js';
import {
  esc,
  formHtml,
  wireForm,
  field,
  section,
  timeline,
  money,
  toast,
  link,
  date,
  statuses,
} from '../ui/common.js';
import { icon } from '../ui/icons.js';
import { avatar, hasPhoto, wireAvatar } from '../ui/avatar.js';
function loansView(data) {
  return `<div class="section-heading"><h2>Книги на руках</h2><span class="fine">Штрафы <strong>${money(data.fine)}</strong></span></div>
 ${
   data.active.length
     ? `<div class="loan-grid">${data.active
         .map(
           (
             l,
           ) => `<article class="loan-row"><span class="due ${esc(l.status)}">${esc(statuses[l.status])}</span>
 <h3>${link('/books/' + l.bookId, l.title, '')}</h3>
 <p>Выдана ${date(l.issued)} · Вернуть до ${date(l.due)}</p>
 ${link('/books/' + l.bookId + '/read', 'Читать онлайн →')}${l.fine ? `<span class="debt">Штраф ${money(l.fine)}</span>` : ''}</article>`,
         )
         .join('')}</div>`
     : `<p class="empty">У вас пока нет книг. ${link('/books', 'Открыть каталог')}</p>`
 }
 ${section('История выдач', timeline(data.history, 'Возвращённых книг пока нет'))}`;
}
export async function profile(root, ctx) {
  const u = ctx.user;
  const data = u.role === 'STUDENT' ? await auth.myLoans() : null;
  const fields =
    field('name', 'ФИО', 'text', u.name, 'required maxlength="80"') +
    field(
      'currentPassword',
      'Текущий пароль',
      'password',
      '',
      'required autocomplete="current-password"',
    ) +
    field(
      'newPassword',
      'Новый пароль (от 8 символов)',
      'password',
      '',
      'minlength="8" maxlength="128" autocomplete="new-password"',
    ) +
    field('confirm', 'Повторите новый пароль', 'password', '', 'autocomplete="new-password"');
  root.innerHTML = `<h1>${data ? 'Мои книги' : 'Мой профиль'}</h1>
 <section class="identity sheet"><button class="portrait-button" aria-label="Изменить фото профиля" data-photo>${avatar(u)}<span>${icon('camera', 16)}</span></button>
 <div class="user-meta"><h2>${esc(u.name)}</h2><p>${esc(u.email)}</p><p>${data ? 'Студент' : 'Администратор'}${u.group ? ' · ' + esc(u.group) : ''}</p></div>
 <div class="table-actions"><button class="outline-btn" data-photo>${hasPhoto(u) ? 'Изменить фото' : 'Загрузить фото'}</button>
 ${hasPhoto(u) ? '<button class="delete-btn" data-remove-avatar>Удалить фото</button>' : ''}</div></section>
 ${data ? loansView(data) : ''}
 <details class="sheet settings" ${data ? '' : 'open'}><summary>Имя и пароль</summary><p class="muted">Чтобы изменить только имя, оставьте поля нового пароля пустыми.</p>${formHtml(fields, 'Сохранить изменения')}</details>`;
  wireAvatar(root, ctx);
  wireForm(root.querySelector('form'), async (body) => {
    const result = await auth.profile({
      name: body.name,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });
    session.set(result.token);
    ctx.setUser(result.user);
    toast('Профиль сохранён');
    await ctx.refresh();
  });
}
