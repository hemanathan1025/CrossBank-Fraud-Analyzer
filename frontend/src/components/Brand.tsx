import Link from 'next/link';
import { APP_NAME, APP_TAGLINE } from '@/lib/config';

export default function Brand({ className = '' }: { className?: string }) {
  return (
    <Link href="/" className={`brand ${className}`.trim()} aria-label={`${APP_NAME} home`}>
      <span className="brand-mark" aria-hidden="true">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2.5L20 7v10l-8 4.5L4 17V7l8-4.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 14.5L10.5 9.5L13.5 13L16.5 8.5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="7.5" cy="14.5" r="1.4" fill="currentColor" />
          <circle cx="10.5" cy="9.5" r="1.4" fill="currentColor" />
          <circle cx="13.5" cy="13" r="1.4" fill="currentColor" />
          <circle cx="16.5" cy="8.5" r="1.6" fill="#38bdf8" />
        </svg>
      </span>
      <span>
        {APP_NAME}
        <small>{APP_TAGLINE}</small>
      </span>
    </Link>
  );
}
