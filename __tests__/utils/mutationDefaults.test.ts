/**
 * Offline writes must land in the order they were made.
 *
 * A grade writes a card's whole FSRS state, so whichever write lands last wins.
 * `resumePausedMutations` — on reconnect, or on restart through the persisted
 * cache — continues every paused mutation at once, so without a shared scope a
 * slow first write lands after the later ones and its older state wins.
 */

import { describe, expect, jest, test, afterEach } from '@jest/globals';
import {
  MutationObserver,
  QueryClient,
  QueryObserver,
  dehydrate,
  hydrate,
  onlineManager,
} from '@tanstack/react-query';
import { State } from 'ts-fsrs';

jest.mock('@/services/studyWordsFSRS', () => ({
  studyWordsFSRSService: {
    updateWordAndReview: jest.fn(),
    setFSRSStudyRoot: jest.fn(),
  },
}));

jest.mock('@/services/bookmark', () => ({
  bookmarkService: {
    addToReadingList: jest.fn(),
    removeFromReadingList: jest.fn(),
  },
}));

import { bookmarkService } from '@/services/bookmark';
import { studyWordsFSRSService } from '@/services/studyWordsFSRS';
import type { FSRSWordUpdate } from '@/types/fsrs.types';
import type { ArticleId, RootId } from '@/types/branded.types';
import {
  fsrsGradeMutation,
  readingListAddMutation,
  readingListRemoveMutation,
  registerMutationDefaults,
  studyWordToggleMutation,
  type FSRSGradeVariables,
  type ReadingListVariables,
} from '@/utils/mutationDefaults';
import { PERSISTENCE_OPTIONS } from '@/utils/queryPersistence';

const gradeWithReps = (reps: number): FSRSWordUpdate => ({
  fsrs_difficulty: 5,
  fsrs_due: '2026-10-02T00:00:00.000Z',
  fsrs_lapses: 0,
  fsrs_last_review: '2026-10-01T00:00:00.000Z',
  fsrs_learning_steps: 0,
  fsrs_model: 'FSRS-6',
  fsrs_stability_fast: null,
  fsrs_fast_reviewed_at: null,
  fsrs_reps: reps,
  fsrs_scheduled_days: 1,
  fsrs_stability: 1,
  fsrs_state: State.Review,
});

function createClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: { mutations: { networkMode: 'online', retry: false } },
  });
  registerMutationDefaults(client);
  return client;
}

/** Queue a grade the way a restored mutation runs: key only, mutationFn from the defaults. */
function queueGrade(client: QueryClient, reps: number): void {
  const observer = new MutationObserver<unknown, Error, FSRSGradeVariables>(client, {
    mutationKey: fsrsGradeMutation.mutationKey,
  });
  observer.mutate({ userId: 'user-1', rootId: 7 as RootId, update: gradeWithReps(reps) });
}

/** Kill and relaunch: whatever was paused goes through the persisted cache. */
function restart(client: QueryClient): QueryClient {
  const persisted = JSON.parse(JSON.stringify(dehydrate(client))) as ReturnType<typeof dehydrate>;
  client.clear(); // the killed process takes its in-memory writes with it
  const restartedClient = createClient();
  hydrate(restartedClient, persisted);
  return restartedClient;
}

