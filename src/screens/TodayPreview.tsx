// Visão provisória da Fase 3 para validar importação, geração diária e persistência.
// Será substituída pela tela Daily Quests completa na Fase 4.
import { useState } from 'react';
import { addDays, daysBetween, formatLong, today } from '../domain/calendar';
import { dailyQuestsFor, vacationRange, weekFor } from '../domain/daily';
import { useApp } from '../state/AppState';

export function TodayPreview({ onReimport }: { onReimport(): void }) {
  const { state, setDone } = useApp();
  const plan = state.plan!;
  const range = vacationRange(plan, state.settings);
  const now = today();
  const [date, setDate] = useState(now < range.start ? range.start : now);
  const quests = dailyQuestsFor(date, plan, state.settings);
  const week = weekFor(plan, date);
  const required = quests.filter((q) => q.slot.kind === 'session' && !q.optional);
  const doneCount = required.filter((q) => state.progress[q.key]?.status === 'done').length;

  return (
    <section className="panel">
      <header className="panel-header">
        <h2>Missões do dia</h2>
        <button className="btn ghost" onClick={onReimport}>
          Reimportar planejamento
        </button>
      </header>

      {now < range.start && (
        <p className="banner">A jornada começa em {daysBetween(now, range.start)} dias. Mostrando a prévia do primeiro dia.</p>
      )}

      <div className="day-nav">
        <button className="btn" onClick={() => setDate((d) => addDays(d, -1))}>
          ◀
        </button>
        <strong>{formatLong(date)}</strong>
        <span className="muted">{week ? week.title : date < (plan.weeks[0]?.start ?? '') ? 'Prólogo' : '—'}</span>
        <button className="btn" onClick={() => setDate((d) => addDays(d, 1))}>
          ▶
        </button>
        {date !== now && (
          <button className="btn ghost" onClick={() => setDate(now)}>
            Hoje
          </button>
        )}
      </div>

      {quests.length === 0 ? (
        <p className="muted">Nenhuma missão neste dia (fora do período das férias).</p>
      ) : (
        <>
          <p className="muted">
            {doneCount}/{required.length} sessões principais concluídas
          </p>
          <ul className="daily-list">
            {quests.map((q) => {
              const done = state.progress[q.key]?.status === 'done';
              if (q.slot.kind === 'free') {
                return (
                  <li key={q.key} className="daily free">
                    {q.slot.label}
                  </li>
                );
              }
              return (
                <li key={q.key} className={`daily ${done ? 'done' : ''} ${q.optional ? 'optional' : ''}`}>
                  <label className="check">
                    <input type="checkbox" checked={done} onChange={(e) => setDone(q.key, e.target.checked)} />
                    <span className="time">{q.slot.start ?? q.slot.period ?? ''}</span>
                    <strong>{q.slot.label}</strong>
                    {q.slot.durationMin && <span>{q.slot.durationMin} min</span>}
                    {q.slot.mve && <span className="chip">MVE</span>}
                    {q.optional && <span className="chip">bônus</span>}
                    {q.slot.detail && <span className="muted">· {q.slot.detail}</span>}
                  </label>
                  {q.weeklyQuest && <p className="linked">→ {q.weeklyQuest.title}</p>}
                  {!q.weeklyQuest && q.slot.kind === 'session' && !week && (
                    <p className="linked muted">→ prática livre (sem meta semanal definida para este período)</p>
                  )}
                  {q.related.map((r) => (
                    <p key={r.key} className="linked">
                      → {r.trackLabel}: {r.title}
                    </p>
                  ))}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
