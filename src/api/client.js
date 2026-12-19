import { mock, apiUrl, asset } from '../config.js';
import { session } from '../store/session.js';

export async function sendHTTP(url, { method, body, token }) {
  const response = await fetch(url, {
    method,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body != null ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body != null ? { body: JSON.stringify(body) } : {}),
  }).catch((cause) => {
    throw Error('Не удалось подключиться к серверу. Проверьте соединение и адрес API.', { cause });
  });
  const raw = await response.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    if (response.ok) throw Error('Сервер вернул неверный формат данных. Проверьте VITE_API_URL.');
  }
  if (!response.ok) {
    const message = data?.message || data?.error || 'Ошибка запроса (' + response.status + ').';
    throw Object.assign(new Error(message), { status: response.status, field: data?.field });
  }
  return data;
}

async function transport(options) {
  // Vite can omit the entire mock engine in the real build. Offline launch reads runtime-config.js.
  if (typeof __LIBRARY_MOCKS__ === 'undefined' ? mock : __LIBRARY_MOCKS__) {
    const { mockRequest } = await import('./mock.js');
    return mockRequest(options);
  }
  return sendHTTP(apiUrl + options.path, options);
}

export function createClient(send, storage, onExpired) {
  return async (path, method = 'GET', body, { anonymous = false, moderationKey } = {}) => {
    const withSession = !anonymous && !moderationKey;
    const token = withSession ? storage.get() : moderationKey || '';
    try {
      return await send({ path, method, body, token });
    } catch (error) {
      if (error.status === 401 && withSession && token && token === storage.get()) {
        storage.clear();
        onExpired();
      }
      throw error;
    }
  };
}
export const request = createClient(transport, session, () => {
  window.dispatchEvent(new Event('library-expired'));
});

export async function staticJSON(path) {
  const r = await fetch(asset(path));
  if (!r.ok) throw Error('Файл не найден.');
  return r.json();
}
