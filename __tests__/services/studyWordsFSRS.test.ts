import { State } from 'ts-fsrs';
/**
 * Service Tests
 *
 * Modern Jest 29 Patterns:
 * - ✅ @jest/globals explicit imports
 * - ✅ jest.mocked() for type-safe mocking
 * - Note: test.concurrent() used where tests are independent
 */

import { studyWordsFSRSService } from '../../services/studyWordsFSRS';
import { rootId } from '@/__tests__/helpers/ids';
import { STARTER_ROOT_IDS, STARTER_WORD_COUNT } from '@/constants/starterWords';

jest.mock('../../services/supabase', () => ({
  supabase: {
    from: jest.fn(),
    rpc: jest.fn(),
  },
  checkAuthentication: jest.fn(),
}));

const { supabase, checkAuthentication } = require('../../services/supabase');

const createBuilder = (response: any = { data: [], error: null }) => {
  const builder: any = {
    select: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    not: jest.fn().mockReturnThis(),
    gt: jest.fn().mockReturnThis(),
    lte: jest.fn().mockReturnThis(),
    gte: jest.fn().mockReturnThis(),
    or: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    range: jest.fn().mockReturnThis(),
    abortSignal: jest.fn().mockReturnThis(),
  };
  builder.then = jest.fn((resolve, reject) => Promise.resolve(response).then(resolve, reject));
  return builder;
};

beforeEach(() => {
  jest.clearAllMocks();
  (checkAuthentication as jest.Mock).mockResolvedValue(undefined);
});

describe('setFSRSStudyRoot', () => {
  test('inserts a new entry when none exists', async () => {
    const selectObj = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn(async (..._args: unknown[]) => ({ data: null, error: null })),
    };
    const insertMock = jest.fn(async (..._args: unknown[]) => ({ error: null }));
    const insertObj = { insert: insertMock };

    (supabase.from as jest.Mock)
      .mockImplementationOnce(() => selectObj)
      .mockImplementationOnce(() => insertObj);

    const { inStudyList: result } = await studyWordsFSRSService.setFSRSStudyRoot('u1', rootId(1));

    expect(insertMock).toHaveBeenCalledWith(expect.objectContaining({ user_id: 'u1', root_id: 1 }));
    expect(result).toBeTruthy();
  });

  test('a competing explicit add preserves the first card and reports no new save', async () => {
    const read = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn(async () => ({ data: null, error: null })),
    };
    const insert = {
      upsert: jest.fn().mockReturnThis(),
      select: jest.fn(async () => ({ data: [], error: null })),
    };
    (supabase.from as jest.Mock)
      .mockImplementationOnce(() => read)
      .mockImplementationOnce(() => insert);
    expect(await studyWordsFSRSService.setFSRSStudyRoot('u1', rootId(4), 'add')).toEqual({
      inStudyList: true,
      changed: false,
    });
    expect(insert.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: 'u1', root_id: 4 }),
      { onConflict: 'user_id,root_id', ignoreDuplicates: true },
    );
  });

  test('deletes existing entry when found', async () => {
    const selectObj = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn(async (..._args: unknown[]) => ({ data: { root_id: 1 }, error: null })),
    };
    const deleteFinal = jest.fn(async (..._args: unknown[]) => ({ error: null }));
    const deleteObj = {
      delete: jest.fn((..._args: unknown[]) => ({
        eq: jest.fn().mockReturnValue({
          eq: deleteFinal,
        }),
      })),
    };

    (supabase.from as jest.Mock)
      .mockImplementationOnce(() => selectObj)
      .mockImplementationOnce(() => deleteObj);

    const { inStudyList: result } = await studyWordsFSRSService.setFSRSStudyRoot('u1', rootId(1));

    expect(deleteObj.delete).toHaveBeenCalled();
    expect(deleteFinal).toHaveBeenCalled();
    expect(result).toBeFalsy();
  });

  test("intent 'add' on an existing entry is a no-op — never a delete", async () => {
    const selectObj = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn(async (..._args: unknown[]) => ({ data: { root_id: 1 }, error: null })),
    };
    const deleteMock = jest.fn();
    const insertMock = jest.fn();

    (supabase.from as jest.Mock)
      .mockImplementationOnce(() => selectObj)
      .mockImplementation(() => ({ delete: deleteMock, insert: insertMock }));

    const { inStudyList: result } = await studyWordsFSRSService.setFSRSStudyRoot(
      'u1',
      rootId(1),
      'add',
    );

    expect(result).toBeTruthy();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
  });

  test("intent 'remove' on a missing entry is a no-op — never an insert", async () => {
    const selectObj = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn(async (..._args: unknown[]) => ({ data: null, error: null })),
    };
    const deleteMock = jest.fn();
    const insertMock = jest.fn();

    (supabase.from as jest.Mock)
      .mockImplementationOnce(() => selectObj)
      .mockImplementation(() => ({ delete: deleteMock, insert: insertMock }));

    const { inStudyList: result } = await studyWordsFSRSService.setFSRSStudyRoot(
      'u1',
      rootId(1),
      'remove',
    );

    expect(result).toBeFalsy();
    expect(deleteMock).not.toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
  });
});

