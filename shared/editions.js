// Only the bundled catalog entries use these editions. Uploaded covers take priority.
export const editions = {
  201: {
    isbn: '978-5-389-06256-6',
    source: 'https://azbooka.ru/books/voyna-i-mir-oqzy',
    image: 'https://cdn.azbooka.ru/cv/w1100/f4ad2483-4679-4a6e-863f-907ad4f13858.jpg',
  },
  202: {
    isbn: '978-5-389-26455-7',
    source: 'https://azbooka.ru/books/1984-djqr',
    image: 'https://cdn.azbooka.ru/cv/w1100/28889fa3-5782-4267-a447-0541d263fe7d.jpg',
  },
  203: {
    isbn: '978-5-389-04480-7',
    source: 'https://azbooka.ru/books/uliss-id0y',
    image: 'https://cdn.azbooka.ru/cv/w1100/b04268a0-e4df-4653-ab1b-00ca45084d57.jpg',
  },
  204: {
    isbn: '978-5-389-07097-4',
    source: 'https://azbooka.ru/books/lolita-swjv',
    image: 'https://cdn.azbooka.ru/cv/w1100/94d80462-0652-41b6-bf88-534567659976.jpg',
  },
  205: {
    isbn: '978-5-17-982692-7',
    source: 'https://ast.ru/book/zvuk-i-yarost-832726/',
    image: 'https://cdn.ast.ru/v2/ASE000000000832726/COVER/cover1__w600.jpg',
  },
  206: {
    isbn: '978-5-00214-280-4',
    source: 'https://www.mann-ivanov-ferber.ru/catalog/product/invisible-man/',
    image: 'https://fantlab.ru/images/editions/orig/313459?r=1708115112',
    format: 'png',
  },
  207: {
    isbn: '978-5-389-03508-9',
    source: 'https://azbooka.ru/books/na-mayak-v43q',
    image: 'https://cdn.azbooka.ru/cv/w1100/1115f078-5a00-4009-ab3a-917c2bebb2ad.jpg',
  },
  208: {
    isbn: '978-5-389-05870-5',
    source: 'https://azbooka.ru/books/iliada-mvcg',
    image: 'https://cdn.azbooka.ru/cv/w1100/7929fa16-a766-4439-92d1-d98978deffd0.jpg',
  },
  209: {
    isbn: '978-5-389-05731-9',
    source: 'https://azbooka.ru/books/odisseya-qyq6',
    image: 'https://cdn.azbooka.ru/cv/w1100/db0a80ce-2687-4195-b35d-a6c750f03103.jpg',
  },
  210: {
    isbn: '978-5-04-117893-2',
    source: 'https://eksmo.ru/book/gordost-i-predubezhdenie-ITD1129035/',
    image: 'https://cdn.eksmo.ru/v2/ITD000000001129035/COVER/cover1__w820.jpg',
  },
};
export function coverPath(id) {
  const { isbn, format = 'jpg' } = editions[id];
  return '/covers/' + isbn + '.' + format;
}

// Update the original demo records without resetting accounts, loans or user uploads.
export function updateEditions(db) {
  if (db.editionVersion === 1) return;
  for (const book of db.books) {
    if (!Object.hasOwn(editions, book.id)) continue;
    const { isbn, source } = editions[book.id];
    if (['/covers/' + book.id + '.svg', '/covers/' + book.id + '-classic.svg'].includes(book.cover)) {
      book.cover = coverPath(book.id);
      book.publisher = source;
      book.isbn = isbn;
    }
    if (
      String(book.id) === '206' &&
      book.author === 'Ральф Эллисон' &&
      book.title === 'Человек-невидимка'
    ) {
      book.title = 'Невидимый человек';
      for (const loan of db.loans) {
        if (loan.bookId === book.id && loan.title === 'Человек-невидимка') loan.title = book.title;
      }
    }
  }
  db.editionVersion = 1;
}
