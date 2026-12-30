import { Link } from 'react-router-dom';

export function LogoMark({ className = 'h-9 w-9' }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect width="48" height="48" rx="13" fill="#111317" stroke="rgba(255,255,255,.12)" />
      <path d="M11 34V14h5.5L24 24.5 31.5 14H37v20h-5.5V23.5L24 33l-7.5-9.5V34H11Z" fill="#f43f5e" />
      <path d="m35 10 1.2 3.8L40 15l-3.8 1.2L35 20l-1.2-3.8L30 15l3.8-1.2L35 10Z" fill="#fff" />
    </svg>
  );
}

export default function Logo({ compact = false, className = '' }) {
  return (
    <Link to="/" className={`focus-ring inline-flex items-center gap-2.5 rounded-lg ${className}`} aria-label="MovieTown home">
      <LogoMark className={compact ? 'h-8 w-8' : 'h-9 w-9'} />
      {!compact && <span className="text-xl font-extrabold tracking-[-1.2px] text-white">Movie<span className="text-brand-500">Town</span></span>}
    </Link>
  );
}