describe('updateWordAndReview', () => {
  const update = {
    fsrs_due: '2024-01-01T00:00:00.000Z',
    fsrs_stability: 1,
    fsrs_stability_fast: 3,
    fsrs_fast_reviewed_at: '2024-01-01T00:00:00.000Z',
    fsrs_model: 'FSRS-7' as const,
    fsrs_difficulty: 2,
    fsrs_scheduled_days: 1,
    fsrs_learning_steps: 0,
    fsrs_reps: 0,
    fsrs_lapses: 0,
    fsrs_state: State.New,
    fsrs_last_review: '2024-01-01T00:00:00.000Z',
  };

  test('a retry requests the same grade receipt even after the initial revision changed', async () => {
    checkAuthentication.mockResolvedValue({ session: { access_token: 'test' } });
    const attempt = { id: 'attempt-id', grade: 'known' as const };
    const expected = {
      attempt,
      created: update.fsrs_last_review,
      revision: null,
      reps: 0,
      last: null,
    };
    const receipt = {
      status: 'confirmed',
      attempt: attempt.id,
      grade: attempt.grade,
      root: 5,
      revision: 'new',
    };
    const setHeader = jest.fn().mockResolvedValue({ data: receipt, error: null, status: 200 });
    supabase.rpc.mockReturnValue({ setHeader });
    const save = () =>
      studyWordsFSRSService.updateWordAndReview(
        'u1',
        rootId(5),
        { ...update, fsrs_reps: 1 },
        {},
        expected,
      );
    await save();
    await save();
    expect(supabase.rpc).toHaveBeenCalledTimes(2);
    expect(supabase.rpc.mock.calls[0]).toEqual(supabase.rpc.mock.calls[1]);
    expect(supabase.rpc).toHaveBeenCalledWith(
      'grade_first_review',
      expect.objectContaining({
        p_attempt: attempt.id,
        p_expected: { owner: 'u1', created: expected.created, revision: null },
      }),
    );
    expect(supabase.from).not.toHaveBeenCalled();
  });

  test('a competing revision rejects the ordinary grade without retrying an unconditional update', async () => {
    const query = {
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      filter: jest.fn().mockReturnThis(),
      select: jest.fn(async () => ({ data: [], error: null })),
    };
    supabase.from.mockReturnValue(query);
    const expected = {
      created: update.fsrs_last_review,
      revision: 'old-revision',
      reps: 0,
      last: null,
    };
    await expect(
      studyWordsFSRSService.updateWordAndReview('u1', rootId(5), update, {}, expected),
    ).rejects.toThrow('changed on another device');
    expect(query.eq).toHaveBeenCalledWith('created_at', expected.created);
    expect(query.filter).toHaveBeenCalledWith('review_revision', 'eq', expected.revision);
    expect(query.update).toHaveBeenCalledTimes(1);
  });

  test('calls direct UPDATE to update word FSRS parameters', async () => {
    const selectMock = jest.fn();
    const updateObj: any = {
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      select: selectMock,
      then: jest.fn((resolve: any) => resolve({ data: null, error: null, status: 204 })),
    };

    (supabase.from as jest.Mock).mockReturnValue(updateObj);

    await studyWordsFSRSService.updateWordAndReview('u1', rootId(5), update);

    expect(supabase.from).toHaveBeenCalledWith('study_words');
    expect(updateObj.update).toHaveBeenCalledWith(
      expect.objectContaining({
        fsrs_due: update.fsrs_due,
        fsrs_stability: update.fsrs_stability,
        // The model and its fast trace are written with the state, or a grade loses them.
        fsrs_stability_fast: update.fsrs_stability_fast,
        fsrs_fast_reviewed_at: update.fsrs_fast_reviewed_at,
        fsrs_model: update.fsrs_model,
        fsrs_last_review: update.fsrs_last_review,
      }),
    );
    expect(updateObj.eq).toHaveBeenCalledWith('user_id', 'u1');
    expect(updateObj.eq).toHaveBeenCalledWith('root_id', 5);
    // The updated row was only ever read for a boolean no caller used.
    expect(selectMock).not.toHaveBeenCalled();
  });
});

