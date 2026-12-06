// Barra superior: ficha resumida do personagem (nível, XP), sequência e progresso do dia.
import { formatLong } from '../domain/calendar';
import { useApp } from '../state/AppState';
import { useNav } from '../state/nav';
import type { Game } from '../state/useGame';
import { Bar } from './components';
import { Icon } from './Icon';

export function Hud({ game }: { game: Game }) {
  const { state } = useApp();
  const { go } = useNav();
  const { level, xp, streak, todayProgress } = game;

  return (
    <header className="hud">
      <button className="hud-avatar" onClick={() => go('character')} title="Ver personagem">
        <Icon name="hero" size={34} />
      </button>
      <div className="hud-char">
        <div className="row">
          <strong className="pixel">{state.settings.characterName}</strong>
          <span className="lv pixel">Nv. {level.level}</span>
        </div>
        <Bar value={level.fraction} kind="xp" size="sm" />
        <span className="small muted">
          {level.current}/{level.needed} XP para o nível {level.level + 1} · {xp.total} XP no total
        </span>
      </div>
      <div className="spacer" />
      <div className="hud-side">
        <span className="small muted">{formatLong(game.today)}</span>
        <div className="row">
          {streak.current > 0 && (
            <span className="chip" title="Dias seguidos com pelo menos uma sessão">
              <Icon name="flame" size={12} /> {streak.current} {streak.current === 1 ? 'dia' : 'dias'}
            </span>
          )}
          {todayProgress.required > 0 && (
            <button className="chip as-button" onClick={() => go('daily')}>
              <Icon name="sun" size={12} /> {todayProgress.requiredDone}/{todayProgress.required} hoje
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
