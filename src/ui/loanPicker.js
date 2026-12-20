import { debounce } from './common.js';
import { option } from './dom.js';

export function loanPicker(form, { inputName, selectName, search, label, rows }) {
  const input = form.elements[inputName];
  const select = form.elements[selectName];
  const submit = form.querySelector('[type=submit]');
  const error = form.querySelector('[data-field="' + selectName + '"]');
  let revision = 0;
  function showOptions(hint, items = []) {
    const doc = select.ownerDocument;
    select.replaceChildren(
      option('', hint, true, doc),
      ...items.map((row) => option(row.id, row[label], false, doc)),
    );
  }

  function updateSubmit() {
    submit.disabled = Boolean(form.dataset.busy) || Boolean(form.querySelector('select:disabled'));
  }

  async function load(n) {
    if (n !== revision || !form.isConnected) return;
    try {
      const result = rows(await search(input.value.trim()));
      if (n !== revision || !form.isConnected) return;
      showOptions(result.length ? 'Выбрать' : 'Ничего не найдено', result);
      select.disabled = false;
    } catch (e) {
      if (n !== revision) return;
      showOptions('Не удалось загрузить');
      error.textContent = e.message;
    } finally {
      if (n === revision) updateSubmit();
    }
  }
  const delayed = debounce(load);
  function reset() {
    revision++;
    error.textContent = '';
    select.disabled = true;
    showOptions('Загрузка…');
    updateSubmit();
  }
  input.oninput = () => {
    reset();
    delayed(revision);
  };
  reset();
  return load(revision);
}
