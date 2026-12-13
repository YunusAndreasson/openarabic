import { Platform } from 'react-native';
import type { QueryClient } from '@tanstack/react-query';
import { studyStreakQueries } from '@/constants/queries';
import { readStudyDays, observeStudyDay } from '@/utils/studyDayLedger';
import { fsrsGradeMutation, type FSRSGradeVariables } from '@/utils/mutationDefaults';
import { parseSupabaseTimestamp, toLocalDateString } from '@/utils/dateTimeUtils';
import type * as Android from '@/widgets/StudyStreak.android';
import type * as IOS from '@/widgets/StudyStreak.ios';
import { widgetBridge } from './native';
import { streakTimeline } from './streak';

export function observeStreak(cache: QueryClient, owner: string, generation: string) {
  const options = studyStreakQueries.studyDays(owner);
  let signature = '';
  let live = true;
  let revision = 0;

  async function publish() {
    const version = ++revision;
    const local = await readStudyDays();
    const cached = cache.getQueryData(options.queryKey);
    if (!live || revision !== version || (!local.size && !cached)) return;
    if (!widgetBridge?.matchesOwner(owner, generation)) return;
    const days = new Set([...(cached ?? []), ...local]);
    const now = new Date();
    const next = JSON.stringify([
      toLocalDateString(now),
      now.getTimezoneOffset(),
      Array.from(days).sort(),
    ]);
    if (signature === next || !widgetBridge.beginPublication(owner)) return;
    try {
      if (!widgetBridge.matchesOwner(owner, generation)) return;
      const entries = streakTimeline(days, generation, now);
      if (Platform.OS === 'ios') {
        const { streakWidget } = require('@/widgets/StudyStreak.ios') as typeof IOS;
        streakWidget.updateTimeline(entries);
      } else if (Platform.OS === 'android' && entries[0]) {
        const { streakWidget } = require('@/widgets/StudyStreak.android') as typeof Android;
        streakWidget.updateSnapshot({
          ...entries[0].props,
          days: Object.fromEntries(
            entries.filter(e => e.props.date).map(e => [e.props.date, e.props]),
          ),
        });
      }
      signature = next;
    } finally {
      widgetBridge.endPublication();
    }
  }

  const update = () => {
    void publish().catch(() => undefined);
  };
  const refresh = () => {
    update();
    void cache.query(options).catch(() => undefined);
  };
  const stop = cache.getQueryCache().subscribe(event => {
    if (event.type !== 'updated') return;
    const key = event.query.queryKey as readonly unknown[];
    if (key[0] !== options.queryKey[0] || key[1] !== owner) return;
    if (event.action.type === 'success') update();
    if (event.action.type === 'invalidate' && !event.query.isActive()) refresh();
  });
  // The learner can leave for the launcher before reaching session completion.
  // Project only acknowledged grades, once per local day, without a network read.
  const grades = cache.getMutationCache().subscribe(event => {
    if (event.type !== 'updated' || event.action.type !== 'success') return;
    const key = event.mutation.options.mutationKey;
    const gradeKey = fsrsGradeMutation.mutationKey;
    if (!key || key[0] !== gradeKey[0] || key[1] !== gradeKey[1]) return;
    const grade = event.mutation.state.variables as FSRSGradeVariables | undefined;
    if (grade?.userId !== owner || !widgetBridge?.matchesOwner(owner, generation)) return;
    const at = parseSupabaseTimestamp(grade.update.fsrs_last_review);
    if (!at) return;
    const day = toLocalDateString(at);
    const previous = cache.getQueryData(options.queryKey);
    if (previous && !previous.has(day))
      cache.setQueryData(options.queryKey, new Set(previous).add(day));
  });
  const detach = observeStudyDay(update);
  refresh();
  return {
    refresh,
    stop: () => {
      live = false;
      stop();
      grades();
      detach();
    },
  };
}
