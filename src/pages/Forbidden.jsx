import { Link } from 'react-router-dom';
export default function Forbidden(){return <main className="container section"><div className="profile-card"><h1>403</h1><p>У вас нет доступа к этой странице.</p><Link className="primary-btn" to="/">На главную</Link></div></main>}
