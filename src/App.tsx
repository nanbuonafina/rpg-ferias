import { useEffect, useRef, useState } from 'react';
import { ImportWizard } from './import/ImportWizard';
import { Campaigns } from './screens/Campaigns';
import { Character } from './screens/Character';
import { Daily } from './screens/Daily';
import { Dashboard } from './screens/Dashboard';
import { QuestLog } from './screens/QuestLog';
import { Settings } from './screens/Settings';
import { WorldMap } from './screens/WorldMap';
import { AppProvider, useApp } from './state/AppState';
import { NavProvider, SCREENS, useNav } from './state/nav';
import { useGame, type Game } from './state/useGame';
import { Hud } from './ui/Hud';
import { Icon } from './ui/Icon';

export function App() {
  return (
    <AppProvider>
      <NavProvider>
        <Shell />
      </NavProvider>
    </AppProvider>
  );
}

function Shell() {
  const { state } = useApp();
  const { theme, animations } = state.settings;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('anim', animations);
  }, [theme, animations]);

  if (state.status === 'loading') return <p className="boot pixel">Abrindo o diário…</p>;
  if (state.status === 'error') return <p className="boot error">Não foi possível abrir o banco local: {state.error}</p>;
  if (!state.plan) {
    return (
      <main className="screen first-run">
        <h1 className="screen-title">
          <Icon name="book" size={28} /> Diário de Aventuras
        </h1>
        <ImportWizard />
      </main>
    );
  }
  return <Layout />;
}

function Layout() {
  const { screen, go } = useNav();
  const game = useGame()!;

  return (
    <div className="layout">
      <nav className="sidebar" aria-label="Menu principal">
        <div className="brand">
          <Icon name="book" size={26} />
          <span>Diário de Aventuras</span>
        </div>
        {SCREENS.map((s) => (
          <button key={s.id} className={`nav-item ${screen === s.id ? 'active' : ''}`} onClick={() => go(s.id)} aria-current={screen === s.id ? 'page' : undefined}>
            <Icon name={s.icon} size={16} />
            {s.label}
            <span className="nav-cursor">◀</span>
          </button>
        ))}
        <div className="sidebar-footer">Dados salvos só neste navegador.</div>
      </nav>
      <div className="main">
        <Hud game={game} />
        <main className="screen" key={screen}>
          {screen === 'dashboard' && <Dashboard game={game} />}
          {screen === 'daily' && <Daily game={game} />}
          {screen === 'quests' && <QuestLog game={game} />}
          {screen === 'campaigns' && <Campaigns game={game} />}
          {screen === 'map' && <WorldMap game={game} />}
          {screen === 'character' && <Character game={game} />}
          {screen === 'settings' && <Settings />}
        </main>
      </div>
      <XpToasts game={game} />
    </div>
  );
}

/** Pequena recompensa visual: "+N XP" e aviso de nível novo. Some sozinha. */
function XpToasts({ game }: { game: Game }) {
  const [toasts, setToasts] = useState<{ id: number; text: string; level?: boolean }[]>([]);
  const prev = useRef<{ xp: number; level: number } | undefined>(undefined);

  useEffect(() => {
    const before = prev.current;
    prev.current = { xp: game.xp.total, level: game.level.level };
    if (!before) return;
    const items: { id: number; text: string; level?: boolean }[] = [];
    const gained = game.xp.total - before.xp;
    if (gained > 0) items.push({ id: Date.now(), text: `+${gained} XP` });
    if (game.level.level > before.level) items.push({ id: Date.now() + 1, text: `Nível ${game.level.level}!`, level: true });
    if (!items.length) return;
    setToasts((t) => [...t, ...items]);
    // Sem cleanup de propósito: cada toast some no seu próprio tempo, mesmo se outro XP chegar antes.
    setTimeout(() => setToasts((t) => t.filter((x) => !items.includes(x))), 2300);
  }, [game.xp.total, game.level.level]);

  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.level ? 'level' : ''}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}
