import { useCallback, useEffect, useState } from 'react';
import { resolveRoute, sheetsFor, type Screen } from './screen.ts';

export type HashRoute = {
  path: string[];
  sheet: string | null;
  openSheet: (name: string) => void;
  closeSheet: () => void;
};

export function useHashRoute(screen: Screen): HashRoute {
  const readPath = useCallback(() => resolveRoute(screen, window.location.hash), [screen]);
  const [path, setPath] = useState<string[]>(() => readPath());
  const pushed = useState({ current: false })[0];

  useEffect(() => {
    const sync = () => {
      const next = readPath();
      const hash = `#/${next.join('/')}`;
      if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
      setPath(next);
    };
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [readPath]);

  const openSheet = useCallback((name: string) => {
    if (!sheetsFor(screen).includes(name)) return;
    const current = resolveRoute(screen, window.location.hash);
    const hash = `#/${screen}/${name}`;
    if (current.length === 1) {
      pushed.current = true;
      window.location.hash = hash;
    } else {
      window.history.replaceState(null, '', hash);
      setPath([screen, name]);
    }
  }, [screen, pushed]);

  const closeSheet = useCallback(() => {
    const current = resolveRoute(screen, window.location.hash);
    if (current.length === 1) return;
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      const hash = `#/${screen}`;
      window.history.replaceState(null, '', hash);
      setPath([screen]);
    }
  }, [screen, pushed]);

  return { path, sheet: path[1] ?? null, openSheet, closeSheet };
}
