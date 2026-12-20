import { booksApi, readingApi } from '../api/library.js';
import { mock, asset } from '../config.js';
import { pdfControls, pdfText, modeControls, paper, editControls, readerView } from '../ui/reader.js';
import { el, paragraph, loadingView } from '../ui/dom.js';
import { input, formView } from '../ui/forms.js';
import { esc, field, formHtml, wireForm, toast } from '../ui/common.js';
import { paginate, wikiText } from '../library/readerPages.js';
import { editKey, localEdits, saveEdit, removeEdit, exportEdits } from '../library/readingEdits.js';
async function pdfPanel(panel, source, bookId, userId, onExit) {
  panel.replaceChildren(loadingView());
  const pdfjs = await import('../vendor/pdf/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    '../vendor/pdf/pdf.worker.min.mjs',
    import.meta.url,
  ).href;
  const file = source.sample
    ? { url: asset('demo-pdf/' + encodeURIComponent(source.sample) + '.pdf') }
    : { data: Uint8Array.from(atob(source.data.split(',')[1]), (c) => c.charCodeAt(0)) };
  const task = pdfjs.getDocument({
    ...file,
    isEvalSupported: false,
    standardFontDataUrl: asset('vendor/pdf/standard_fonts/'),
    cMapUrl: asset('vendor/pdf/cmaps/'),
    cMapPacked: true,
    wasmUrl: asset('vendor/pdf/wasm/'),
  });
  onExit(() => task.destroy().catch(() => {}));
  const doc = await task.promise;
  if (!panel.isConnected) return;
  const key = 'lh-pdf:' + userId + ':' + bookId;
  let page = Math.max(1, Math.min(doc.numPages, Number(localStorage.getItem(key)) || 1)),
    zoom = 1,
    version = 0;
  panel.replaceChildren(
    pdfControls(),
    el('div', { class: 'canvas-shell', 'data-canvas': true }),
    pdfText(),
  );
  async function draw() {
    const n = ++version;
    const el = panel.querySelector('[data-canvas]');
    if (!el) return;
    localStorage.setItem(key, String(page));
    panel.querySelector('[data-prev]').disabled = page === 1;
    panel.querySelector('[data-next]').disabled = page === doc.numPages;
    panel.querySelector('[data-count]').textContent = 'Страница ' + page + ' из ' + doc.numPages;
    const pg = await doc.getPage(page);
    const natural = pg.getViewport({ scale: 1 });
    const scale = (Math.min(790, Math.max(220, el.clientWidth - 16)) / natural.width) * zoom;
    const viewport = pg.getViewport({ scale });
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(viewport.width * ratio);
    canvas.height = Math.ceil(viewport.height * ratio);
    canvas.style.width = viewport.width + 'px';
    canvas.style.height = viewport.height + 'px';
    canvas.setAttribute('aria-label', 'PDF, страница ' + page);
    await pg.render({
      canvasContext: canvas.getContext('2d'),
      viewport,
      transform: [ratio, 0, 0, ratio, 0, 0],
    }).promise;
    const text = await pg.getTextContent();
    if (n !== version || !panel.isConnected) return;
    el.replaceChildren(canvas);
    panel.querySelector('[data-text]').textContent = text.items.map((t) => t.str || '').join(' ');
  }
  const redraw = () =>
    draw().catch((e) => {
      if (panel.isConnected) toast(e.message);
    });
  panel.querySelector('[data-prev]').onclick = () => {
    if (page > 1) {
      page--;
      redraw();
    }
  };
  panel.querySelector('[data-next]').onclick = () => {
    if (page < doc.numPages) {
      page++;
      redraw();
    }
  };
  panel.querySelector('[data-zoom]').onchange = (e) => {
    zoom = Number(e.target.value);
    redraw();
  };
  let width = panel.clientWidth;
  const observer = new ResizeObserver(() => {
    if (width !== panel.clientWidth) {
      width = panel.clientWidth;
      redraw();
    }
  });
  observer.observe(panel);
  onExit(() => observer.disconnect());
  await draw();
}
async function notesPanel(container, book, data, ctx) {
  const published = await readingApi.edits().catch(() => ({}));
  const parts = ['Том 1', 'Том 2', 'Том 3', 'Том 4', 'Эпилог'];
  let mode = 'short',
    part = 0,
    pages = [],
    page = 0;
  let version = 0;
  async function load() {
    const n = ++version;
    let text = data.readerContent.join('\n\n');
    if (mode === 'full') {
      container.replaceChildren(loadingView());
      try {
        const r = await readingApi.text(book.id, part);
        text = r.type === 'wiki' ? wikiText(r.text) : r.text;
      } catch (e) {
        if (n === version) {
          mode = 'short';
          toast(e.message);
          return load();
        }
        return;
      }
    }
    if (n !== version) return;
    pages = paginate(text, mode === 'full' ? 3500 : 550);
    page = Math.min(
      pages.length - 1,
      Math.max(0, Number(localStorage.getItem('lh7-' + book.id + '-' + mode + '-' + part)) || 0),
    );
    render();
  }
  function render() {
    const k = editKey(book.id, mode, part, page),
      edits = localEdits();
    const text = edits[k] ?? published[k] ?? pages[page] ?? '';
    const full = mode === 'full';
    const controls = modeControls({
      full,
      allowFull: !mock && data.fullText,
      volumes: full && book.id === '201' ? parts : null,
      part,
    });
    container.replaceChildren(controls, paper(text, page, pages.length));
    if (ctx.user.role === 'ADMIN') container.append(editControls());
    container.querySelector('[data-mode]').onclick = () => {
      mode = 'short';
      part = 0;
      load();
    };
    const fullButton = container.querySelector('[data-full]');
    if (fullButton)
      fullButton.onclick = () => {
        mode = 'full';
        load();
      };
    const select = container.querySelector('select');
    if (select)
      select.onchange = () => {
        part = select.selectedIndex;
        load();
      };
    container.querySelectorAll('[data-turn]').forEach(
      (b) =>
        (b.onclick = () => {
          page += Number(b.dataset.turn);
          localStorage.setItem('lh7-' + book.id + '-' + mode + '-' + part, String(page));
          render();
        }),
    );
    if (ctx.user.role === 'ADMIN') {
      container.querySelector('[data-edit]').onclick = () => {
        const p = container.querySelector('.reading-text');
        p.replaceChildren(
          formView(input('text', 'Текст страницы', 'textarea', text), 'Сохранить правку'),
        );
        wireForm(p.querySelector('form'), async (body) => {
          saveEdit(k, body.text);
          render();
          toast('Правка сохранена в этом браузере');
        });
      };
      container.querySelector('[data-undo]').onclick = () => {
        removeEdit(k);
        render();
      };
      container.querySelector('[data-export]').onclick = () =>
        exportEdits({ ...published, ...localEdits() });
    }
  }
  await load();
}
async function comments(container, id, user) {
  const rows = await readingApi.comments(id);
  container.innerHTML =
    '<h2>Отзывы читателей</h2>' +
    rows
      .map(
        (r) =>
          '<article class="comment-item"><strong>' +
          esc(r.name) +
          '</strong><p>' +
          esc(r.text) +
          '</p></article>',
      )
      .join('') +
    formHtml(
      field('name', 'Псевдоним', 'text', '', 'required maxlength="30"') +
        field('text', 'Отзыв', 'textarea', '', 'required maxlength="800"'),
      'Отправить на модерацию',
    );
  wireForm(container.querySelector('form'), async (body) => {
    await readingApi.post(id, body);
    toast('Отзыв отправлен на модерацию');
    await comments(container, id, user);
  });
  if (user.role === 'ADMIN') {
    const mod = document.createElement('details');
    container.append(mod);
    mod.innerHTML =
      '<summary>Модерация</summary>' +
      formHtml(field('key', 'Ключ модерации', 'password'), 'Загрузить очередь') +
      '<div data-queue></div>';
    wireForm(mod.querySelector('form'), async ({ key }) => {
      const pending = await readingApi.pending(id, key);
      const queue = mod.querySelector('[data-queue]');
      queue.innerHTML = pending.length
        ? pending
            .map(
              (r) =>
                '<p>' +
                esc(r.text) +
                ' <button class="outline-btn" data-id="' +
                esc(r.id) +
                '" data-act="approve">Одобрить</button> <button class="outline-btn" data-id="' +
                esc(r.id) +
                '" data-act="reject">Отклонить</button></p>',
            )
            .join('')
        : 'Очередь пуста';
      queue.onclick = async (e) => {
        if (e.target.dataset.act) {
          try {
            await readingApi.moderate(id, key, {
              action: e.target.dataset.act,
              id: e.target.dataset.id,
            });
            await comments(container, id, user);
          } catch (err) {
            toast(err.message);
          }
        }
      };
    });
  }
}
export async function reader(root, ctx) {
  const [book, data] = await Promise.all([booksApi.get(ctx.id), booksApi.content(ctx.id)]);
  root.replaceChildren(...readerView(book, data));
  const panel = root.querySelector('.pdf-panel');
  const waitForPdf = pdfPanel(panel, data.pdf, book.id, ctx.user.id, ctx.onExit).catch((e) => {
    if (panel.isConnected)
      panel.replaceChildren(
        paragraph('Не удалось открыть PDF. ' + (e.message || 'Не удалось выполнить действие.'), 'error'),
      );
  });
  const notes = root.querySelector('[data-notes]');
  if (notes)
    notes.closest('details').addEventListener('toggle', function () {
      if (this.open && !notes.hasChildNodes())
        notesPanel(notes, book, data, ctx).catch((e) => toast(e.message));
    });
  const feedback = root.querySelector('[data-comments]');
  if (feedback) comments(feedback, book.id, ctx.user).catch((e) => (feedback.textContent = e.message));
  await waitForPdf;
}