describe('registerMutationDefaults', () => {
  afterEach(() => {
    onlineManager.setOnline(true);
  });

  test('paused grades resume one at a time, so the newest grade is the one stored', async () => {
    // The "row" the writes land on. The first write is the slowest, which is
    // exactly the case where parallel resumption stores the oldest state.
    let storedReps: number | null = null;
    const inFlight: number[] = [];
    let maxConcurrent = 0;
    jest
      .mocked(studyWordsFSRSService.updateWordAndReview)
      .mockImplementation(async (_userId, _rootId, update) => {
        inFlight.push(update.fsrs_reps);
        maxConcurrent = Math.max(maxConcurrent, inFlight.length);
        const delayMs = update.fsrs_reps === 1 ? 30 : 0;
        await new Promise(resolve => setTimeout(resolve, delayMs));
        storedReps = update.fsrs_reps;
        inFlight.splice(inFlight.indexOf(update.fsrs_reps), 1);
      });

    onlineManager.setOnline(false);
    const offlineClient = createClient();
    queueGrade(offlineClient, 1); // Forgot
    queueGrade(offlineClient, 2); // Knew it (drill)
    queueGrade(offlineClient, 3); // Knew it (drill)

    // Let them reach the paused state (execute() awaits onMutate before it
    // can pause) — the state the app is in when it is killed while offline.
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(
      offlineClient
        .getMutationCache()
        .getAll()
        .map(m => m.state.isPaused),
    ).toEqual([true, true, true]);

    const restartedClient = restart(offlineClient);

    onlineManager.setOnline(true);
    await restartedClient.resumePausedMutations();

    expect(studyWordsFSRSService.updateWordAndReview).toHaveBeenCalledTimes(3);
    expect(maxConcurrent).toBe(1);
    expect(storedReps).toBe(3);
  });

  // The playlist's delete and the reader's bookmark now go through these
  // mutations, so a paused one has to survive a restart like a grade does.
  test('a playlist change made offline still runs after a restart', async () => {
    jest.mocked(bookmarkService.removeFromReadingList).mockResolvedValue(undefined);

    onlineManager.setOnline(false);
    const offlineClient = createClient();
    new MutationObserver<unknown, Error, ReadingListVariables>(offlineClient, {
      mutationKey: readingListRemoveMutation.mutationKey,
    }).mutate({ userId: 'user-1', articleId: 3 as ArticleId });
    await new Promise(resolve => setTimeout(resolve, 0));

    const restartedClient = restart(offlineClient);
    onlineManager.setOnline(true);
    await restartedClient.resumePausedMutations();

    expect(bookmarkService.removeFromReadingList).toHaveBeenCalledWith(
      'user-1',
      3 as ArticleId,
      expect.objectContaining({ managed: true }),
    );
  });

  // The guarantee that replaced a "keep the two in sync" comment: the hooks
  // spread these very objects, so the registered default IS the hook's options.
  test.each([
    ['grade', fsrsGradeMutation],
    ['study-word toggle', studyWordToggleMutation],
    ['reading-list add', readingListAddMutation],
    ['reading-list remove', readingListRemoveMutation],
  ] as const)('registers the %s mutation under its own key', (_name, mutation) => {
    const client = createClient();

    expect(client.getMutationDefaults(mutation.mutationKey)).toMatchObject({
      mutationFn: mutation.mutationFn,
      scope: mutation.scope,
    });
  });
});

test('confirmed grades refresh the dashboard cache without overwriting a re-added word', async () => {
  const client = createClient();
  const observer = new MutationObserver(client, fsrsGradeMutation);
  const key = ['fsrs-words', 'user-1'];
  const original = { root_id: 7, created_at: 'first', fsrs_reps: 4, review_revision: 'old' };
  const grade = {
    userId: 'user-1',
    rootId: 7 as RootId,
    expected: { created: 'first', reps: 4, last: null, revision: 'old' },
    update: gradeWithReps(5),
  };
  client.setQueryData(key, [original]);
  await observer.mutate(grade);
  expect(client.getQueryData(key)).toEqual([
    { ...original, ...grade.update, review_revision: undefined },
  ]);

  const replacement = { ...original, created_at: 'second' };
  client.setQueryData(key, [replacement]);
  await observer.mutate(grade);
  expect(client.getQueryData(key)).toEqual([replacement]);
  client.clear();
});

test.each(['PT409', '40001'])(
  'a restored ordinary grade receiving SQLSTATE %s refetches the account once without replaying the grade',
  async code => {
    const client = createClient();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const key = ['fsrs-words', 'user-1'];
    client.setQueryData(key, []);
    const fetchCurrent = jest.fn(async () => []);
    const queue = new QueryObserver(client, {
      queryKey: key,
      queryFn: fetchCurrent,
      staleTime: Infinity,
    });
    const stop = queue.subscribe(() => undefined);
    const write = jest.mocked(studyWordsFSRSService.updateWordAndReview);
    write.mockRejectedValueOnce(
      Object.assign(new Error('Study word changed before this grade'), { code }),
    );
    const observer = new MutationObserver(client, fsrsGradeMutation);
    await expect(
      observer.mutate({ userId: 'user-1', rootId: 7 as RootId, update: gradeWithReps(1) }),
    ).rejects.toThrow('changed on another device');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['fsrs-words', 'user-1'] });
    expect(write).toHaveBeenCalledTimes(1);
    expect(fetchCurrent).toHaveBeenCalledTimes(1);
    stop();
    client.clear();
  },
);

