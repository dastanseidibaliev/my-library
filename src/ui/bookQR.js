import { routeUrl } from './common.js';
import { el, box, paragraph, button } from './dom.js';
import { dialog } from './dialog.js';

function qrDrawing(qr) {
  const size = qr.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (qr.isDark(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + (size + 8) + ' ' + (size + 8));
  svg.setAttribute('shape-rendering', 'crispEdges');
  const paper = document.createElementNS(ns, 'rect');
  paper.setAttribute('width', '100%');
  paper.setAttribute('height', '100%');
  paper.setAttribute('fill', 'white');
  const modules = document.createElementNS(ns, 'path');
  modules.setAttribute('d', path);
  svg.append(paper, modules);
  return new XMLSerializer().serializeToString(svg);
}
export async function showQR(book) {
  const [{ default: QRCode }, { default: levels }] = await Promise.all([
    import('../vendor/qr/index.js'),
    import('../vendor/qr/QRErrorCorrectLevel.js'),
  ]);
  const url = new URL(routeUrl('/books/qr/' + encodeURIComponent(book.qrCode)), location.origin).href;
  const qr = new QRCode(-1, levels.M);
  qr.addData(url);
  qr.make();
  const object = URL.createObjectURL(new Blob([qrDrawing(qr)], { type: 'image/svg+xml' }));
  const preview = box(
    'qr-print',
    el('h3', {}, book.title),
    el('img', { class: 'qr', src: object, alt: 'QR-код книги' }),
    paragraph(url),
  );
  const download = el(
    'a',
    { class: 'primary-btn', download: 'qr-' + book.id + '.svg', href: object },
    'Скачать SVG',
  );
  const print = button('Печать', { 'data-print': true });
  print.onclick = () => window.print();
  const d = dialog('QR-код книги', preview, box('table-actions', download, print));
  d.addEventListener('close', () => URL.revokeObjectURL(object), { once: true });
}
