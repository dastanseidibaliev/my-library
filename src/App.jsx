import { useState, useEffect } from 'react';
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import BookDetails from './pages/BookDetails';
import Reader from './pages/Reader';
import Login from './pages/Login';
import NotFound from './pages/NotFound';
import Profile from './pages/Profile';
import Forbidden from './pages/Forbidden';
import Dashboard from './pages/admin/Dashboard';
import ManageBooks from './pages/admin/ManageBooks';
import ProtectedRoute from './routes/ProtectedRoute';
import { books as initialBooks } from './mocks/books';
import { mergeBooks } from './utils/mergeBooks';
import './App.css';
import { restoreUser } from './mocks/auth';
import { isPages } from './utils/assetUrl';
const Router = isPages ? HashRouter : BrowserRouter;

function getUser() {
  try {
    return restoreUser(JSON.parse(localStorage.getItem('user')));
  } catch {
    return null;
  }
}


function getBooks() {
  try {
    const saved = JSON.parse(localStorage.getItem('libraryhub-lite-books'));
    return mergeBooks(saved, initialBooks);
  } catch {
    return initialBooks;
  }
}

export default function App() {
  const [user, setUser] = useState(getUser);
  const [books, setBooks] = useState(getBooks);
  const [theme,setTheme] = useState(()=>localStorage.getItem('lh-theme')==='dark'?'dark':'light');
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('lh-theme',theme);},[theme]);

  function login(data) {
    localStorage.setItem('user', JSON.stringify(data));
    setUser(data);
  }

  function logout() {
    localStorage.removeItem('user');
    setUser(null);
  }

  return (
    <Router>
      <div className="app">
        <Navbar user={user} onLogout={logout} theme={theme} setTheme={setTheme} />
        <Routes>
          <Route path="/" element={<Home books={books} />} />
          <Route path="/books" element={<Catalog books={books} />} />
          <Route path="/books/:id" element={<Reader books={books} user={user} />} />
          <Route path="/books/qr/:code" element={<BookDetails books={books} user={user} />} />
          <Route
            path="/books/:id/read"
            element={
              <Reader books={books} user={user} />
            }
          />
          <Route
            path="/login"
            element={user ? <Navigate to={user.role === 'ADMIN' ? '/admin' : '/profile'} replace /> : <Login key="login" onLogin={login} />}
          />
          <Route
            path="/register"
            element={
              user ? <Navigate to={user.role === 'ADMIN' ? '/admin' : '/profile'} replace /> : <Login key="register" isRegister onLogin={login} />
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute user={user}>
                <Profile key={user?.id} user={user} onUpdate={login} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute user={user} role="ADMIN">
                <Dashboard books={books} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/books"
            element={
              <ProtectedRoute user={user} role="ADMIN">
                <ManageBooks books={books} setBooks={setBooks} />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute user={user} role="ADMIN">
                <NotFound />
              </ProtectedRoute>
            }
          />
          <Route path="/403" element={<Forbidden />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        <footer>
          <div className="container footer-inner">
            <span>LibraryHub 8.0 · Учебный проект</span>
            <span>Читай. Учись. Вдохновляйся.</span>
          </div>
        </footer>
      </div>
    </Router>
  );
}
