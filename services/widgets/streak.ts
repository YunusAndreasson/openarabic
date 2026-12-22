import { buildStudyHistory } from '@/services/studyStreak';
import type { StudyStreakFace } from '@/widgets/streak';
import { streakSeed } from '@/widgets/streak';

/** Sunday first, as `Date.getDay()` counts. */
export const WEEKDAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function streakFace(keys: Set<string>, generation: string, now: Date): StudyStreakFace {
  const { dailyActivity, metrics } = buildStudyHistory(keys, 7, now);
  const today = dailyActivity.at(-1);
  if (!today) return streakSeed;
  const count = metrics.currentStreak;
  const longest = metrics.longestStreak;
  const best = longest ? 'Best ' + longest + (longest === 1 ? ' day' : ' days') : '';
  const done = today.hasActivity;
  const restart = !count && metrics.totalReadingDays > 0;
  const studied = dailyActivity.filter(day => day.hasActivity).length;
  return {
    summary: [
      count + '-day streak',
      done ? 'Studied today' : 'Not yet studied today',
      studied + ' of the last seven days',
      best,
    ]
      .filter(Boolean)
      .join('. '),
    best,
    generation,
    date: today.date,
    count,
    done,
    unit: count === 1 ? 'day' : 'days',
    status: done
      ? 'Done today'
      : count
        ? 'Practise today'
        : restart
          ? 'Start again today'
          : 'Start your streak',
    shortStatus: done ? 'Done' : count ? 'Practise' : restart ? 'Start again' : 'Start today',
    week: dailyActivity.map(({ date, hasActivity }, i) => ({
      date,
      label: WEEKDAY_LETTERS[(now.getDay() + i + 1) % 7] ?? '',
      active: hasActivity,
    })),
  };
}

// After a week the chart is empty. Keep a Monday–Sunday chart without
// implying the final scheduled weekday is still today.
export function streakTimeline(keys: Set<string>, generation: string, now: Date) {
  return Array.from({ length: 8 }, (_, offset) => {
    const date = new Date(now);
    if (offset) {
      date.setDate(date.getDate() + offset);
      date.setHours(0, 0, 0, 0);
    }
    const props = streakFace(keys, generation, date);
    if (offset === 7) {
      props.timeless = true;
      const monday = (7 - date.getDay()) % 7;
      props.week = [...props.week.slice(monday), ...props.week.slice(0, monday)];
    }
    return { date, props };
  });
}
