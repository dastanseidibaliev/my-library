import { debounce, options } from './common.js';

export function loanPicker(form, { inputName, selectName, search, label, rows }) {
  const input = form.elements[inputName];
  const select = form.elements[selectName];
  const submit = form.querySelector('[type=submit]');
  const error = form.querySelector('[data-field="' + selectName + '"]');
  let revision = 0;

  function updateSubmit() {
    submit.disabled = Boolean(form.dataset.busy) || Boolean(form.querySelector('select:disabled'));
  }

  async function load(n) {
    if (n !== revision || !form.isConnected) return;
    try {
      const result = rows(await search(input.value.trim()));
      if (n !== revision || !form.isConnected) return;
      select.innerHTML =
        '<option value="">' +
        (result.length ? 'Выбрать' : 'Ничего не найдено') +
        '</option>' +
        options(result, '', label);
      select.disabled = false;
    } catch (e) {
      if (n !== revision) return;
      select.innerHTML = '<option value="">Не удалось загрузить</option>';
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
    select.innerHTML = '<option value="">Загрузка…</option>';
    updateSubmit();
  }
  input.oninput = () => {
    reset();
    delayed(revision);
  };
  reset();
  return load(revision);
}
