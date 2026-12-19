export const editKey = (id, mode, part, page) => `${id}:${mode}:${part}:${page}`;
export function localEdits() {
  try {
    return JSON.parse(localStorage.getItem('lh-edits-v7') || '{}') || {};
  } catch {
    return {};
  }
}
export function saveEdit(key, text) {
  const edits = localEdits();
  edits[key] = text;
  localStorage.setItem('lh-edits-v7', JSON.stringify(edits));
  return edits;
}
export function removeEdit(key) {
  const edits = localEdits();
  delete edits[key];
  localStorage.setItem('lh-edits-v7', JSON.stringify(edits));
  return edits;
}
export function exportEdits(edits) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(edits, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'reading-edits.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
