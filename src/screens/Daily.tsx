import { useState } from 'react';
import { addDays, formatLong, formatShort, inRange } from '../domain/calendar';
import { dailyQuestsFor, datedQuestsFor, restReason, weekFor, type DailyQuest } from '../domain/daily';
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
  const { range, planRange, today } = game;
  const [date, setDate] = useState(focus.date ?? (today < planRange.start ? planRange.start : today));

  const quests = dailyQuestsFor(date, plan, state.settings);
  const day = dayProgress(quests, state.progress);
  const week = weekFor(plan, date);
  const inVacation = inRange(date, range.start, range.end);
  const outside = !inRange(date, planRange.start, planRange.end);
  const region = game.regions.find((r) => inRange(date, r.start, r.end))?.title ?? 'Fora do mapa';
  const rest = restReason(plan, state.settings, date);
  // Roteiro por dia (ex.: Dia 1 da preparação para a prova) e avisos com data (ex.: dicas do dia da prova).
  const dated = datedQuestsFor(plan, date).map((q) => game.byKey.get(q.key)!).filter(Boolean);
  const dayNotes = plan.notes.filter((n) => n.date === date);

  // Regras do plano ligadas às trilhas de hoje (ex.: método do Tailandês). Ficam de fora as observações de
  // semana, as datadas e as de documentos à parte; as gerais só valem se vierem da grade (cronograma).
  const tracks = new Set([...quests.map((q) => q.slot.trackKey), ...dated.map((v) => v.quest.trackKey)]);
  const fromSchedule = (file: string) => plan.docs.some((d) => d.name === file && d.kinds.includes('schedule'));
  const tips = plan.notes.filter(
    (n) => n.week === undefined && n.date === undefined && (n.trackKey === 'geral' ? fromSchedule(n.source.file) : tracks.has(n.trackKey)),
  );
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

      {(dated.length > 0 || dayNotes.length > 0) && (
        <Panel title={dated.length ? `Roteiro do dia · ${week?.title ?? ''}` : 'Para hoje'} icon="scroll" className="dated-panel">
          {dayNotes.length > 0 && (
            <ul className="day-notes">
              {dayNotes.map((n) => (
                <li key={n.key}>
                  {n.title && <strong>{n.title}: </strong>}
                  {n.text}
                </li>
              ))}
            </ul>
          )}
          <div className="stack">
            {dated.map((v) => (
              <QuestCard key={v.quest.key} view={v} defaultOpen />
            ))}
          </div>
        </Panel>
      )}

      {outside ? (
        <Panel>
          <Empty icon="moon">
            Fora do período planejado ({formatShort(planRange.start)} a {formatShort(planRange.end)}).
          </Empty>
        </Panel>
      ) : !inVacation ? (
        dated.length === 0 && (
          <Panel>
            <Empty icon="moon">Antes das férias: a grade diária começa em {formatShort(range.start)}.</Empty>
          </Panel>
        )
      ) : (
        <div className="daily-layout">
          <Panel title="Missões do dia" icon="sun">
            {rest && <p className="banner">Dia de descanso ({rest}): tudo hoje é bônus.</p>}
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
                {week ? 'Nenhuma meta semanal ligada às sessões de hoje.' : `${region}: sem metas semanais definidas. As sessões contam como prática livre.`}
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
