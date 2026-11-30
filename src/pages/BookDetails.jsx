import { Navigate, Link, useParams } from 'react-router-dom';
export default function BookDetails({ books }) {
  const { id,code }=useParams();const book=books.find(b=>String(b.id)===id || String(b.qrCode||b.id)===code);
  if(!book)return <main className="container section"><h1>Книга не найдена</h1><Link to="/books" className="text-link">← В каталог</Link></main>;
  return <Navigate replace to={`/books/${book.id}`} />;
}
