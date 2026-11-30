// Учебные аккаунты в браузере. Не серверная авторизация.
const storageKey = 'libraryhub-student-accounts';
const demoUsers = [
  { id: 1, name: 'Студент', email: 'student@library.com', password: 'student123', role: 'STUDENT' },
  { id: 2, name: 'Администратор', email: 'admin@library.com', password: 'admin123', role: 'ADMIN' }
];
const normalize = email => email.trim().toLowerCase();
const publicUser = ({ id, name, email, role, avatar = '' }) => ({ id, name, email, role, avatar });
const getAccounts = () => JSON.parse(localStorage.getItem(storageKey) || '[]');
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
const validName = name => typeof name === 'string' && name.trim().length > 0 && name.trim().length <= 80;
const validAvatar = value => typeof value === 'string' && (value === '' || /^\/avatars\/(?:[1-9]|10)\.webp$/.test(value) || (value.length <= 400000 && /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(value)));

async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error('Откройте сайт через localhost или HTTPS.');
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2', salt:new TextEncoder().encode(salt), iterations:600000, hash:'SHA-256'},key,256);
  return hex(bits);
}

async function credentials(password) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return {salt, passwordHash: await hashPassword(password,salt)};
}
function findAccount(email, accounts = getAccounts()) {
  return accounts.find(user => user.email === email) || demoUsers.find(user => user.email === email);
}
async function matches(user,password) {
  return user.passwordHash ? await hashPassword(password,user.salt) === user.passwordHash : user.password === password;
}

export async function register(name, email, password) {
  email = normalize(email);
  if (!validName(name) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Введите имя (до 80 символов) и корректный email.');
  if (password.length < 8 || password.length > 128) throw new Error('Пароль: от 8 до 128 символов.');
  if (findAccount(email)) throw new Error('Аккаунт с таким email уже существует.');
  const secret = await credentials(password);
  const accounts = getAccounts();
  if (findAccount(email,accounts)) throw new Error('Аккаунт с таким email уже существует.');
  const user = {id:crypto.randomUUID(),name:name.trim(),email,role:'STUDENT',avatar:'',...secret};
  localStorage.setItem(storageKey,JSON.stringify([...accounts,user]));
  return publicUser(user);
}

export async function login(email,password,role) {
  const user = findAccount(normalize(email));
  if (!user || (role && user.role !== role) || !(await matches(user,password))) throw new Error('Неверный email, пароль или роль.');
  return publicUser(user);
}

export function restoreUser(session) {
  if (!session?.email) return null;
  const account = findAccount(session.email);
  return account && account.id === session.id && account.role === session.role ? publicUser(account) : null;
}

export async function updateProfile(session, {name,avatar,currentPassword,newPassword=''}) {
  const user = session?.email && findAccount(session.email);
  if (!user || user.id !== session.id || user.role !== session.role) throw new Error('Войдите в аккаунт заново.');
  if (!validName(name)) throw new Error('Введите имя (от 1 до 80 символов).');
  if (!validAvatar(avatar)) throw new Error('Выберите корректное фото.');
  if (!(await matches(user,currentPassword))) throw new Error('Неверный текущий пароль.');
  if (newPassword && (newPassword.length < 8 || newPassword.length > 128)) throw new Error('Новый пароль: от 8 до 128 символов.');
  const secret = newPassword || !user.passwordHash ? await credentials(newPassword || currentPassword) : {salt:user.salt,passwordHash:user.passwordHash};
  const updated = {...publicUser(user),name:name.trim(),avatar,...secret};
  const accounts = getAccounts().filter(account=>account.email !== user.email);
  localStorage.setItem(storageKey,JSON.stringify([...accounts,updated]));
  return publicUser(updated);
}
