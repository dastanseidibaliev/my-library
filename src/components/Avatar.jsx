import { assetUrl } from '../utils/assetUrl';

export default function Avatar({ user, large = false }) {
  const initials = (user.name || 'Читатель').trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase();
  return <span className={`user-avatar ${large ? 'avatar-large' : ''}`} aria-hidden="true">
    {user.avatar ? <img src={assetUrl(user.avatar)} alt=""/> : initials}
  </span>;
}
