import { useState } from 'react';
import { formatShort } from '../domain/calendar';
import { CAMPAIGNS } from '../domain/config';
import { campaignSummary, visibleCampaigns, type QuestView } from '../domain/progress';
import { useApp } from '../state/AppState';
import { useNav } from '../state/nav';
import type { Game } from '../state/useGame';
import { Bar, Empty, Panel, Pct } from '../ui/components';
import { Icon } from '../ui/Icon';
import { QuestCard } from '../ui/QuestCard';

const CAMPAIGN_ICON: Record<string, Parameters<typeof Icon>[0]['name']> = {
  'ia-ml': 'spark',
  eletronica: 'chip',
  tailandes: 'globe',
  ingles: 'globe',
  site: 'quill',
  pos: 'scroll',
  oficios: 'heart',
  outros: 'scroll',
};

export function Campaigns({ game }: { game: Game }) {
  const { state } = useApp();
  const { focus } = useNav();
  const [selected, setSelected] = useState<string | undefined>(focus.campaignId);
  const plan = state.plan!;
  const campaigns = visibleCampaigns(plan);

  if (selected) return <CampaignDetail id={selected} game={game} onBack={() => setSelected(undefined)} />;

  return (
    <>
      <h1 className="screen-title">
        <Icon name="flag" size={26} /> Campaigns
      </h1>
      <p className="screen-sub">Os grandes objetivos do plano. Cada campanha reúne as missões das suas trilhas, em ordem cronológica.</p>
      <div className="grid-3">
        {campaigns.map((c) => {
          const views = game.views.filter((v) => v.quest.campaignId === c.id);
          const s = campaignSummary(game.views, c.id);
          const next = nextStep(views);
          const last = views.length ? plan.weeks.find((w) => w.number === Math.max(...views.map((v) => v.quest.week))) : undefined;
          return (
            <button key={c.id} className="campaign-card" onClick={() => setSelected(c.id)}>
              <div className="row">
                <Icon name={CAMPAIGN_ICON[c.id] ?? 'flag'} size={22} />
                <strong className="pixel">{c.name}</strong>
              </div>
              <p className="small">{c.goal}</p>
              {views.length ? (
                <>
                  <Bar value={s.fraction} label={<Pct value={s.fraction} />} />
                  <p className="small muted">
                    {s.done}/{s.total} concluídas · {s.total - s.done} restantes{last ? ` · prazo ${formatShort(last.end)}` : ''}
                  </p>
                  {next && <p className="small">Próxima: {next.quest.title}</p>}
                </>
              ) : (
                <p className="small muted">Sem missões planejadas ainda.</p>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}

function nextStep(views: QuestView[]): QuestView | undefined {
  return [...views].sort((a, b) => a.quest.week - b.quest.week).find((v) => v.status !== 'done');
}

function CampaignDetail({ id, game, onBack }: { id: string; game: Game; onBack(): void }) {
  const { state } = useApp();
  const plan = state.plan!;
  const c = CAMPAIGNS.find((x) => x.id === id)!;
  const views = game.views.filter((v) => v.quest.campaignId === id).sort((a, b) => a.quest.week - b.quest.week || a.quest.source.line - b.quest.source.line);
  const s = campaignSummary(game.views, id);
  const next = nextStep(views);
  const keys = new Set(views.map((v) => v.quest.key));
  const history = state.events.filter((e) => keys.has(e.key) && (e.type === 'complete' || e.type === 'uncomplete')).slice(-10).reverse();
  const titleOf = (key: string) => game.byKey.get(key)?.quest.title ?? key;

  return (
    <>
      <div className="row">
        <button className="btn sm ghost" onClick={onBack}>
          <Icon name="arrowL" size={10} /> Campanhas
        </button>
      </div>
      <h1 className="screen-title">
        <Icon name={CAMPAIGN_ICON[id] ?? 'flag'} size={26} /> {c.name}
      </h1>
      <div className="grid-2">
        <Panel title="Objetivo final" icon="trophy" tone="scroll">
          <p>{c.goal}</p>
          <Bar value={s.fraction} size="lg" label={<Pct value={s.fraction} />} />
          <p className="small">
            {s.done} concluídas · {s.total - s.done} restantes · {views.length} missões no total
          </p>
          {next && (
            <p>
              <span className="field-label">Próxima etapa</span>S{next.quest.week} · {next.quest.title}
            </p>
          )}
        </Panel>
        <Panel title="Histórico de evolução" icon="hourglass">
          {history.length ? (
            <ul className="events">
              {history.map((e) => (
                <li key={e.id}>
                  <span className="pixel event-date">{formatShort(e.date)}</span>
                  <span>
                    {e.type === 'complete' ? 'Concluiu' : 'Reabriu'} {titleOf(e.key)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty icon="hourglass">Nenhuma conclusão registrada ainda.</Empty>
          )}
        </Panel>
      </div>

      <Panel title="Linha do tempo" icon="map">
        {views.length === 0 ? (
          <Empty>Esta campanha ainda não tem missões nos documentos.</Empty>
        ) : (
          <ol className="timeline">
            {views.map((v) => {
              const w = plan.weeks.find((x) => x.number === v.quest.week);
              return (
                <li key={v.quest.key} className={`tl-${v.status}`}>
                  <div className="tl-when pixel">
                    {w?.title}
                    <span className="muted small">
                      {w ? `${formatShort(w.start)}–${formatShort(w.end)}` : ''}
                    </span>
                  </div>
                  <QuestCard view={v} compact />
                </li>
              );
            })}
          </ol>
        )}
      </Panel>
    </>
  );
}
