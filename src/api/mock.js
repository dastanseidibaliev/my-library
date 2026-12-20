import { seed, addBlockedDemo } from '../../shared/store.js';
import { handle } from '../../shared/operations.js';
import { staticJSON } from './client.js';
const connection = new Promise((resolve, reject) => {
  const req = indexedDB.open('libraryhub-9', 1);
  req.onupgradeneeded = () => req.result.createObjectStore('data');
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
function read(db) {
  return new Promise((resolve, reject) => {
    const req = db.transaction('data').objectStore('data').get('library');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
function save(db, state) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('data', 'readwrite');
    tx.objectStore('data').put(state, 'library');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}
let queue = Promise.resolve();
async function dispatch(request) {
  const db = await connection;
  let state = await read(db);
  if (!state?.hasBlockedDemo) {
    const accounts = await staticJSON('demo-accounts.json');
    if (state) await addBlockedDemo(state, accounts.blocked);
    else state = await seed(accounts);
    state.hasBlockedDemo = true;
    await save(db, state);
  }
  const result = await handle(state, request);
  if (request.method !== 'GET') await save(db, state);
  return result;
}
export function mockRequest(request) {
  if (navigator.locks) return navigator.locks.request('libraryhub-9-data', () => dispatch(request));
  const task = queue.then(() => dispatch(request));
  queue = task.catch(() => {});
  return task;
}
