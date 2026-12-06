import { useState } from 'react';
import { formatShort, inRange } from '../domain/calendar';
import { dailyQuestsBetween, type Region } from '../domain/daily';
import { dayProgress, weekSummary } from '../domain/progress';
import { useApp } from '../state/AppState';
import { useNav } from '../state/nav';
import type { Game } from '../state/useGame';
import { Bar, Empty, Panel, Pct, Stat } from '../ui/components';
import { Icon, type IconName } from '../ui/Icon';
import { QuestCard } from '../ui/QuestCard';

type RegionState = 'locked' | 'current' | 'explored' | 'visited' | 'open';

const STATE_LABEL: Record<RegionState, string> = {
  locked: 'Ainda não alcançada',
  current: 'Você está aqui',
  explored: 'Explorada',
  visited: 'Visitada, com pendências',
  open: 'Aberta',
};

const STATE_ICON: Record<RegionState, IconName> = {
  locked: 'lock',
  current: 'flag',
  explored: 'trophy',
  visited: 'map',
  open: 'compass',
};

export function WorldMap({ game }: { game: Game }) {
  const { state } = useApp();
  const { focus } = useNav();
  const { regions, today } = game;
  const currentKey = regions.find((r) => today >= r.start && today <= r.end)?.key;
  const focused = focus.week !== undefined ? regions.find((r) => r.week?.number === focus.week)?.key : undefined;
  const initial = focused ?? currentKey ?? regions[0]?.key;
  const [selected, setSelected] = useState(initial);

  const stateOf = (r: Region): RegionState => {
    if (r.key === currentKey) return 'current';
    if (r.week) {
      const s = weekSummary(game.views, r.week.number);
      if (s.total > 0 && s.done === s.total) return 'explored';
      if (r.start > today) return 'locked';
      return 'visited';
    }
    return r.start > today ? 'locked' : 'open';
  };

  const region = regions.find((r) => r.key === selected);

  return (
    <>
      <h1 className="screen-title">
        <Icon name="map" size={26} /> World Map
      </h1>
      <p className="screen-sub">Cada semana é uma região da jornada. Conclua todas as metas de uma semana para explorá-la.</p>

      <Panel className="map-panel">
        <ol className="map-path">
          {regions.map((r, i) => {
            const st = stateOf(r);
            const frac = r.week ? weekSummary(game.views, r.week.number).fraction : regionSessions(r, state).fraction;
            return (
              <li key={r.key} className={`map-node ${st} ${selected === r.key ? 'selected' : ''} ${i % 2 ? 'down' : 'up'}`}>
                <button onClick={() => setSelected(r.key)} aria-pressed={selected === r.key} title={STATE_LABEL[st]}>
                  <span className="map-tile">
                    <Icon name={regionIcon(r, st)} size={28} />
                  </span>
                  <span className="pixel map-name">{r.title}</span>
                  <span className="small muted">
                    {formatShort(r.start)}–{formatShort(r.end)}
                  </span>
                  <Bar value={frac} size="sm" />
                </button>
              </li>
            );
          })}
        </ol>
      </Panel>

      {region && <RegionDetail region={region} game={game} stateLabel={STATE_LABEL[stateOf(region)]} />}
    </>
  );
}

/** Ícone da região: troféu quando explorada; senão o tipo (preparação, prólogo, inexplorada) ou o estado. */
function regionIcon(r: Region, st: RegionState): IconName {
  if (st === 'explored') return 'trophy';
  if (r.kind === 'prep') return 'quill';
  if (r.kind === 'prologue') return 'boot';
  if (r.kind === 'unexplored') return 'compass';
  return STATE_ICON[st];
}

function regionSessions(r: Region, state: ReturnType<typeof useApp>['state']) {
  const quests = dailyQuestsBetween(r.start, r.end, state.plan!, state.settings);
  return dayProgress(quests, state.progress);
}

