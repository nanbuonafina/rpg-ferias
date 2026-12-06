import { useApp } from '../state/AppState';
import type { Game } from '../state/useGame';
import { Bar, Panel, Stat } from '../ui/components';
import { Icon } from '../ui/Icon';

export function Character({ game }: { game: Game }) {
  const { state } = useApp();
  const { level, xp, streak, attributes, achievements } = game;
  const unlocked = achievements.filter((a) => a.unlocked).length;
  const sessions = xp.entries.filter((e) => e.source === 'session').length;
  const quests = xp.entries.filter((e) => e.source === 'quest').length;

  return (
    <>
      <h1 className="screen-title">
        <Icon name="hero" size={26} /> Character
      </h1>

      <div className="grid-2">
        <Panel tone="scroll" className="char-sheet">
          <div className="char-top">
            <div className="char-portrait">
              <Icon name="hero" size={84} title="Retrato do personagem" />
            </div>
            <div className="stack">
              <h2 className="pixel char-name">{state.settings.characterName}</h2>
              <span className="pixel lv big">Nível {level.level}</span>
              <Bar value={level.fraction} kind="xp" size="lg" label={`${level.current}/${level.needed} XP`} />
              <span className="small">{xp.total} XP acumulado</span>
            </div>
          </div>
          <div className="grid-2 stats">
            <Stat icon="sun" label="sessões concluídas" value={sessions} />
            <Stat icon="scroll" label="missões concluídas" value={quests} />
            <Stat icon="flame" label="sequência atual" value={`${streak.current}d`} />
            <Stat icon="trophy" label="melhor sequência" value={`${streak.best}d`} />
          </div>
          <p className="small">A evolução só soma: atrasos não tiram XP e quebrar a sequência não apaga nada do que você conquistou.</p>
        </Panel>

        <Panel title="Atributos" icon="star">
          <div className="stack">
            {attributes.map((a) => (
              <div key={a.id} className="attribute">
                <div className="row">
                  <strong className="pixel">{a.name}</strong>
                  <span className="small muted">{a.description}</span>
                  <span className="spacer" />
                  <span className="pixel small">Nv. {a.level.level}</span>
                </div>
                <Bar value={a.level.fraction} kind="xp" size="sm" />
                <span className="small muted">{a.xp} XP</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title={`Conquistas · ${unlocked}/${achievements.length}`} icon="trophy">
        <div className="achievements">
          {achievements.map((a) => (
            <div key={a.id} className={`achievement ${a.unlocked ? 'unlocked' : 'locked'}`} title={a.description}>
              <Icon name={a.unlocked ? a.icon : 'lock'} size={30} />
              <strong className="pixel">{a.name}</strong>
              <span className="small">{a.description}</span>
            </div>
          ))}
        </div>
      </Panel>
    </>
  );
}
