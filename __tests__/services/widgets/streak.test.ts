import { describe, expect, jest, test } from '@jest/globals';
import { streakFace, streakTimeline } from '@/services/widgets/streak';
import { toLocalDateString } from '@/utils/dateTimeUtils';

jest.mock('@/services/supabase', () => ({ supabase: {} }));

describe('Study streak Home Screen widget', () => {
  const now = new Date(2026, 11, 13, 16);
  test('distinguishes a first day from restarting after a gap', () => {
    expect(streakFace(new Set(), 'g', now)).toMatchObject({
      count: 0,
      done: false,
      status: 'Start your streak',
    });
    const previous = streakFace(new Set(['2026-12-11']), 'g', now);
    expect(previous.best).toBe('Best 1 day');
    expect(previous.status).toBe('Start again today');
    expect(previous.week.map(day => day.active)).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
  });
  test('keeps yesterday alive and marks the first review today', () => {
    const days = new Set(['2026-12-12']);
    expect(streakFace(days, 'g', now)).toMatchObject({ count: 1, unit: 'day', done: false });
    days.add('2026-12-13');
    const face = streakFace(days, 'g', now);
    expect(face).toMatchObject({ count: 2, unit: 'days', done: true, generation: 'g' });
    expect(face.week.at(-1)).toEqual({ date: '2026-12-13', label: 'S', active: true });
  });
  test('keeps a personal best outside the visible week when restarting', () => {
    const days = new Set(['2026-11-01', '2026-11-02', '2026-12-13']);
    const face = streakFace(days, 'g', now);
    expect(face).toMatchObject({ count: 1, best: 'Best 2 days', status: 'Done today' });
    expect(face.summary).toContain('Best 2 days');
    expect(streakFace(new Set(), 'g', now).best).toBe('');
  });
  test('the seven marks never cap a longer streak', () => {
    const days = new Set(
      Array.from({ length: 365 }, (_, i) => toLocalDateString(new Date(2026, 11, 13 - i))),
    );
    const face = streakFace(days, 'g', now);
    expect(face.count).toBe(365);
    expect(face.best).toBe('Best 365 days');
    expect(face.week).toHaveLength(7);
    expect(face.week.every(day => day.active)).toBe(true);
  });
  test.each([new Date(2026, 2, 28, 21), new Date(2026, 9, 24, 21), new Date(2026, 11, 31, 21)])(
    'rolls at local midnight and keeps a zero-day streak after a week (%s)',
    start => {
      const entries = streakTimeline(new Set([toLocalDateString(start)]), 'g', start);
      expect(entries[0]?.props.done).toBe(true);
      expect(entries[1]?.props).toMatchObject({ count: 1, done: false });
      expect(entries[2]?.props.count).toBe(0);
      entries.slice(1).forEach(({ date }, i) => {
        expect(date).toEqual(
          new Date(start.getFullYear(), start.getMonth(), start.getDate() + i + 1),
        );
      });
      const last = entries.at(-1)?.props;
      expect(last).toMatchObject({ generation: 'g', count: 0, best: 'Best 1 day' });
      expect(last?.week.map(day => day.label)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
      expect(last?.week.every(day => !day.active)).toBe(true);
    },
  );
});
