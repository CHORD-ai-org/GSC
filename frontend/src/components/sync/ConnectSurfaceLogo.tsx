import React from 'react';
import { FolderSync, Globe, PanelRight, Terminal } from 'lucide-react';

export type ConnectSurfaceId =
  | 'cli'
  | 'claude_code'
  | 'cursor'
  | 'codex'
  | 'claude_desktop'
  | 'extension'
  | 'obsidian'
  | 'sources'
  | 'apis';

export const ConnectSurfaceLogo: React.FC<{
  id: ConnectSurfaceId;
  size?: number;
  className?: string;
}> = ({ id, size = 20, className = '' }) => {
  switch (id) {
    case 'cli':
      return <Terminal style={{ width: size, height: size }} className={`shrink-0 ${className}`} />;

    case 'claude_code':
    case 'claude_desktop':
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

    case 'codex':
      return (
        <img
          src="/assets/providers/openai.svg"
          alt="OpenAI Codex"
          width={size}
          height={size}
          referrerPolicy="no-referrer"
          draggable={false}
          className={`shrink-0 object-contain dark:invert ${className}`}
          style={{ width: size, height: size }}
        />
      );

    case 'cursor':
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
            d="M12 2.75 20 7.35v9.3l-8 4.6-8-4.6v-9.3l8-4.6Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12 12 20 7.35M12 12v9.25M12 12 4 7.35"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M12 2.75v9.25l8-4.65-8-4.6Z" fill="currentColor" fillOpacity="0.18" />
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
            d="M12.7 2.5 10.6 21.5M6.4 6.7l11 12.2"
            stroke="#7C3AED"
            strokeWidth="1.15"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'extension':
      return <PanelRight style={{ width: size, height: size }} className={`shrink-0 ${className}`} />;

    case 'sources':
      return <FolderSync style={{ width: size, height: size }} className={`shrink-0 ${className}`} />;

    case 'apis':
      return <Globe style={{ width: size, height: size }} className={`shrink-0 ${className}`} />;
  }
};
