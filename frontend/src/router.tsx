import { useCallback, useEffect, useState } from 'react';

export interface ParsedRoute {
  path: string;
  base: string;
  paramId?: string;
  subId?: string;
  query: URLSearchParams;
}

export function parseRoute(fullUrl: string): ParsedRoute {
  const [rawPath, rawSearch = ''] = fullUrl.split('?');
  const path = rawPath === '' ? '/' : rawPath.length > 1 && rawPath.endsWith('/') ? rawPath.slice(0, -1) : rawPath;
  const query = new URLSearchParams(rawSearch);

  const segments = path.split('/').filter(Boolean);
  if (segments.length === 0) {
    return { path: '/', base: '/', query };
  }
  const base = `/${segments[0]}`;
  const paramId = segments.length > 1 ? decodeURIComponent(segments[1]) : undefined;
  const subId = segments.length > 2 ? decodeURIComponent(segments[2]) : undefined;
  return { path, base, paramId, subId, query };
}

const routeListeners = new Set<() => void>();

export function navigate(to: string) {
  if (typeof window === 'undefined') return;
  const current = window.location.pathname + window.location.search;
  if (current === to) return;
  window.history.pushState({}, '', to);
  routeListeners.forEach((fn) => fn());
}

export function useRouter() {
  const [, setTick] = useState(0);

  const notify = useCallback(() => {
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    routeListeners.add(notify);
    window.addEventListener('popstate', notify);
    return () => {
      routeListeners.delete(notify);
      window.removeEventListener('popstate', notify);
    };
  }, [notify]);

  const currentFull =
    typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/';

  return {
    route: parseRoute(currentFull),
    navigate,
  };
}
