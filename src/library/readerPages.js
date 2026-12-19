export function paginate(text, limit = 1300) {
  const paragraphs = text
    .replace(/\r/g, '')
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean);
  const pages = [];
  let page = '';
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/);
    let line = '';
    for (const word of words) {
      if (line && line.length + word.length + 1 > limit) {
        if (page) pages.push(page);
        pages.push(line);
        page = '';
        line = '';
      }
      line += (line ? ' ' : '') + word;
    }
    if (page && page.length + line.length + 2 > limit) {
      pages.push(page);
      page = '';
    }
    page += (page ? '\n\n' : '') + line;
  }
  if (page) pages.push(page);
  return pages;
}
export function wikiText(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc
    .querySelectorAll(
      'table,script,style,.mw-editsection,.reference,.references,.noprint,.ws-noexport,.header,.footer,.navigation,.navbox,.wst-header,.wst-footer,.pagenum,.ws-pagenum',
    )
    .forEach((e) => e.remove());
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  return [...root.querySelectorAll('p,h2,h3,h4')]
    .map((e) => e.textContent.trim())
    .filter(Boolean)
    .join('\n\n');
}
