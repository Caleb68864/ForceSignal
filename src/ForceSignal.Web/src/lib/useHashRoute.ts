import { useCallback, useEffect, useState } from 'react';
import { resolveRoute, sheetsFor, type RouteSystem, type Screen } from './screen.ts';

export type HashRoute = {
  path: string[];
  sheet: string | null;
  openSheet: (name: string) => void;
  openPath: (rest: string[]) => void;
  up: () => void;
  closeSheet: () => void;
};

export function useHashRoute(screen: Screen, system: RouteSystem = null): HashRoute {
  const readPath = useCallback(() => resolveRoute(screen, window.location.hash, system), [screen, system]);
  const [path, setPath] = useState<string[]>(() => readPath());
  const depth = useState({ current: 0 })[0];

  useEffect(() => {
    const sync = () => {
      const next = readPath();
      const hash = `#/${next.join('/')}`;
      if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
      setPath(next);
      depth.current = Math.min(depth.current, next.length - 1);
    };
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, [readPath, depth]);

  const openSheet = useCallback((name: string) => {
    if (!sheetsFor(screen, system).includes(name)) return;
    const current = resolveRoute(screen, window.location.hash, system);
    const hash = `#/${screen}/${name}`;
    if (current.length === 1) {
      depth.current = 1;
      window.location.hash = hash;
      setPath([screen, name]);
    } else {
      window.history.replaceState(null, '', hash);
      if (depth.current > 0) depth.current = Math.max(depth.current, 1);
      setPath([screen, name]);
    }
  }, [screen, system, depth]);

  const openPath = useCallback((rest: string[]) => {
    const hash = `#/${screen}/${rest.join('/')}`;
    const resolved = resolveRoute(screen, hash, system);
    const requested = [screen, ...rest];
    if (resolved.length !== requested.length || resolved.some((segment, index) => segment !== requested[index])) return;
    depth.current += 1;
    window.location.hash = hash;
    setPath(resolved);
  }, [screen, system, depth]);

  const up = useCallback(() => {
    const current = resolveRoute(screen, window.location.hash, system);
    if (current.length === 1) return;
    if (current.length === 2) {
      if (depth.current > 0) {
        window.history.go(-depth.current);
        depth.current = 0;
      } else {
        const hash = `#/${screen}`;
        window.history.replaceState(null, '', hash);
        setPath([screen]);
      }
      return;
    }
    if (depth.current > 1) {
      window.history.back();
      depth.current -= 1;
    } else {
      const hash = `#/${screen}/${current[1]}`;
      window.history.replaceState(null, '', hash);
      setPath([screen, current[1]]);
    }
  }, [screen, system, depth]);

  const closeSheet = useCallback(() => {
    const current = resolveRoute(screen, window.location.hash, system);
    if (current.length === 1) return;
    if (depth.current > 0) {
      window.history.go(-depth.current);
      depth.current = 0;
    } else {
      const hash = `#/${screen}`;
      window.history.replaceState(null, '', hash);
      setPath([screen]);
    }
  }, [screen, system, depth]);

  return { path, sheet: path[1] ?? null, openSheet, openPath, up, closeSheet };
}
