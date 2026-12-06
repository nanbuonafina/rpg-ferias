// Cartão de missão semanal: resumo + detalhes expansíveis + ações (Ouro/Prata/desfazer, subtarefas).
import { useState } from 'react';
import { formatLong, formatShort } from '../domain/calendar';
import { campaignsOf, weekShort } from '../domain/config';
import type { QuestView } from '../domain/progress';
import { questXp } from '../domain/xp';
import { useApp } from '../state/AppState';
import { useGame } from '../state/useGame';
import { Bar, MedalBadge, StatusBadge, TrackTag } from './components';
import { Icon } from './Icon';

interface Props {
  view: QuestView;
  defaultOpen?: boolean;
  /** Esconde a semana/prazo quando o contexto já mostra (ex.: dentro de uma semana do mapa). */
  compact?: boolean;
}

export function QuestCard({ view, defaultOpen = false, compact = false }: Props) {
  const { state, completeQuest, toggleSubtask } = useApp();
  const game = useGame();
  const [open, setOpen] = useState(defaultOpen);
  const { quest: q, status, fraction, progress, deadline, sessionsDone } = view;
  const rules = state.settings.xp;
  const done = status === 'done';
  const plan = state.plan!;
  const campaign = campaignsOf(plan).find((c) => c.id === q.campaignId);
  const week = plan.weeks.find((w) => w.number === q.week);
  const subtasks = progress?.subtasks ?? [];
  const answers = (q.answerKeys ?? []).map((k) => plan.references.find((r) => r.key === k)).filter((r) => !!r);

  return (
    <article className={`quest-card ${status} ${q.optional ? 'optional' : ''}`}>
      <div className="quest-top">
        <TrackTag trackKey={q.trackKey} label={q.trackLabel} />
        <div className="quest-title">
          <button onClick={() => setOpen((o) => !o)} aria-expanded={open}>
            {q.title}
          </button>
        </div>
        <MedalBadge medal={done ? progress?.medal ?? 'gold' : undefined} />
        <StatusBadge status={status} />
      </div>

      <div className="quest-meta">
        {q.date ? (
          <span>{compact ? formatShort(q.date) : `${week?.title ?? weekShort(plan, q.week)} · ${formatLong(q.date)}`}</span>
        ) : (
          !compact && (
            <span>
              {week?.title ?? weekShort(plan, q.week)} · até {formatShort(deadline)}
            </span>
          )
        )}
        {campaign && <span>{campaign.name}</span>}
        <span>P{q.priority}{q.optional ? ' · bônus' : ''}</span>
        {q.project && (
          <span>
            {q.project.name}
            {q.project.version !== undefined ? ` v${q.project.version}` : ''}
          </span>
        )}
        {sessionsDone > 0 && <span>{sessionsDone} sessão(ões) feitas</span>}
        <span className="pixel">
          <Icon name="star" size={11} /> {questXp(q, 'gold', rules)} XP
        </span>
      </div>

      {subtasks.length > 0 && <Bar value={fraction} size="sm" />}

      {open && (
        <div className="quest-body">
          <p>
            {q.date && <span className="field-label">Meta</span>}
            {q.description}
          </p>
          {q.fields?.map((f, i) => (
            <div key={i} className="quest-field">
              <span className="field-label">{f.label}</span>
              <span className="field-text">{f.text}</span>
            </div>
          ))}
          {q.deliverable && (
            <p>
              <span className="field-label">{q.date ? 'Entrega' : 'Entregável'}</span>
              {q.deliverable}
            </p>
          )}
          {q.criterion && (
            <p>
              <span className="field-label">Dia concluído quando</span>
              {q.criterion}
            </p>
          )}
          {q.silver && (
            <p>
              <span className="field-label">Prata</span>
              {q.silver}
            </p>
          )}
          {subtasks.length > 0 && (
            <ul className="subtask-list">
              {subtasks.map((s) => (
                <li key={s.id} className={s.done ? 'done' : ''}>
                  <label className="check">
                    <input type="checkbox" className="pxcheck" checked={s.done} onChange={() => toggleSubtask(q.key, s.id)} />
                    <span>{s.text}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {q.dependsOn.length > 0 && (
            <p className="small">
              <span className="field-label">Depende de</span>
              {q.dependsOn.map((k, i) => {
                const dep = game?.byKey.get(k);
                return (
                  <span key={k}>
                    {i > 0 && ', '}
                    {dep ? `${dep.quest.title} (${weekShort(plan, dep.quest.week)}${dep.status === 'done' ? ', ok' : ''})` : k}
                  </span>
                );
              })}
              <span className="muted"> · sugerido</span>
            </p>
          )}
          {answers.length > 0 && (
            // Gabarito lacrado: nunca aparece como dica; só abre por escolha, depois de resolver.
            <details className="more answer-key">
              <summary>
                <Icon name="lock" size={10} /> Gabarito: abrir só depois de resolver ({answers.length})
              </summary>
              {answers.map((r) => (
                <div key={r.key}>
                  <span className="field-label">{r.title}</span>
                  <div className="raw">{r.text}</div>
                </div>
              ))}
            </details>
          )}
          <details className="more">
            <summary>Texto original</summary>
            <div className="raw">{q.raw}</div>
            <span className="source">
              {q.source.file}:{q.source.line}
            </span>
          </details>
          <div className="row" style={{ marginTop: 8 }}>
            {done ? (
              <button className="btn sm ghost" onClick={() => completeQuest(q.key, null)}>
                Desfazer conclusão
              </button>
            ) : (
              <>
                <button className="btn sm primary" onClick={() => completeQuest(q.key, 'gold')}>
                  <Icon name="medal" size={12} /> Concluir · Ouro
                </button>
                {q.silver && (
                  <button className="btn sm silver" onClick={() => completeQuest(q.key, 'silver')}>
                    Concluir · Prata
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
