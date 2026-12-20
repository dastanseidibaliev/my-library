import { auth } from '../api/library.js';
import { session } from '../store/session.js';
import { landingPage } from '../routes/access.js';
import { asset, mock } from '../config.js';
import { wireForm } from '../ui/common.js';
import { formView, input } from '../ui/forms.js';
import { el, button, box, heading, paragraph } from '../ui/dom.js';

function demoButtons(form) {
  const choices = box(
    'table-actions',
    button('Студент', { 'data-demo': 'student' }),
    button('Администратор', { 'data-demo': 'admin' }),
  );
  const panel = box('demo-logins', paragraph('Заполнить демо-данные', 'muted'), choices);
  choices.onclick = async (event) => {
    const key = event.target.closest('[data-demo]')?.dataset.demo;
    if (!key) return;
    try {
      const accounts = await auth.demoAccounts();
      form.elements.email.value = accounts[key].email;
      form.elements.password.value = accounts[key].password;
      form.querySelector('button').focus();
    } catch {
      panel.textContent = 'Не удалось загрузить данные демо-аккаунтов.';
    }
  };
  return panel;
}
export function login(root, ctx) {
  const form = formView(
    [
      input('email', 'Email', 'email', '', { autocomplete: 'username' }),
      input('password', 'Пароль', 'password', '', {
        minlength: 8,
        maxlength: 128,
        autocomplete: 'current-password',
      }),
    ],
    'Войти',
  );
  root.replaceChildren(
    box(
      'login-form standalone-form',
      el('img', { src: asset('logo.svg'), width: 50, height: 50, alt: '' }),
      heading('Вход в библиотеку'),
      paragraph('Аккаунт студента создаёт библиотекарь.'),
      form,
      mock && demoButtons(form),
    ),
  );
  wireForm(form, async (data) => {
    const result = await auth.login(data);
    session.set(result.token);
    ctx.setUser(result.user);
    ctx.go(landingPage(result.user.role), true);
  });
}