test('grades update both cached lists while offline and serialize before confirmation', async () => {
  const client = createClient();
  const key = ['fsrs-words', 'user-1'];
  const due = [...key, 'due', 2, null];
  const word = { root_id: 7, created_at: 'first', fsrs_reps: 4, review_revision: 'old' };
  client.setQueryData(key, [word]);
  client.setQueryData(due, [word]);
  onlineManager.setOnline(false);
  const observer = new MutationObserver(client, fsrsGradeMutation);
  const grade = {
    userId: 'user-1',
    rootId: 7 as RootId,
    expected: {
      created: 'first',
      reps: 4,
      last: null,
      revision: 'old',
      attempt: { id: 'unique', grade: 'known' as const },
    },
    update: { ...gradeWithReps(5), fsrs_due: '2099-01-01T00:00:00Z' },
  };
  const write = observer.mutate(grade);
  try {
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(client.getQueryData(due)).toEqual([]);
    expect(client.getQueryData(key)).toMatchObject([{ fsrs_reps: 5, pendingAttempt: 'unique' }]);
    expect(dehydrate(client).mutations[0]).toMatchObject({
      meta: { persistPending: true },
      state: { variables: grade },
    });
  } finally {
    onlineManager.setOnline(true);
    await client.resumePausedMutations();
    await write;
    client.clear();
  }
});

describe('a word or bookmark write restored after a restart', () => {
  const word = { userId: 'user-1', rootId: 7 as RootId, intent: 'add' as const };
  const bookmark = { userId: 'user-1', articleId: 3 as ArticleId };

  test.each([
    [
      'word',
      studyWordToggleMutation,
      word,
      () => jest.mocked(studyWordsFSRSService.setFSRSStudyRoot),
      ['fsrs-words', 'user-1'],
    ],
    [
      'bookmark',
      readingListAddMutation,
      bookmark,
      () => jest.mocked(bookmarkService.addToReadingList),
      ['readingList', 'user-1'],
    ],
    [
      'bookmark removal',
      readingListRemoveMutation,
      bookmark,
      () => jest.mocked(bookmarkService.removeFromReadingList),
      ['readingList', 'user-1'],
    ],
  ] as const)(
    '%s: outlives a kill in flight and a bad network, then refreshes its list',
    async (_name, mutation, variables, service, queryKey) => {
      const write = service() as unknown as jest.Mock<() => Promise<unknown>>;
      write.mockReset().mockReturnValue(Promise.withResolvers<void>().promise);
      const killed = createClient();
      void new MutationObserver<unknown, Error, unknown>(killed, {
        mutationKey: mutation.mutationKey,
      }).mutate(variables);
      await new Promise(resolve => setTimeout(resolve, 0));
      expect(write).toHaveBeenCalledTimes(1);

      const saved = dehydrate(killed, PERSISTENCE_OPTIONS.dehydrateOptions);
      expect(saved.mutations).toHaveLength(1);
      killed.clear();

      // One more failure than the two retries that used to end in silence.
      write.mockReset();
      for (let i = 0; i < 3; i++) write.mockRejectedValueOnce(new Error('Network request failed'));
      write.mockResolvedValue(undefined);
      const client = new QueryClient({ defaultOptions: { mutations: { retryDelay: 0 } } });
      registerMutationDefaults(client);
      hydrate(client, JSON.parse(JSON.stringify(saved)));
      client.setQueryData(queryKey, []);
      await client.getMutationCache().getAll()[0]?.continue();

      expect(write).toHaveBeenCalledTimes(4);
      expect(client.getQueryState(queryKey)?.isInvalidated).toBe(true);
      client.clear();
    },
  );
});
