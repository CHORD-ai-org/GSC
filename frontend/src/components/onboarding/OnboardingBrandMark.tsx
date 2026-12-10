import React from 'react';
import type { OnboardingPlatformId } from './onboardingConfig';

export const OnboardingBrandMark: React.FC<{
  id: OnboardingPlatformId;
  size?: number;
  className?: string;
}> = ({ id, size = 28, className = '' }) => {
  switch (id) {
    case 'x':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <path
            d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"
            fill="currentColor"
          />
        </svg>
      );

    case 'chatgpt':
      return (
        <img
          src="/assets/providers/openai.svg"
          alt="ChatGPT"
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          draggable={false}
          className={`shrink-0 object-contain dark:invert ${className}`}
          style={{ width: size, height: size }}
        />
      );

    case 'claude':
      return (
        <img
          src="/assets/providers/anthropic.svg"
          alt="Claude"
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          draggable={false}
          className={`shrink-0 object-contain dark:invert ${className}`}
          style={{ width: size, height: size }}
        />
      );

    case 'substack':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <path
            d="M4.5 3.5h15v2.2h-15V3.5Zm0 4.3h15V10h-15V7.8Zm0 4.3h15v8.7L12 16.5l-7.5 4.3v-8.7Z"
            fill="#FF6719"
          />
        </svg>
      );

    case 'notion':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <path
            d="M5.2 4.6 15.8 3.8c.9-.1 1.4.2 2 .6l1.8 1.3c.3.2.4.4.4.8v12.8c0 .8-.3 1.2-1.1 1.3l-12 .7c-.7 0-1.1-.1-1.5-.6L3.9 18.6c-.4-.5-.5-.9-.5-1.5V6.1c0-.9.4-1.4 1.8-1.5Zm1.7 3.1v9.5l1.5-.1V9.9l5.2 7.1 1.7-.1V7.6l-1.5.1v6.8L8.8 7.6l-1.9.1Z"
            stroke="currentColor"
            strokeWidth="1.45"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'obsidian':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={`shrink-0 ${className}`}
        >
          <path
            d="M12.7 2.5 6.4 6.7 4.5 14.3 10.6 21.5l6.8-2.6 2.2-8.2-6.9-8.2Z"
            fill="currentColor"
            fillOpacity="0.12"
            stroke="#7C3AED"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M12.7 2.5 10.6 21.5M6.4 6.7l11 12.2M19.6 10.7l-9 10.8"
            stroke="#7C3AED"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        </svg>
      );
  }
};
