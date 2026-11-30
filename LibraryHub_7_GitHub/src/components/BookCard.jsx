import { assetUrl } from '../utils/assetUrl';
import { Link } from 'react-router-dom';
import { editionCover } from '../mocks/books';

export function Cover({ book }) {
  const fallback = assetUrl(book.cover || '/book-icon.svg');

  function useFallback(e) {
    const image = e.currentTarget;
    const local = new URL(fallback, window.location.href).href;
    const icon = new URL(assetUrl('/book-icon.svg'), window.location.href).href;
    if (image.src !== local && image.src !== icon) image.src = fallback;
    else if (image.src !== icon) image.src = icon;
  }

  return (
    <img
      className="cover-image"
      src={assetUrl(editionCover(book)) || fallback}
      alt={`Обложка: ${book.title}`}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={useFallback}
      onLoad={e => {
        if (e.currentTarget.naturalWidth <= 1) useFallback(e);
      }}
    />
  );
}

export default function BookCard({ book }) {


  return (
    <article className="book editorial-book">
      <Link className="cover-wrap" to={`/books/${book.id}`} aria-label={`Открыть: ${book.title}`}>
        <Cover book={book} />
        
      </Link>

      <div className="book-info">
        <span className="category">
          {book.category}
          {book.year ? ` · ${book.year}` : ''}
        </span>
        <h3>
          <Link to={`/books/${book.id}`}>{book.title}</Link>
        </h3>
        <p>{book.author}</p>
        <Link className="book-action book-action-read" to={`/books/${book.id}`}>
          Читать <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}
