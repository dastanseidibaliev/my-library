import Avatar from './Avatar';
import { assetUrl } from '../utils/assetUrl';
import { useState, useEffect } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
export default function Navbar({ user, onLogout, theme, setTheme }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');
  useEffect(() => { setQuery(new URLSearchParams(location.search).get('q') || ''); }, [location.search]);
  function search(e) { e.preventDefault(); navigate('/books' + (query.trim() ? '?' + new URLSearchParams({q:query.trim()}) : '')); }
  return <header className="navbar"><div className="nav-inner"><Link to="/" className="brand"><img src={assetUrl('/logo.svg')} alt=""/><span>LIBRARY<span>HUB</span></span></Link><form className="nav-search" onSubmit={search}><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input aria-label="Поиск книги или автора" placeholder="Книга или автор" value={query} onChange={e=>setQuery(e.target.value)}/><button type="submit" aria-label="Найти">→</button></form><nav><NavLink to="/" end>Главная</NavLink><NavLink to="/books">Каталог</NavLink>{user?.role==='ADMIN'&&<NavLink to="/admin">Админ-панель</NavLink>}</nav><div className="nav-user"><button className="outline-btn theme-toggle" onClick={()=>setTheme(theme==='dark'?'light':'dark')} aria-label="Переключить тему">{theme==='dark'?'☀ Светлая':'☾ Тёмная'}</button>{user?<><Link to="/profile" className="nav-profile" aria-label="Мой профиль"><Avatar user={user}/><span className="nav-profile-name">{user.name}</span></Link><button className="outline-btn" onClick={()=>{onLogout();navigate('/');}}>Выйти</button></>:<><Link className="login-link" to="/login">Войти <span aria-hidden="true">↗</span></Link><Link className="outline-btn" to="/register">Регистрация</Link></>}</div></div><div className="category-nav container" aria-label="Разделы каталога"><Link to="/books"><img className="small-book-icon" src={assetUrl('/book-icon.svg')} alt=""/> Все книги</Link><Link to="/books?sort=new">Новинки</Link>{['Классика','Антиутопия','Мифология и эпос'].map(category=><Link key={category} to={'/books?'+new URLSearchParams({category})}><span>♡</span> {category}</Link>)}</div></header>;
}
