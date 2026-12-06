// Navegação simples por estado + hash (#/tela), para que recarregar mantenha a tela atual.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { IconName } from '../ui/Icon';

export type Screen = 'dashboard' | 'daily' | 'quests' | 'campaigns' | 'map' | 'character' | 'settings';

export const SCREENS: { id: Screen; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'castle' },
  { id: 'daily', label: 'Daily Quests', icon: 'sun' },
  { id: 'quests', label: 'Quest Log', icon: 'scroll' },
  { id: 'campaigns', label: 'Campaigns', icon: 'flag' },
  { id: 'map', label: 'World Map', icon: 'map' },
  { id: 'character', label: 'Character', icon: 'hero' },
  { id: 'settings', label: 'Settings', icon: 'gear' },
];

/** Foco opcional ao navegar (abrir uma missão, campanha, semana ou dia específicos). */
export interface Focus {
  questKey?: string;
  campaignId?: string;
  week?: number;
  date?: string;
}

interface NavCtx {
  screen: Screen;
  focus: Focus;
  go(screen: Screen, focus?: Focus): void;
}

const Nav = createContext<NavCtx | undefined>(undefined);

function fromHash(): Screen {
  const id = window.location.hash.replace(/^#\/?/, '');
  return SCREENS.some((s) => s.id === id) ? (id as Screen) : 'dashboard';
}

export function NavProvider({ children }: { children: ReactNode }) {
  const [screen, setScreen] = useState<Screen>(fromHash);
  const [focus, setFocus] = useState<Focus>({});

  useEffect(() => {
    const onHash = () => setScreen(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = useCallback((next: Screen, f: Focus = {}) => {
    setFocus(f);
    setScreen(next);
    if (window.location.hash !== `#/${next}`) window.history.replaceState(null, '', `#/${next}`);
    window.scrollTo({ top: 0 });
  }, []);

  return <Nav.Provider value={{ screen, focus, go }}>{children}</Nav.Provider>;
}

export function useNav(): NavCtx {
  const ctx = useContext(Nav);
  if (!ctx) throw new Error('useNav fora do NavProvider');
  return ctx;
}
