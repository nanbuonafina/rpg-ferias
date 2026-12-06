import { addDays, daysBetween, formatShort, weekdayOf } from '../domain/calendar';
import { weekShort } from '../domain/config';
import { dailyQuestsFor } from '../domain/daily';
import { currentWeekNumber, dayProgress, weekSummary } from '../domain/progress';
import type { ISODate } from '../domain/types';
import { useApp } from '../state/AppState';
import { useNav } from '../state/nav';
import type { Game } from '../state/useGame';
import { Bar, Empty, Panel, Pct, Stat } from '../ui/components';
import { Icon } from '../ui/Icon';
import { QuestCard } from '../ui/QuestCard';
import { DailyRow } from './Daily';

const PACE_TEXT: Record<string, string> = {
  antes: 'A jornada ainda não começou',
  adiantado: 'Adiantado em relação ao plano',
  'no ritmo': 'No ritmo do plano',
  'um pouco atrás': 'Um pouco atrás do plano: o buffer de sábado ajuda',
  concluído: 'Jornada concluída!',
};

export function Dashboard({ game }: { game: Game }) {
  const { state } = useApp();
  const { go } = useNav();
  const plan = state.plan!;
  const { overall, today, range, todayDated } = game;
  const beforeStart = today < range.start;
  // Antes das férias, o painel do dia mostra o roteiro de hoje (se houver) ou o primeiro dia da grade.
  const showDated = todayDated.length > 0;

  const weekNo = currentWeekNumber(plan, today) ?? plan.weeks.find((w) => w.start > today)?.number;
  const week = plan.weeks.find((w) => w.number === weekNo);
  const weekViews = game.views.filter((v) => v.quest.week === weekNo);
  const late = game.views.filter((v) => v.status === 'late');

  return (
    <>
      <h1 className="screen-title">
        <Icon name="castle" size={26} /> Visão geral
      </h1>

      {beforeStart && (
        <p className="banner">
          <strong className="pixel">Faltam {daysBetween(today, range.start)} dias</strong> para as férias começarem (
          {formatShort(range.start)}).{' '}
          {showDated
            ? `Hoje é ${todayDated.map((v) => v.quest.title.split(' · ')[0]).join(', ')} de ${plan.weeks.find((w) => w.number === todayDated[0]!.quest.week)?.title ?? 'preparação'}.`
            : 'Você já pode explorar o mapa e as missões.'}
        </p>
      )}

      <div className="grid-2">
        <Panel title="Progresso do plano" icon="compass">
          <Bar value={overall.fraction} size="lg" marker={game.pace.expected} label={<Pct value={overall.fraction} />} />
          <p className="small muted">{PACE_TEXT[game.pace.label]}. Missões bônus (P3) não entram nesta conta.</p>
          <div className="grid-2 stats">
            <Stat icon="check" label="missões concluídas" value={overall.done} tone="ok" />
            <Stat icon="scroll" label="missões pendentes" value={overall.pending} />
            <Stat icon="hourglass" label="em andamento" value={overall.inProgress} />
            <Stat icon="flame" label={late.length ? 'atrasadas' : 'atrasadas: nenhuma'} value={late.length} tone={late.length ? 'warn' : undefined} />
          </div>
        </Panel>

        <Panel
          title={beforeStart && !showDated ? `Primeiro dia (${formatShort(range.start)})` : 'Hoje'}
          icon="sun"
          actions={
            <button className="btn sm" onClick={() => go('daily', beforeStart && !showDated ? { date: range.start } : {})}>
              Abrir Daily Quests
            </button>
          }
        >
          {showDated && (
            <div className="stack">
              {todayDated.map((v) => (
                <QuestCard key={v.quest.key} view={v} compact />
              ))}
            </div>
          )}
          {(!beforeStart || !showDated) && <TodaySummary game={game} date={beforeStart ? range.start : today} />}
        </Panel>
      </div>

      <div className="grid-2">
        <Panel
          title={week ? `${week.title} · ${formatShort(week.start)}–${formatShort(week.end)}` : 'Semana'}
          icon="flag"
          actions={
            weekNo !== undefined && (
              <button className="btn sm" onClick={() => go('map', { week: weekNo })}>
                Ver no mapa
              </button>
            )
          }
        >
          {weekViews.length ? (
            <div className="stack">
              <Bar value={weekSummary(game.views, weekNo!).fraction} size="sm" />
              {weekViews.map((v) => (
                <QuestCard key={v.quest.key} view={v} compact />
              ))}
            </div>
          ) : (
            <Empty>Nenhuma meta semanal planejada para este período.</Empty>
          )}
        </Panel>

        <div className="stack">
          <Panel title="Próximos eventos" icon="hourglass">
            <UpcomingEvents game={game} />
          </Panel>
          {late.length > 0 && (
            <Panel title="Pendências anteriores" icon="scroll">
              <p className="small muted">Sem pressa e sem perda de XP: retome quando fizer sentido.</p>
              <ul className="link-list">
                {late.map((v) => (
                  <li key={v.quest.key}>
                    <button className="linkish" onClick={() => go('quests', { questKey: v.quest.key })}>
                      {weekShort(plan, v.quest.week)} · {v.quest.trackLabel}: {v.quest.title}
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function TodaySummary({ game, date }: { game: Game; date: ISODate }) {
  const { state } = useApp();
  const quests = date === game.today ? game.todayQuests : dailyQuestsFor(date, state.plan!, state.settings);
  const day = date === game.today ? game.todayProgress : dayProgress(quests, state.progress);
  if (!quests.some((q) => q.slot.kind !== 'free')) return <Empty icon="moon">Nada planejado para este dia. Aproveite!</Empty>;
  return (
    <div className="stack">
      <Bar value={day.fraction} label={`${day.requiredDone}/${day.required}`} />
      <ul className="daily-list compact">
        {quests.map((q) => (
          <DailyRow key={q.key} quest={q} done={state.progress[q.key]?.status === 'done'} compact />
        ))}
      </ul>
    </div>
  );
}

function UpcomingEvents({ game }: { game: Game }) {
  const { state } = useApp();
  const plan = state.plan!;
  const { today, range } = game;
  const items: { date: ISODate; label: string }[] = [];
  if (range.start >= today) items.push({ date: range.start, label: 'Início das férias e da rotina diária' });
  for (const w of plan.weeks) {
    if (w.start >= today) items.push({ date: w.start, label: `Começa: ${w.title}${w.note ? ` (${w.note})` : ''}` });
    else if (w.end >= today) items.push({ date: w.end, label: `Prazo das metas: ${w.title}` });
  }
  for (const e of plan.events) {
    if (e.end < today) continue;
    const when = e.start === e.end ? '' : ` até ${formatShort(e.end)}`;
    items.push({ date: e.start, label: `${e.title}${e.approximate ? ' (aprox.)' : ''}${when}${e.kind === 'exam' ? ' · dia de descanso' : ''}` });
  }
  if (range.end >= today) items.push({ date: range.end, label: 'Fim do período planejado' });
  // Revisão semanal, se existir na grade (ex.: domingo 19:30).
  const review = plan.slots.find((s) => s.trackKey === 'revisao');
  if (review) {
    for (let d = today; d <= addDays(today, 6); d = addDays(d, 1)) {
      if (d >= range.start && d <= range.end && weekdayOf(d) === review.weekday) {
        items.push({ date: d, label: `${review.label}${review.start ? ` (${review.start})` : ''}` });
      }
    }
  }
  items.sort((a, b) => a.date.localeCompare(b.date));
  const list = items.slice(0, 6);
  if (!list.length) return <Empty>Nenhum evento à frente.</Empty>;
  return (
    <ul className="events">
      {list.map((e, i) => (
        <li key={i}>
          <span className="pixel event-date">{formatShort(e.date)}</span>
          <span>{e.label}</span>
          <span className="muted small">{e.date === today ? 'hoje' : `em ${daysBetween(today, e.date)}d`}</span>
        </li>
      ))}
    </ul>
  );
}
