import { useMemo, useState, type ReactNode } from 'react';
import { formatShort, WEEKDAY_SHORT } from '../domain/calendar';
import { campaignName, normalize, trackDef } from '../domain/config';
import type { ISODate, Plan, ScheduleSlot, WeeklyQuest } from '../domain/types';
import { useApp } from '../state/AppState';
import { diffPlans } from './merge';

export interface PreviewDecision {
  acceptedSubtasks: Record<string, string[]>;
  vacationStart?: ISODate;
}

interface Props {
  plan: Plan;
  folder: string;
  busy: boolean;
  error?: string;
  onBack(): void;
  onConfirm(decision: PreviewDecision): void;
}

export function ImportPreview({ plan, folder, busy, error, onBack, onConfirm }: Props) {
  const { state } = useApp();
  const diff = useMemo(() => diffPlans(state.plan, plan, state.progress), [state.plan, plan, state.progress]);

  // Sugestões de subtarefas: marcadas por padrão, exceto as que já existem no progresso.
  const [accepted, setAccepted] = useState<Record<string, Set<string>>>(() => {
    const init: Record<string, Set<string>> = {};
    for (const q of plan.weeklyQuests) {
      const existing = new Set((state.progress[q.key]?.subtasks ?? []).map((s) => normalize(s.text)));
      init[q.key] = new Set(q.suggestedSubtasks.filter((s) => !existing.has(normalize(s))));
    }
    return init;
  });
  const suggested = plan.overview?.suggestedStart;
  const [useSuggestedStart, setUseSuggestedStart] = useState(!!suggested && suggested !== state.settings.vacationStart);

  const toggle = (questKey: string, text: string) =>
    setAccepted((prev) => {
      const next = new Set(prev[questKey]);
      if (next.has(text)) next.delete(text);
      else next.add(text);
      return { ...prev, [questKey]: next };
    });

  const byKey = new Map(plan.weeklyQuests.map((q) => [q.key, q]));
  const sessions = plan.slots.filter((s) => s.kind !== 'habit');
  const habits = plan.slots.filter((s) => s.kind === 'habit' && s.weekday === 0);
  const confirm = () =>
    onConfirm({
      acceptedSubtasks: Object.fromEntries(Object.entries(accepted).map(([k, v]) => [k, [...v]])),
      vacationStart: useSuggestedStart ? suggested : undefined,
    });

  return (
    <section className="panel preview">
      <header className="panel-header">
        <h2>Prévia da importação</h2>
        <span className="muted small">Fonte: {folder}</span>
      </header>

      <div className="chips">
        <span className="chip">{plan.docs.length} documentos</span>
        <span className="chip">{plan.weeks.length} períodos (semanas, prólogo, preparação)</span>
        <span className="chip">{plan.weeklyQuests.length} missões semanais</span>
        <span className="chip">{sessions.filter((s) => s.kind === 'session').length} sessões na grade</span>
        <span className="chip">{plan.notes.length} observações</span>
        {plan.references.length > 0 && <span className="chip">{plan.references.length} trechos de apoio e gabarito</span>}
        {plan.genericQuests.length > 0 && <span className="chip">{plan.genericQuests.length} tarefas avulsas</span>}
        {plan.warnings.length > 0 && <span className="chip warn">{plan.warnings.length} avisos</span>}
      </div>

      {plan.warnings.length > 0 && (
        <Section title="Avisos">
          <ul className="warnings">
            {plan.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Section>
      )}

      {state.plan && (
        <Section title="Comparação com a importação anterior">
          <p>
            {diff.added.length} novas · {diff.changed.length} com texto alterado · {diff.unchanged.length} iguais ·{' '}
            {diff.removed.length} removidas
          </p>
          {diff.changed.length > 0 && (
            <ul>
              {diff.changed.map(({ after }) => (
                <li key={after.key}>
                  Texto atualizado: <strong>{after.title}</strong> (o progresso continua ligado)
                </li>
              ))}
            </ul>
          )}
          {diff.removed.length > 0 && (
            <ul>
              {diff.removed.map(({ quest, hasProgress }) => (
                <li key={quest.key}>
                  {quest.title} —{' '}
                  {hasProgress ? 'tem progresso: será mantida no arquivo de missões órfãs' : 'sem progresso: será descartada'}
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      <Section title="Datas">
        <p>
          Início das férias configurado: <strong>{formatShort(state.settings.vacationStart)}/{state.settings.vacationStart.slice(0, 4)}</strong>.
          A grade diária vale a partir dessa data.
        </p>
        {suggested && suggested !== state.settings.vacationStart && (
          <label className="check">
            <input type="checkbox" checked={useSuggestedStart} onChange={(e) => setUseSuggestedStart(e.target.checked)} />
            Usar a data encontrada no plano geral: {formatShort(suggested)}/{suggested.slice(0, 4)}
          </label>
        )}
        {plan.events.map((e) => (
          <p key={e.key} className="muted">
            Evento: {e.title} {e.approximate ? '(aproximado) ' : ''}
            {e.start === e.end ? `em ${formatShort(e.start)}` : `de ${formatShort(e.start)} a ${formatShort(e.end)}`}
            {e.kind === 'exam' ? ' · dia de descanso: as sessões da grade viram bônus' : ''}
          </p>
        ))}
      </Section>

      <Section title="Semanas e missões">
        {plan.weeks.map((w) => (
          <div key={w.number} className="week-block">
            <h4>
              {w.title} · {formatShort(w.start)}–{formatShort(w.end)}
              {w.note && <span className="muted"> · {w.note}</span>}
            </h4>
            {plan.weeklyQuests
              .filter((q) => q.week === w.number)
              .map((q) => (
                <QuestPreview key={q.key} quest={q} campaign={campaignName(plan, q.campaignId)} byKey={byKey} accepted={accepted[q.key]} onToggle={toggle} />
              ))}
            {plan.notes
              .filter((n) => n.week === w.number)
              .map((n) => (
                <p key={n.key} className="note">
                  <strong>{n.title ?? 'Observação'}:</strong> {n.text}
                </p>
              ))}
          </div>
        ))}
      </Section>

      {sessions.length > 0 && (
        <Section title="Grade semanal (missões diárias)">
          <table className="grid">
            <tbody>
              {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
                <tr key={wd}>
                  <th>{WEEKDAY_SHORT[wd]}</th>
                  <td>
                    {sessions
                      .filter((s) => s.weekday === wd)
                      .map((s) => (
                        <SlotChip key={s.key} slot={s} />
                      ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {habits.map((h) => (
            <p key={h.key} className="muted small">
              Hábito diário opcional: {h.label} {h.durationMin} min {h.detail ? `(${h.detail})` : ''}
            </p>
          ))}
        </Section>
      )}

      {plan.notes.some((n) => n.week === undefined) && (
        <Section title="Regras e observações">
          <ul>
            {plan.notes
              .filter((n) => n.week === undefined)
              .map((n) => (
                <li key={n.key}>
                  {n.date && <span className="pixel event-date">{formatShort(n.date)} </span>}
                  {n.title && <strong>{n.title}: </strong>}
                  {n.text}
                  <span className="source"> {n.source.file}:{n.source.line}</span>
                </li>
              ))}
          </ul>
        </Section>
      )}

      {plan.overview && (
        <Section title={`Plano geral (${plan.overview.file})`}>
          {plan.overview.paragraphs.map((p, i) => (
            <p key={i} className="overview">
              {p}
            </p>
          ))}
        </Section>
      )}

      <Section title="Documentos">
        <ul>
          {plan.docs.map((d) => (
            <li key={d.path}>
              {d.path} — {d.kinds.length ? d.kinds.join(', ') : 'não reconhecido'}
            </li>
          ))}
        </ul>
      </Section>

      {error && <p className="error">{error}</p>}
      <footer className="actions sticky">
        <button className="btn ghost" disabled={busy} onClick={onBack}>
          Voltar
        </button>
        <button className="btn primary" disabled={busy || !plan.docs.length} onClick={confirm}>
          {busy ? 'Gravando…' : 'Confirmar importação'}
        </button>
      </footer>
    </section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="section" open>
      <summary>{title}</summary>
      {children}
    </details>
  );
}

function QuestPreview({
  quest: q,
  campaign,
  byKey,
  accepted,
  onToggle,
}: {
  quest: WeeklyQuest;
  campaign: string;
  byKey: Map<string, WeeklyQuest>;
  accepted?: Set<string>;
  onToggle(key: string, text: string): void;
}) {
  return (
    <article className="quest-preview">
      <div className="quest-head">
        <span className={`track track-${q.trackKey}`}>{q.trackLabel || trackDef(q.trackKey).label}</span>
        <strong>{q.title}</strong>
        <span className="muted small">
          {q.date ? `${formatShort(q.date)} · ` : ''}
          {campaign} · P{q.priority}
          {q.optional ? ' · bônus' : ''}
        </span>
      </div>
      <p>{q.description}</p>
      {q.deliverable && (
        <p>
          <strong>Entregável:</strong> {q.deliverable}
        </p>
      )}
      {q.criterion && (
        <p>
          <strong>Dia concluído quando:</strong> {q.criterion}
        </p>
      )}
      {q.fields?.map((f, i) => (
        <p key={i} className="small">
          <strong>{f.label}:</strong> {f.text}
        </p>
      ))}
      {(q.answerKeys?.length ?? 0) > 0 && (
        <p className="muted small">{q.answerKeys!.length} trecho(s) de gabarito ligados (ficam fechados até você abrir).</p>
      )}
      {q.silver && (
        <p>
          <strong>Prata (mínimo):</strong> {q.silver}
        </p>
      )}
      {q.project && (
        <p className="muted small">
          Projeto: {q.project.name}
          {q.project.version !== undefined ? ` v${q.project.version}` : ''}
        </p>
      )}
      {q.dependsOn.length > 0 && (
        <p className="muted small">
          Depende de (sugerido): {q.dependsOn.map((k) => byKey.get(k)?.title ?? k).join(', ')}
        </p>
      )}
      {q.suggestedSubtasks.length > 0 && (
        <div className="subtasks">
          <span className="small">Subtarefas sugeridas (desmarque as que não quiser):</span>
          {q.suggestedSubtasks.map((s) => (
            <label key={s} className="check">
              <input type="checkbox" checked={accepted?.has(s) ?? false} onChange={() => onToggle(q.key, s)} />
              {s}
            </label>
          ))}
        </div>
      )}
      <span className="source">
        {q.source.file}:{q.source.line}
      </span>
    </article>
  );
}

function SlotChip({ slot: s }: { slot: ScheduleSlot }) {
  const when = s.start ?? s.period ?? '';
  const dur = s.durationMin ? ` ${s.durationMin}min` : '';
  return (
    <span className={`slot slot-${s.kind} ${s.optional ? 'optional' : ''}`} title={s.raw}>
      {when && <em>{when} </em>}
      {s.label}
      {s.mve ? ' (MVE)' : ''}
      {dur}
      {s.detail ? ` · ${s.detail}` : ''}
    </span>
  );
}
