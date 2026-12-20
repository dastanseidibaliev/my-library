import { dialog, confirmAction } from './dialog.js';
import { box, button, paragraph, el as element } from './dom.js';
import { toast } from './common.js';
import { svgIcon } from './icons.js';
import { auth } from '../api/library.js';
import { session } from '../store/session.js';
export const hasPhoto = (u) => /^data:image\/(png|jpeg|webp);base64,/.test(u.avatar || '');

export function portrait(u) {
  return element(
    'span',
    { class: 'avatar' },
    hasPhoto(u) ? element('img', { alt: 'Фото профиля', src: u.avatar }) : initialsOf(u),
  );
}
function initialsOf(u) {
  return u.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
    .toLocaleUpperCase('ru');
}
async function saveAvatar(ctx, value) {
  const result = await auth.profile({ avatar: value });
  if (!result.user || !result.token) throw Error('Сервер не подтвердил изменение фото.');
  session.set(result.token);
  ctx.setUser(result.user);
}
export function wireAvatar(root, ctx) {
  const remove = root.querySelector('[data-remove-avatar]');
  if (remove)
    remove.onclick = async () => {
      if (!(await confirmAction('Удалить фото?', 'В профиле снова будут видны инициалы.', 'Удалить')))
        return;
      remove.disabled = true;
      try {
        await saveAvatar(ctx, '');
        toast('Фото удалено');
        await ctx.refresh();
      } catch (e) {
        toast(e.message);
      } finally {
        remove.disabled = false;
      }
    };
  root.querySelectorAll('[data-photo]').forEach((btn) => (btn.onclick = () => editPhoto(ctx)));
}
function cropControls() {
  const slider = element('input', {
    'aria-label': 'Масштаб фото',
    type: 'range',
    min: 1,
    max: 3,
    step: 0.01,
    value: 1,
  });
  return element(
    'div',
    { 'data-crop': true, hidden: true },
    element('label', {}, 'Масштаб', slider),
    paragraph('Переместите фото мышью, пальцем или стрелками.', 'muted'),
  );
}
function photoEditor(user) {
  const preview = element('canvas', {
    width: 480,
    height: 480,
    hidden: true,
    'aria-label': 'Предпросмотр аватара',
  });
  const file = element('input', {
    id: 'photo',
    'aria-label': 'Выбрать файл для профиля',
    accept: 'image/jpeg,image/png,image/webp',
    type: 'file',
    hidden: true,
  });
  return box(
    'photo-editor',
    box('portrait', portrait(user), preview),
    file,
    button([svgIcon('upload', 17), ' Выбрать фото'], { 'data-pick': true }),
    paragraph('JPG, PNG или WebP до 10 МБ', 'muted'),
    cropControls(),
    element('p', { class: 'form-error', role: 'alert' }),
    button('Сохранить фото', { disabled: true, 'data-save': true }, 'primary-btn'),
  );
}
function editPhoto(ctx) {
  const d = dialog('Фото профиля', photoEditor(ctx.user));
  const el = (sel) => d.querySelector(sel);
  const picker = el('#photo'),
    canvas = el('canvas'),
    zoom = el('[type=range]'),
    save = el('[data-save]'),
    error = el('.form-error');
  let img,
    offsetX = 0,
    offsetY = 0,
    origin,
    cycle = 0;
  function draw() {
    const s = (Number(zoom.value) * 480) / Math.min(img.width, img.height);
    const w = img.width * s,
      h = img.height * s;
    const clamp = (x, max) => Math.min(max, Math.max(-max, x));
    offsetX = clamp(offsetX, (w - 480) / 2);
    offsetY = clamp(offsetY, (h - 480) / 2);
    const g = canvas.getContext('2d');
    g.fillStyle = '#f4efe4';
    g.fillRect(0, 0, 480, 480);
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, (480 - w) / 2 + offsetX, (480 - h) / 2 + offsetY, w, h);
  }
  el('[data-pick]').onclick = () => picker.click();
  picker.onchange = async () => {
    const file = picker.files[0];
    if (!file) return;
    picker.value = '';
    const n = ++cycle;
    error.textContent = '';
    save.disabled = true;
    canvas.hidden = el('[data-crop]').hidden = true;
    el('.avatar').hidden = false;
    img?.close();
    img = null;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) {
      error.textContent = 'Выберите JPG, PNG или WebP до 10 МБ.';
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      if (cycle !== n || !d.open) {
        bitmap.close();
        return;
      }
      img = bitmap;
      offsetX = offsetY = 0;
      zoom.value = '1';
      draw();
      el('.avatar').hidden = true;
      canvas.hidden = el('[data-crop]').hidden = false;
      canvas.tabIndex = 0;
      save.disabled = false;
    } catch {
      if (cycle === n) error.textContent = 'Не удалось открыть изображение. Выберите другой файл.';
    }
  };
  d.addEventListener('close', () => img?.close(), { once: true });
  zoom.oninput = draw;
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    origin = [e.clientX, e.clientY, offsetX, offsetY];
  };
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId) || !origin) return;
    const s = 480 / canvas.clientWidth;
    offsetX = origin[2] + (e.clientX - origin[0]) * s;
    offsetY = origin[3] + (e.clientY - origin[1]) * s;
    draw();
  };
  canvas.onkeydown = (e) => {
    if (!e.key.startsWith('Arrow')) return;
    e.preventDefault();
    offsetX += e.key === 'ArrowLeft' ? -8 : e.key === 'ArrowRight' ? 8 : 0;
    offsetY += e.key === 'ArrowUp' ? -8 : e.key === 'ArrowDown' ? 8 : 0;
    draw();
  };
  save.onclick = async () => {
    save.disabled = el('[data-pick]').disabled = el('[data-close]').disabled = true;
    d.oncancel = (e) => e.preventDefault();
    save.textContent = 'Сохранение…';
    try {
      await saveAvatar(ctx, canvas.toDataURL('image/jpeg', 0.9));
      d.close();
      toast('Фото профиля сохранено');
      await ctx.refresh();
    } catch (e) {
      error.textContent = e.message;
    } finally {
      save.disabled = el('[data-pick]').disabled = el('[data-close]').disabled = false;
      d.oncancel = null;
      save.textContent = 'Сохранить фото';
    }
  };
}
