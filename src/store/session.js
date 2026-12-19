import { apiUrl, mock } from '../config.js';

// Preserve existing demo sessions and keep them separate from real backends.
export const sessionKey = mock ? 'libraryhub-session-v9' : 'libraryhub-api:' + apiUrl;
export const session = {
  get: () => localStorage.getItem(sessionKey) || '',
  set(token) {
    if (!token || typeof token !== 'string') throw Error('Сервер не вернул токен.');
    localStorage.setItem(sessionKey, token);
  },
  clear: () => localStorage.removeItem(sessionKey),
};
