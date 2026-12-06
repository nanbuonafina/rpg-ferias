import { useState } from 'react';
import { addDays, formatLong, formatShort } from '../domain/calendar';
import { dailyQuestsFor, weekFor, type DailyQuest } from '../domain/daily';
import { dayProgress } from '../domain/progress';
import { sessionXp } from '../domain/xp';
import { useApp } from '../state/AppState';
import { useNav } from '../state/nav';
import type { Game } from '../state/useGame';
import { Bar, Empty, Panel, TrackTag } from '../ui/components';
import { Icon } from '../ui/Icon';
import { QuestCard } from '../ui/QuestCard';

export function Daily({ game }: { game: Game }) {
  const { state } = useApp();
  const { focus } = useNav();
  const plan = state.plan!;
  const { range, today } = game;
  const [date, setDate] = useState(focus.date ?? (today < range.start ? range.start : today));

  const quests = dailyQuestsFor(date, plan, state.settings);
  const day = dayProgress(quests, state.progress);
  const week = weekFor(plan, date);
  const outside = date < range.start || date > range.end;
  const region = week ? week.title : date < (plan.weeks[0]?.start ?? '') ? 'Prólogo' : 'Terras inexploradas';

  // Regras do cronograma ligadas às trilhas de hoje (ex.: método do Tailandês), sem as de semana.
  const tracks = new Set(quests.map((q) => q.slot.trackKey));
  const tips = plan.notes.filter((n) => n.week === undefined && (n.trackKey === 'geral' || tracks.has(n.trackKey)));
  const linked = [...new Map(quests.flatMap((q) => [q.weeklyQuest, ...q.related]).filter((q) => !!q).map((q) => [q!.key, q!])).values()];

  return (
    <>
      <h1 className="screen-title">
        <Icon name="sun" size={26} /> Daily Quests
      </h1>

      <div className="day-nav">
        <button className="btn icon-only" onClick={() => setDate((d) => addDays(d, -1))} aria-label="Dia anterior">
          <Icon name="arrowL" size={12} />
        </button>
        <div className="day-title">
          <strong className="pixel">{formatLong(date)}</strong>
          <span className="muted small">
            {region}
            {date === today ? ' · hoje' : ''}
          </span>
        </div>
        <button className="btn icon-only" onClick={() => setDate((d) => addDays(d, 1))} aria-label="Próximo dia">
          <Icon name="arrowR" size={12} />
        </button>
        {date !== today && (
          <button className="btn sm ghost" onClick={() => setDate(today)}>
            Hoje
          </button>
        )}
      </div>

      {outside ? (
        <Panel>
          <Empty icon="moon">
            Fora do período das férias ({formatShort(range.start)} a {formatShort(range.end)}).
          </Empty>
        </Panel>
      ) : (
        <div className="daily-layout">
          <Panel title="Missões do dia" icon="sun">
            {quests.some((q) => q.restDay) && <p className="banner">Dia de descanso de Carnaval: tudo hoje é bônus.</p>}
            <Bar value={day.fraction} size="lg" label={`${day.requiredDone}/${day.required} principais`} />
            {day.bonusDone > 0 && <p className="small muted">+ {day.bonusDone} bônus concluída(s)</p>}
            <ul className="daily-list">
              {quests.map((q) => (
                <DailyRow key={q.key} quest={q} done={state.progress[q.key]?.status === 'done'} />
              ))}
            </ul>
            {tips.length > 0 && (
              <details className="more tips">
                <summary>Regras do plano para hoje ({tips.length})</summary>
                <ul>
                  {tips.map((n) => (
                    <li key={n.key}>
                      {n.title && <strong>{n.title}: </strong>}
                      {n.text}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Panel>

          <Panel title={week ? `Metas ligadas · ${week.title}` : 'Metas ligadas'} icon="scroll">
            {linked.length ? (
              <div className="stack">
                {linked.map((q) => {
                  const v = game.byKey.get(q.key);
                  return v ? <QuestCard key={q.key} view={v} compact /> : null;
                })}
              </div>
            ) : (
              <Empty>
                {week ? 'Nenhuma meta semanal ligada às sessões de hoje.' : 'Prólogo: sem metas semanais definidas. As sessões contam como prática livre.'}
              </Empty>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}

export function DailyRow({ quest: q, done, compact = false }: { quest: DailyQuest; done: boolean; compact?: boolean }) {
  const { state, setDone } = useApp();
  if (q.slot.kind === 'free') {
    return (
      <li className="daily free">
        <Icon name="moon" size={14} /> {q.slot.label}
      </li>
    );
  }
  const linkedView = q.weeklyQuest;
  return (
    <li className={`daily ${done ? 'done' : ''} ${q.optional ? 'optional' : ''}`}>
      <label className="check daily-main">
        <input type="checkbox" className="pxcheck" checked={done} onChange={(e) => setDone(q.key, e.target.checked)} />
        <span className="time">{q.slot.start ?? q.slot.period ?? ''}</span>
        <TrackTag trackKey={q.slot.trackKey} label={q.slot.label} />
        {q.slot.durationMin !== undefined && <span className="small">{q.slot.durationMin} min</span>}
        {q.slot.mve && (
          <span className="chip" title="Mínimo viável: sessão curta só para manter o hábito">
            MVE
          </span>
        )}
        {q.optional && <span className="chip">bônus</span>}
        {!compact && q.slot.detail && <span className="muted small">· {q.slot.detail}</span>}
        <span className="spacer" />
        <span className="xp-tag pixel">+{sessionXp(q.slot, state.settings.xp)}</span>
      </label>
      {!compact && linkedView && (
        <p className="linked">
          <Icon name="arrowR" size={8} /> {linkedView.title}
        </p>
      )}
      {!compact &&
        q.related.map((r) => (
          <p key={r.key} className="linked">
            <Icon name="arrowR" size={8} /> {r.trackLabel}: {r.title}
          </p>
        ))}
    </li>
  );
}