function RegionDetail({ region: r, game, stateLabel }: { region: Region; game: Game; stateLabel: string }) {
  const { state } = useApp();
  const { go } = useNav();
  const plan = state.plan!;
  const sessions = regionSessions(r, state);
  const views = r.week ? game.views.filter((v) => v.quest.week === r.week!.number) : [];
  const summary = r.week ? weekSummary(game.views, r.week.number) : undefined;
  const pending = views.filter((v) => v.status !== 'done');
  const nextWeek = r.week ? plan.weeks.find((w) => w.number === r.week!.number + 1) : plan.weeks.find((w) => w.start > r.end);
  const nextChallenges = nextWeek ? game.views.filter((v) => v.quest.week === nextWeek.number && !v.quest.optional) : [];
  const notes = r.week ? plan.notes.filter((n) => n.week === r.week!.number) : [];
  const events = plan.events.filter((e) => inRange(e.start, r.start, r.end) || inRange(r.start, e.start, e.end));

  return (
    <div className="grid-2 region-detail">
      <div className="stack">
        <Panel title={r.title} icon="flag" tone="scroll">
          <p className="small">
            {formatShort(r.start)} a {formatShort(r.end)} · {stateLabel}
            {r.week?.note ? ` · ${r.week.note}` : ''}
          </p>
          {r.kind === 'prologue' && !r.week && <p>Antes da primeira semana com metas: a rotina diária já vale, como prática livre de cada trilha.</p>}
          {r.kind === 'prologue' && r.week && <p>Prólogo das férias: a rotina diária já vale, e as metas abaixo preparam a Semana 1.</p>}
          {r.kind === 'prep' && <p>Antes das férias: um roteiro por dia, sem a grade diária. Cada dia é uma missão com meta, entrega e critério de conclusão.</p>}
          {events.map((e) => (
            <p key={e.key} className="small">
              <strong>{e.title}</strong> em {formatShort(e.start)}{e.kind === 'exam' ? ' · dia de descanso' : ''}
            </p>
          ))}
          {r.kind === 'unexplored' && <p>Período das férias ainda sem metas no planejamento. Adicione semanas no Obsidian e reimporte.</p>}
          <div className="grid-2 stats">
            {summary && <Stat icon="check" label="metas concluídas" value={`${summary.done}/${summary.total}`} tone={summary.done === summary.total && summary.total ? 'ok' : undefined} />}
            {sessions.quests.length > 0 && <Stat icon="sun" label="sessões principais" value={`${sessions.requiredDone}/${sessions.required}`} />}
          </div>
          {summary && (
            <>
              <span className="field-label">Progresso semanal</span>
              <Bar value={summary.fraction} label={<Pct value={summary.fraction} />} />
            </>
          )}
          {sessions.quests.length > 0 && (
            <>
              <span className="field-label">Atividades diárias</span>
              <Bar value={sessions.fraction} kind="xp" label={<Pct value={sessions.fraction} />} />
            </>
          )}
          {notes.map((n) => (
            <p key={n.key} className="small">
              <strong>{n.title ?? 'Observação'}:</strong> {n.text}
            </p>
          ))}
        </Panel>

        <Panel title="Próximos desafios" icon="compass">
          {nextChallenges.length ? (
            <ul className="link-list">
              {nextChallenges.map((v) => (
                <li key={v.quest.key}>
                  <button className="linkish" onClick={() => go('quests', { questKey: v.quest.key })}>
                    {nextWeek!.title} · {v.quest.trackLabel}: {v.quest.title}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nenhum desafio planejado depois desta região.</Empty>
          )}
        </Panel>
      </div>

      <Panel title={pending.length && views.length ? `Objetivos · ${pending.length} pendente(s)` : 'Objetivos'} icon="scroll">
        {views.length ? (
          <div className="stack">
            {views.map((v) => (
              <QuestCard key={v.quest.key} view={v} compact />
            ))}
          </div>
        ) : (
          <Empty>Sem metas semanais nesta região.</Empty>
        )}
      </Panel>
    </div>
  );
}
