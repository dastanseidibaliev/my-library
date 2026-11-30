import { assetUrl } from '../utils/assetUrl';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { login, register } from '../mocks/auth';

export default function Login({ onLogin, isRegister = false }) {
  const [role, setRole] = useState('STUDENT');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (isRegister && password !== confirm) {
      setError('Пароли не совпадают.');
      return;
    }
    setBusy(true);
    try {
      const user = isRegister
        ? await register(name, email, password)
        : await login(email, password, role);
      onLogin(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <form className="login-form" onSubmit={submit}>
        <img src={assetUrl('/logo.svg')} alt="LibraryHub" width="56" height="56" />
        <span className="eyebrow">ЛИЧНЫЙ КАБИНЕТ</span>
        <h1>{isRegister ? 'Регистрация' : 'С возвращением!'}</h1>
        <p className="muted">{isRegister ? 'Создайте аккаунт студента.' : 'Войдите, чтобы продолжить.'}</p>
        <label htmlFor="role">Роль</label>
        <select id="role" value={isRegister ? 'STUDENT' : role} onChange={e => setRole(e.target.value)} disabled={isRegister || busy}>
          <option value="STUDENT">Студент</option>
          {!isRegister && <option value="ADMIN">Администратор</option>}
        </select>
        {isRegister && <>
          <label htmlFor="name">Имя</label>
          <input id="name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} required maxLength={80} disabled={busy} />
        </>}
        <label htmlFor="email">Email (учебный)</label>
        <input id="email" type="email" placeholder="reader@example.com" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="username" disabled={busy} />
        <label htmlFor="password">Пароль LibraryHub</label>
        <input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={isRegister ? 8 : undefined} autoComplete={isRegister ? 'new-password' : 'current-password'} disabled={busy} />
        {isRegister && <>
          <small className="muted">Придумайте новый пароль для сайта (от 8 символов). Не используйте пароль от Google.</small>
          <label htmlFor="confirm">Повторите пароль</label>
          <input id="confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required autoComplete="new-password" disabled={busy} />
        </>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary-btn" type="submit" disabled={busy}>{busy ? 'Подождите…' : isRegister ? 'Создать аккаунт →' : 'Войти →'}</button>
        <p className="muted">{isRegister ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}<Link className="text-link" to={isRegister ? '/login' : '/register'}>{isRegister ? 'Войти' : 'Регистрация студента'}</Link></p>
        <small className="muted">Учебный режим: используйте вымышленные данные и отдельный пароль. Данные сохраняются только в этом браузере; это не защищённая серверная авторизация.</small>
      </form>
    </main>
  );
}
