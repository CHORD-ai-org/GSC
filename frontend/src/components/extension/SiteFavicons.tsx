import React from 'react';
import { Globe } from 'lucide-react';

interface SiteFaviconProps {
  domain: string;
  size?: number;
  className?: string;
}

export const SiteFavicon: React.FC<SiteFaviconProps> = ({
  domain,
  size = 16,
  className = '',
}) => {
  const d = domain.toLowerCase();

  // Substack bookmark orange
  if (d.includes('substack.com')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect width="24" height="24" rx="5" fill="#FF6719" fillOpacity="0.14" />
        <path
          d="M5.5 6h13v2.2h-13V6zm0 4h13v2.2h-13V10zm0 4v7.5l6.5-3.6 6.5 3.6V14h-13z"
          fill="#FF6719"
        />
      </svg>
    );
  }

  // Gmail envelope
  if (d.includes('mail.google.com')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect width="24" height="24" rx="5" fill="#EA4335" fillOpacity="0.11" />
        <path d="M5 17.5V8.6l7 5.2 7-5.2v8.9h-2.5v-5.3L12 15.5l-4.5-3.3v5.3H5z" fill="#EA4335" />
        <path d="M5 8.6L12 13.8l7-5.2V7.2c0-.7-.8-1.1-1.4-.7L12 10.7 6.4 6.5C5.8 6.1 5 6.5 5 7.2v1.4z" fill="#4285F4" />
      </svg>
    );
  }

  // Martin Fowler architectural monogram
  if (d.includes('martinfowler.com')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect width="24" height="24" rx="5" fill="#635BFF" fillOpacity="0.13" />
        <path
          d="M6.5 17.5V6.5h2.3l3.2 4.8 3.2-4.8h2.3v11h-2.2v-7.1l-3.3 4.8-3.3-4.8v7.1H6.5z"
          fill="#635BFF"
        />
      </svg>
    );
  }

  // GitHub octocat silhouette
  if (d.includes('github.com')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect width="24" height="24" rx="5" fill="currentColor" fillOpacity="0.09" />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 4.5a7.5 7.5 0 0 0-2.37 14.62c.38.07.52-.16.52-.36v-1.28c-2.1.46-2.54-.89-2.54-.89-.34-.87-.84-1.1-.84-1.1-.68-.47.05-.46.05-.46.76.05 1.15.78 1.15.78.67 1.15 1.76.82 2.19.63.07-.49.26-.82.48-1.01-1.68-.19-3.44-.84-3.44-3.73 0-.82.29-1.5.78-2.03-.08-.19-.34-.96.07-2 0 0 .64-.2 2.09.78a7.2 7.2 0 0 1 3.8 0c1.45-.98 2.09-.78 2.09-.78.41 1.04.15 1.81.07 2 .49.53.78 1.21.78 2.03 0 2.9-1.77 3.54-3.45 3.72.27.23.51.69.51 1.4v2.07c0 .2.14.44.52.36A7.5 7.5 0 0 0 12 4.5z"
          fill="currentColor"
        />
      </svg>
    );
  }

  // arXiv academic emblem
  if (d.includes('arxiv.org')) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <rect width="24" height="24" rx="5" fill="#B31B1B" fillOpacity="0.12" />
        <path
          d="M7.5 7.5l9 9M16.5 7.5l-9 9"
          stroke="#B31B1B"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-[5px] bg-[var(--gsc-surface-muted)] text-[var(--gsc-ink-muted)] ${className}`}
    >
      <Globe className="h-3 w-3" strokeWidth={1.8} />
    </span>
  );
};
