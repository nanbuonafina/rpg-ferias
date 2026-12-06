// Dados derivados do jogo (progresso, XP, nível…), recalculados só quando o estado muda.
import { useMemo } from 'react';
import { today as todayISO } from '../domain/calendar';
import { dailyQuestsFor, datedQuestsFor, planRange, regions, vacationRange } from '../domain/daily';
import { allQuestViews, dayProgress, pace, summarize, type Ctx, type QuestView } from '../domain/progress';
import { achievements, activeDays, attributes, computeXp, levelFor, streaks } from '../domain/xp';
import { useApp } from './AppState';

export function useGame() {
  const { state } = useApp();
  const today = todayISO();
  const { plan, progress, settings } = state;

  return useMemo(() => {
    if (!plan) return undefined;
    const ctx: Ctx = { plan, progress, settings, today };
    const views = allQuestViews(ctx);
    const byKey = new Map<string, QuestView>(views.map((v) => [v.quest.key, v]));
    const xp = computeXp(ctx, views);
    const level = levelFor(xp.total, settings.xp.levelBase);
    const overall = summarize(views);
    const range = vacationRange(plan, settings);
    const todayQuests = dailyQuestsFor(today, plan, settings);
    return {
      ctx,
      today,
      /** Férias: onde vale a grade diária. */
      range,
      /** Plano inteiro: inclui roteiros antes das férias (ex.: preparação para a prova). */
      planRange: planRange(plan, settings),
      /** Missões datadas de hoje (roteiro por dia). */
      todayDated: datedQuestsFor(plan, today).map((q) => byKey.get(q.key)!).filter(Boolean),
      views,
      byKey,
      xp,
      level,
      overall,
      pace: pace(ctx, overall.fraction),
      regions: regions(plan, settings),
      todayQuests,
      todayProgress: dayProgress(todayQuests, progress),
      attributes: attributes(xp),
      achievements: achievements(ctx, views, xp),
      streak: streaks(activeDays(ctx), today),
    };
  }, [plan, progress, settings, today]);
}

export type Game = NonNullable<ReturnType<typeof useGame>>;
