import { useState } from 'react';

export default function Avatar({ user, size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);
  const dimensions = size === 'lg' ? 'h-24 w-24 text-2xl' : size === 'sm' ? 'h-8 w-8 text-xs' : 'h-10 w-10 text-sm';
  const initials = (user?.name || 'M').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase();
  if (user?.avatarUrl && !failed) return <img src={user.avatarUrl} alt="" onError={() => setFailed(true)} className={`${dimensions} ${className} rounded-full object-cover ring-2 ring-white/10`} />;
  return <div className={`${dimensions} ${className} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-rose-950 font-bold text-white ring-2 ring-white/10`} aria-label={user?.name || 'MovieTown user'}>{initials}</div>;
}
