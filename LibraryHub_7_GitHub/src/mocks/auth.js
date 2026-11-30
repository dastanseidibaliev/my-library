// Учебная авторизация в браузере, не серверная защита.
const storageKey = 'libraryhub-student-accounts';
const demoUsers = [
  { id: 1, name: 'Студент', email: 'student@library.com', password: 'student123', role: 'STUDENT' },
  { id: 2, name: 'Администратор', email: 'admin@library.com', password: 'admin123', role: 'ADMIN' }
];
const normalize = email => email.trim().toLowerCase();
const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });
const getAccounts = () => JSON.parse(localStorage.getItem(storageKey) || '[]');
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');

async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error('Откройте сайт через localhost или HTTPS.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 600000, hash: 'SHA-256'
  }, key, 256);
  return hex(bits);
}

export async function register(name, email, password) {
  name = name.trim();
  email = normalize(email);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Введите имя и корректный email.');
  if (password.length < 8) throw new Error('Пароль должен содержать минимум 8 символов.');
  const exists = accounts => [...demoUsers, ...accounts].some(user => user.email === email);
  if (exists(getAccounts())) throw new Error('Аккаунт с таким email уже существует.');
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const passwordHash = await hashPassword(password, salt);
  const accounts = getAccounts();
  if (exists(accounts)) throw new Error('Аккаунт с таким email уже существует.');
  const user = { id: crypto.randomUUID(), name, email, role: 'STUDENT', salt, passwordHash };
  localStorage.setItem(storageKey, JSON.stringify([...accounts, user]));
  return publicUser(user);
}

export async function login(email, password, role) {
  email = normalize(email);
  const demo = demoUsers.find(user => user.email === email && user.password === password);
  const account = getAccounts().find(user => user.email === email);
  const user = demo || (account && await hashPassword(password, account.salt) === account.passwordHash ? account : null);
  if (!user || (role && user.role !== role)) throw new Error('Неверный email, пароль или роль.');
  return publicUser(user);
}
