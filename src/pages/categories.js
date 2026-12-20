import { categoriesApi } from '../api/library.js';
import { box } from '../ui/dom.js';
import { actions, actionButton, adminHeader, toolbar, listContainer, editor } from '../ui/admin.js';
import { toast } from '../ui/common.js';
import { confirmAction } from '../ui/dialog.js';
import { input } from '../ui/forms.js';
import { row, table } from '../ui/tables.js';

function categoryRow(category) {
  const edit = actionButton('Изменить', 'edit', category.id);
  const remove = actionButton('Удалить', 'remove', category.id, 'delete-btn');
  return row(category.name, box('table-actions', edit, remove));
}
export async function categories(root) {
  const list = listContainer();
  root.replaceChildren(
    ...adminHeader('Категории', '/admin/categories'),
    toolbar('Новая категория'),
    list,
  );
  let items = [];
  async function refresh() {
    items = await categoriesApi.list();
    list.replaceChildren(table(['Категория', 'Действия'], items.map(categoryRow), 'Категорий пока нет'));
  }
  await refresh();
  actions(root, async (action, id) => {
    const current = items.find((c) => String(c.id) === id);
    if (action === 'remove') {
      if (!(await confirmAction('Удалить категорию?', current.name, 'Удалить'))) return;
      await categoriesApi.remove(id);
      toast('Категория удалена');
      return refresh();
    }
    const name = input('name', 'Название', 'text', current?.name, { maxlength: 80 });
    editor(current ? 'Изменить категорию' : 'Новая категория', name, async (body) => {
      await categoriesApi.save(id, body);
      toast('Категория сохранена');
      await refresh();
    });
  });
}
