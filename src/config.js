// В автономной сборке это значение задаёт scripts/demo.js.
const env = globalThis.LIBRARY_CONFIG || import.meta.env || {};
export const base = env.BASE_URL || '/';
export const mock = String(env.VITE_USE_MOCKS ?? 'true') === 'true';
export const apiUrl = (env.VITE_API_URL || '/api').replace(/\/$/, '');
export const hashRoutes = env.MODE === 'pages';
export const asset = (path) => base + String(path).replace(/^\//, '');
