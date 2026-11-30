import { useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import { updateProfile } from '../mocks/auth';
import { assetUrl } from '../utils/assetUrl';

const photos = ['Чтение','У окна','За ноутбуком','Приветствие','В кафе','В наушниках','Прогулка','Баскетбол','Рисование','Шахматы'];

async function preparePhoto(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8*1024*1024) throw new Error('Выберите JPG, PNG или WebP до 8 МБ.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const size = Math.min(img.naturalWidth,img.naturalHeight);
    canvas.getContext('2d').drawImage(img,(img.naturalWidth-size)/2,(img.naturalHeight-size)/2,size,size,0,0,320,320);
    const result = canvas.toDataURL('image/webp',0.85);
    if (!result.startsWith('data:image/webp;') || result.length > 400000) throw new Error('Не удалось подготовить фото.');
    return result;
  } finally { URL.revokeObjectURL(url); }
}

export default function Profile({user,onUpdate}) {
  const [name,setName] = useState(user.name);
  const [avatar,setAvatar] = useState(user.avatar || '');
  const [currentPassword,setCurrentPassword] = useState('');
  const [newPassword,setNewPassword] = useState('');
  const [confirm,setConfirm] = useState('');
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const admin = user.role === 'ADMIN';

  async function upload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(''); setMessage(''); setBusy(true);
    try { setAvatar(await preparePhoto(file)); }
    catch(err) { setError(err.message); }
    finally { setBusy(false); e.target.value=''; }
  }
  async function save(e) {
    e.preventDefault(); setError(''); setMessage('');
    if (newPassword !== confirm) {setError('Новые пароли не совпадают.'); return;}
    setBusy(true);
    try {
      const updated = await updateProfile(user,{name,avatar,currentPassword,newPassword});
      onUpdate(updated); setName(updated.name); setCurrentPassword('');setNewPassword('');setConfirm('');
      setMessage('Изменения сохранены.');
    } catch(err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <main className="container section profile-page">
    <span className="eyebrow">ЛИЧНЫЙ КАБИНЕТ</span><h1>Мой профиль</h1>
    <div className="profile-layout">
      <aside className="profile-card profile-summary">
        <Avatar user={{...user,name,avatar}} large/>
        <h2>{name || user.name}</h2><span className="profile-role">{admin?'Администратор':'Студент'}</span><p className="muted profile-email">{user.email}</p>
        <Link className="outline-btn" to={admin?'/admin':'/books'}>{admin?'Админ-панель':'Каталог книг'} →</Link>
        <p className="muted">Учебный профиль. Изменения видны только в этом браузере.</p>
      </aside>
      <form className="profile-card profile-editor" onSubmit={save}>
        <h2>Настройки профиля</h2>
        <label htmlFor="profile-name">Имя</label><input id="profile-name" value={name} onChange={e=>setName(e.target.value)} maxLength={80} required disabled={busy}/>
        <h3>Фотография профиля</h3><p className="muted">Выберите один из 10 вариантов или загрузите своё фото.</p>
        <div className="avatar-grid" role="group" aria-label="Выбор фотографии">
          {photos.map((label,i)=>{const path=`/avatars/${i+1}.webp`;return <button type="button" key={path} disabled={busy} aria-pressed={avatar===path} className={`avatar-option ${avatar===path?'selected':''}`} onClick={()=>{setAvatar(path);setMessage('');}}><img src={assetUrl(path)} alt={label} loading="lazy"/><span>{label}</span>{avatar===path&&<b className="avatar-check" aria-hidden="true">✓</b>}</button>;})}
        </div>
        <div className="profile-photo-actions"><label className="outline-btn upload-avatar">Загрузить своё фото<input type="file" accept="image/jpeg,image/png,image/webp" onChange={upload} disabled={busy}/></label><button type="button" className="outline-btn" disabled={busy} onClick={()=>setAvatar('')}>Убрать фото</button></div>
        <small className="muted">Своё фото хранится только в браузере. Используйте снимки, которыми разрешено делиться.</small>
        <div className="profile-rule"/><h3>Изменение пароля</h3><p className="muted">Оставьте новый пароль пустым, если менять его не нужно.</p>
        <label htmlFor="profile-new">Новый пароль</label><input id="profile-new" type="password" autoComplete="new-password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} maxLength={128} disabled={busy}/>
        <label htmlFor="profile-confirm">Повторите новый пароль</label><input id="profile-confirm" type="password" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} maxLength={128} disabled={busy}/>
        <div className="profile-rule"/><label htmlFor="profile-current">Текущий пароль для сохранения</label><input id="profile-current" type="password" autoComplete="current-password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} required disabled={busy}/>
        {error&&<p className="error" role="alert">{error}</p>}{message&&<p className="notice" role="status">{message}</p>}
        <button className="primary-btn" disabled={busy}>{busy?'Сохранение…':'Сохранить изменения'}</button>
      </form>
    </div>
  </main>;
}
