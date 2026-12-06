import { useEffect, useMemo, useState } from 'react';
import { campaignsOf, normalize } from '../domain/config';
import { genericDone, STATUS_LABEL, type DerivedStatus } from '../domain/progress';
import { useApp } from '../state/AppState';
import { useNav } from '../state/nav';
import type { Game } from '../state/useGame';
import { Empty, Panel, TrackTag } from '../ui/components';
import { Icon } from '../ui/Icon';
import { QuestCard } from '../ui/QuestCard';

export function QuestLog({ game }: { game: Game }) {
  const { state, setDone } = useApp();
  const { focus } = useNav();
  const plan = state.plan!;
  const focused = focus.questKey ? game.byKey.get(focus.questKey) : undefined;

  const [week, setWeek] = useState<string>(focused ? String(focused.quest.week) : 'all');
  const [campaign, setCampaign] = useState('all');
  const [status, setStatus] = useState<'all' | 'open' | DerivedStatus>('all');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (focus.questKey) document.getElementById(`q-${focus.questKey}`)?.scrollIntoView({ block: 'center' });
  }, [focus.questKey]);

  const filtered = useMemo(() => {
    const q = normalize(query);
    return game.views.filter((v) => {
      if (week !== 'all' && String(v.quest.week) !== week) return false;
      if (campaign !== 'all' && v.quest.campaignId !== campaign) return false;
      if (category !== 'all' && v.quest.category !== category) return false;
      if (status === 'open' && v.status === 'done') return false;
      if (status !== 'all' && status !== 'open' && v.status !== status) return false;
      if (q && !normalize(`${v.quest.title} ${v.quest.description} ${v.quest.trackLabel}`).includes(q)) return false;
      return true;
    });
  }, [game.views, week, campaign, status, category, query]);

  const weeks = [...new Set(filtered.map((v) => v.quest.week))].sort((a, b) => a - b);
  const usedCampaigns = campaignsOf(plan).filter((c) => game.views.some((v) => v.quest.campaignId === c.id));

  return (
    <>
      <h1 className="screen-title">
        <Icon name="scroll" size={26} /> Quest Log
      </h1>
      <p className="screen-sub">
        {game.views.length} missões importadas de {plan.docs.length} documentos. Clique no título para ver detalhes, subtarefas e o texto original.
      </p>

      <Panel>
        <div className="filters">
          <label className="field">
            <span>Período</span>
            <select className="input" value={week} onChange={(e) => setWeek(e.target.value)}>
              <option value="all">Todas</option>
              {plan.weeks.map((w) => (
                <option key={w.number} value={w.number}>
                  {w.title}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Campanha</span>
            <select className="input" value={campaign} onChange={(e) => setCampaign(e.target.value)}>
              <option value="all">Todas</option>
              {usedCampaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Status</span>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
              <option value="all">Todos</option>
              <option value="open">Não concluídas</option>
              {(Object.keys(STATUS_LABEL) as DerivedStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Categoria</span>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">Todas</option>
              {state.settings.categories
                .filter((c) => game.views.some((v) => v.quest.category === c.id))
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
            </select>
          </label>
          <label className="field grow">
            <span>Buscar</span>
            <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ex.: Radar, consoantes, README" />
          </label>
        </div>
      </Panel>

      {weeks.length === 0 && (
        <Panel>
          <Empty>Nenhuma missão com esses filtros.</Empty>
        </Panel>
      )}

      {weeks.map((n) => {
        const w = plan.weeks.find((x) => x.number === n);
        const list = filtered.filter((v) => v.quest.week === n);
        return (
          <Panel key={n} title={`${w?.title ?? `Semana ${n}`}${w?.note ? ` · ${w.note}` : ''}`} icon="flag">
            <div className="stack">
              {list.map((v) => (
                <div key={v.quest.key} id={`q-${v.quest.key}`}>
                  <QuestCard view={v} compact defaultOpen={v.quest.key === focus.questKey} />
                </div>
              ))}
            </div>
          </Panel>
        );
      })}

      {plan.genericQuests.length > 0 && (
        <Panel title="Tarefas avulsas (checkboxes dos documentos)" icon="scroll">
          <ul className="daily-list">
            {plan.genericQuests.map((g) => (
              <li key={g.key} className="daily">
                <label className="check">
                  <input type="checkbox" className="pxcheck" checked={genericDone(g, state.progress)} onChange={(e) => setDone(g.key, e.target.checked)} />
                  <TrackTag trackKey={g.trackKey} />
                  <span>{g.title}</span>
                  <span className="source">{g.headingPath.join(' › ')}</span>
                </label>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {plan.orphans.length > 0 && (
        <Panel title="Arquivo: missões órfãs" icon="lock">
          <p className="small muted">Saíram dos arquivos .md, mas tinham progresso registrado, então foram preservadas.</p>
          <ul>
            {plan.orphans.map((o) => (
              <li key={o.key}>
                {o.title} <span className="source">{o.source.file}:{o.source.line}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}