describe('getFSRSWords', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2024-01-01T00:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('the single-word receipt loads the exact saved dictionary row for this owner', async () => {
    const builder = createBuilder();
    (supabase.from as jest.Mock).mockReturnValue(builder);
    await studyWordsFSRSService.getFSRSWords('owner', { rootId: rootId(37), limit: 1 });
    expect(builder.eq).toHaveBeenCalledWith('user_id', 'owner');
    expect(builder.eq).toHaveBeenCalledWith('root_id', 37);
    expect(builder.limit).toHaveBeenCalledWith(1);
    expect(builder.or).not.toHaveBeenCalled();
  });

  test('adds due filter when onlyDue is true', async () => {
    const builder = createBuilder();
    (supabase.from as jest.Mock).mockReturnValue(builder);

    await studyWordsFSRSService.getFSRSWords('u1', { onlyDue: true });

    expect(supabase.from).toHaveBeenCalledWith('study_words');
    // Now uses .or() to include both due words and new words (state 0)
    expect(builder.or).toHaveBeenCalledWith(
      `fsrs_due.lte.${new Date('2024-01-01T00:00:00.000Z').toISOString()},fsrs_state.eq.0`,
    );
  });

  test('selects reduced columns when forStats is true', async () => {
    const builder = createBuilder();
    (supabase.from as jest.Mock).mockReturnValue(builder);

    await studyWordsFSRSService.getFSRSWords('u1', { forStats: true });

    const called = builder.select.mock.calls[0][0].replace(/\s/g, '');
    const expected = `
        fsrs_due,
        fsrs_stability,
        fsrs_stability_fast,
        fsrs_fast_reviewed_at,
        fsrs_model,
        fsrs_difficulty,
        fsrs_scheduled_days,
        fsrs_reps,
        fsrs_learning_steps,
        fsrs_lapses,
        fsrs_state,
        fsrs_last_review,
        root_id,
        created_at`.replace(/\s/g, '');

    expect(called).toBe(expected);
  });

  test('orders by due date, then root_id, so tied due dates page stably', async () => {
    const builder = createBuilder();
    (supabase.from as jest.Mock).mockReturnValue(builder);

    await studyWordsFSRSService.getFSRSWords('u1');

    expect(builder.order.mock.calls).toEqual([['fsrs_due', { ascending: true }], ['root_id']]);
    expect(builder.range).toHaveBeenCalledWith(0, 999);
  });

  test('pages the full list past the 1000-row cap', async () => {
    const page = (count: number, offset: number) =>
      Array.from({ length: count }, (_, index) => ({ root_id: offset + index + 1 }));
    const builder = createBuilder();
    const responses = [
      { data: page(1000, 0), error: null },
      { data: page(3, 1000), error: null },
    ];
    builder.then = jest.fn((resolve: any, reject: any) =>
      Promise.resolve(responses.shift()).then(resolve, reject),
    );
    (supabase.from as jest.Mock).mockReturnValue(builder);

    const words = await studyWordsFSRSService.getFSRSWords('u1');

    expect(words).toHaveLength(1003);
    expect(new Set(words.map(word => word.root_id)).size).toBe(1003);
    expect(builder.range.mock.calls).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  test('throws when supabase returns an error', async () => {
    const err = new Error('bad');
    const builder = createBuilder({ data: null, error: err });
    (supabase.from as jest.Mock).mockReturnValue(builder);

    await expect(studyWordsFSRSService.getFSRSWords('u1')).rejects.toThrow(err);
  });

  describe('getFSRSWords - Session Cooldown', () => {
    test('should exclude words reviewed within cooldown period', async () => {
      const userId = 'test-user-cooldown';

      const olderWord = {
        root_id: 2,
        user_id: userId,
        fsrs_last_review: '2023-12-31T22:00:00.000Z',
      };
      const neverReviewedWord = { root_id: 3, user_id: userId, fsrs_last_review: null };

      const builder = createBuilder({
        data: [olderWord, neverReviewedWord],
        error: null,
      });
      (supabase.from as jest.Mock).mockReturnValue(builder);

      const result = await studyWordsFSRSService.getFSRSWords(userId, {
        onlyDue: true,
        sessionCooldownHours: 1.5, // 1.5 hour cooldown
      });

      expect(result).toHaveLength(2);
      expect(result).toEqual([olderWord, neverReviewedWord]);

      // Verify that the cooldown filter was applied correctly
      expect(builder.or).toHaveBeenCalledWith(
        expect.stringContaining('fsrs_last_review.is.null,fsrs_last_review.lt.'),
      );
    });

    test('exempts unlearned words from the cooldown, so a miss stays practiceable', async () => {
      // Regression: the cooldown filtered purely on fsrs_last_review, so words
      // the learner had just FAILED — which FSRS schedules minutes out via
      // learning_steps 1m/10m and relearning_steps 5m/10m — were hidden for the
      // whole cooldown window. Measured on a real account: 5 words due 21
      // seconds after the session ended, all 5 suppressed, learner told there
      // was nothing to practice. Only Review-state (2) words may be cooled.
      const builder = createBuilder({ data: [], error: null });
      (supabase.from as jest.Mock).mockReturnValue(builder);

      await studyWordsFSRSService.getFSRSWords('test-user-unlearned', {
        onlyDue: true,
        sessionCooldownHours: 2,
      });

      const cooldownFilter = (builder.or as jest.Mock).mock.calls
        .map(([filter]: [string]) => filter)
        .find((filter: string) => filter.includes('fsrs_last_review.lt.'));

      expect(cooldownFilter).toContain('fsrs_state.in.(0,1,3)');
    });

    test('should not apply cooldown when sessionCooldownHours is 0', async () => {
      const userId = 'test-user-no-cooldown';

      const recentWord = {
        root_id: 1,
        user_id: userId,
        fsrs_last_review: '2023-12-31T23:30:00.000Z',
      };

      const builder = createBuilder({ data: [recentWord], error: null });
      (supabase.from as jest.Mock).mockReturnValue(builder);

      const result = await studyWordsFSRSService.getFSRSWords(userId, {
        onlyDue: true,
        sessionCooldownHours: 0, // No cooldown
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(recentWord);

      // Verify that or() was called once for the due filter (includes new words)
      expect(builder.or).toHaveBeenCalledTimes(1);
      expect(builder.or).toHaveBeenCalledWith(expect.stringContaining('fsrs_due.lte.'));
    });

    test('should apply both due date and cooldown filters together', async () => {
      const userId = 'test-user-combined-filters';

      const dueAndCoolWord = {
        root_id: 1,
        user_id: userId,
        fsrs_last_review: '2023-12-31T21:00:00.000Z',
      };

      const builder = createBuilder({ data: [dueAndCoolWord], error: null });
      (supabase.from as jest.Mock).mockReturnValue(builder);

      const result = await studyWordsFSRSService.getFSRSWords(userId, {
        onlyDue: true,
        sessionCooldownHours: 2, // 2 hour cooldown
      });

      expect(result).toHaveLength(1);
      expect(result[0]).toEqual(dueAndCoolWord);

      // Verify both filters were applied
      expect(builder.or).toHaveBeenCalledTimes(2); // Once for due filter, once for cooldown
      expect(builder.or).toHaveBeenCalledWith(
        expect.stringContaining('fsrs_due.lte.'), // Due filter includes new words
      );
      expect(builder.or).toHaveBeenCalledWith(
        expect.stringContaining('fsrs_last_review.is.null,fsrs_last_review.lt.'), // Cooldown filter
      );
    });
  });
});

describe('getCommonRoots', () => {
  /** `.in()` builder — the starter deck is fetched by id set, not by ordering. */
  const createInBuilder = (rows: unknown[] | null) => {
    const builder: any = {
      select: jest.fn().mockReturnThis(),
      in: jest.fn().mockReturnThis(),
      // Present so "did not rank by id" is an assertion about the code rather
      // than about an absent mock method.
      order: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
    };
    builder.then = jest.fn((resolve: any, reject: any) =>
      Promise.resolve({ data: rows, error: null }).then(resolve, reject),
    );
    return builder;
  };

  const rootRow = (id: number) => ({
    id,
    letters: `letters-${id}`,
    meaning: `meaning-${id}`,
    audio_url: 'a.mp3',
    audio_url_en: 'e.mp3',
  });

  test('queries the curated starter ids rather than ordering the whole table', async () => {
    const builder = createInBuilder([]);
    (supabase.from as jest.Mock).mockImplementation(() => builder);

    await studyWordsFSRSService.getCommonRoots();

    expect(supabase.from).toHaveBeenCalledWith('roots');
    expect(builder.in).toHaveBeenCalledWith('id', [...STARTER_ROOT_IDS]);
    // The old implementation ranked by id; nothing may reintroduce that.
    expect(builder.order).not.toHaveBeenCalled();
    expect(builder.limit).not.toHaveBeenCalled();
  });

  test('restores the curated order when the database returns rows shuffled', async () => {
    // PostgREST gives no ordering guarantee for `.in()`; hand back the exact
    // reverse to prove the curated sequence is re-imposed and not just inherited.
    const shuffled = [...STARTER_ROOT_IDS].reverse().map(id => rootRow(id as number));
    (supabase.from as jest.Mock).mockImplementation(() => createInBuilder(shuffled));

    const result = await studyWordsFSRSService.getCommonRoots(STARTER_WORD_COUNT);

    expect(result.map(r => r.id)).toEqual(
      STARTER_ROOT_IDS.slice(0, STARTER_WORD_COUNT).map(id => id as number),
    );
    // The first card a new learner ever sees is the curated first card.
    expect(result[0].id).toBe(STARTER_ROOT_IDS[0] as number);
  });

  test('falls through to the spares so a missing row shortens the tail, not the deck', async () => {
    // Drop the first curated word entirely, as a dictionary change would, and
    // return the rest shuffled so passing requires re-imposing the order, not
    // inheriting it from the input.
    const withoutFirst = STARTER_ROOT_IDS.slice(1)
      .map(id => rootRow(id as number))
      .reverse();
    (supabase.from as jest.Mock).mockImplementation(() => createInBuilder(withoutFirst));

    const result = await studyWordsFSRSService.getCommonRoots(STARTER_WORD_COUNT);

    // Exactly the curated sequence with the gap closed up: still a full deck,
    // still in curated order, and the first spare has been pulled in to fill it.
    expect(result.map(r => r.id)).toEqual(
      STARTER_ROOT_IDS.slice(1, STARTER_WORD_COUNT + 1).map(id => id as number),
    );
  });

  test('returns an empty deck rather than throwing when the query yields nothing', async () => {
    (supabase.from as jest.Mock).mockImplementation(() => createInBuilder(null));

    await expect(studyWordsFSRSService.getCommonRoots()).resolves.toEqual([]);
  });
});

describe('STARTER_ROOT_IDS', () => {
  test('holds enough entries to fill a deck, with spares', () => {
    expect(STARTER_ROOT_IDS.length).toBeGreaterThan(STARTER_WORD_COUNT);
  });

  test('contains no duplicate root — a repeated id would show one word twice', () => {
    expect(new Set(STARTER_ROOT_IDS).size).toBe(STARTER_ROOT_IDS.length);
  });
});

describe('addMultipleRoots', () => {
  test('inserts only the roots not already saved, in the order given, each once', async () => {
    const existing: any = {
      select: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      in: jest.fn().mockReturnThis(),
      then: jest.fn((resolve: any) => resolve({ data: [{ root_id: 2 }], error: null })),
    };
    const insert = jest.fn(async (..._args: unknown[]) => ({ data: null, error: null }));
    (supabase.from as jest.Mock)
      .mockImplementationOnce(() => existing)
      .mockImplementationOnce(() => ({ insert }));

    const added = await studyWordsFSRSService.addMultipleRoots('u1', [
      rootId(3),
      rootId(2),
      rootId(1),
      rootId(3),
    ]);

    expect(added).toBe(2);
    const entries = insert.mock.calls[0]![0] as { root_id: number }[];
    expect(entries.map(entry => entry.root_id)).toEqual([3, 1]);
  });
});
