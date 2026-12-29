import { State } from 'ts-fsrs';
import * as fc from 'fast-check';
import type { RootId, UserId } from '../../types/branded.types';
import type { StudyWord } from '../../types/vocabulary.types';

/**
 * Test helpers for FSRS testing
 * Provides utilities for creating test data and common test patterns
 */

// Base word factory with sensible defaults
/**
 * `fsrs_last_review` is generated as NOT NULL, but rows written before the FSRS
 * migration hold NULL and the app guards for exactly that (see
 * `utils/wordClassification`). Suites that exercise the legacy shape use this,
 * so the discrepancy between schema and reality is named once instead of an
 * `as any` at every site.
 */
export const LEGACY_NULL_TIMESTAMP = null as unknown as string;

export const createTestWord = (overrides: Partial<StudyWord> = {}): StudyWord => {
  const now = Date.now();

  // A word given reps but no explicit state defaults to Review, not New.
  //
  // This is not a convenience — it is the invariant. ts-fsrs moves a card off
  // `New` on its very first grade, so `{ state: 0, reps: 3 }` describes a word
  // that cannot exist, and `hasBeenPractised` (state !== New && reps > 0) is
  // the gate every FSRS-derived number in the app passes through. Fixtures in
  // that impossible shape used to slip past a looser filter and quietly
  // "prove" behaviour production never sees. Pass `fsrs_state` explicitly when
  // an unpractised word is genuinely what the test means.
  const defaultState = (overrides.fsrs_reps ?? 0) > 0 ? 2 : 0;

  return {
    root_id: 1 as RootId,
    user_id: 'test-user' as UserId,
    created_at: new Date(now).toISOString(),
    fsrs_due: new Date(now).toISOString(),
    fsrs_stability: 5,
    fsrs_difficulty: 6.5,
    fsrs_scheduled_days: 1,
    fsrs_learning_steps: 0,
    fsrs_reps: 0,
    fsrs_lapses: 0,
    fsrs_state: defaultState,
    fsrs_last_review: new Date().toISOString(),
    difficulty: 0.65,
    root: undefined,
    // Overrides last, so an explicit state — including `null` — always wins.
    ...overrides,
  } as StudyWord;
};

// Property-based test generators
export const fsrsArbitraries = {
  // Generate valid FSRS stability values (0.1 to 100)
  stability: fc.float({
    min: Math.fround(0.1),
    max: Math.fround(100),
    noDefaultInfinity: true,
    noNaN: true,
  }),

  // Generate valid FSRS difficulty values (1.3 to 10)
  difficulty: fc.float({
    min: Math.fround(1.3),
    max: Math.fround(10),
    noDefaultInfinity: true,
    noNaN: true,
  }),

  // Generate FSRS states (0-3)
  state: fc.constantFrom(State.New, State.Learning, State.Review, State.Relearning),

  // Generate reasonable rep counts (0-100)
  reps: fc.integer({ min: 0, max: 100 }),

  // Generate lapse counts (0-20)
  lapses: fc.integer({ min: 0, max: 20 }),

  // Generate due dates (past, present, future) - ensure valid dates
  dueDate: fc
    .date({
      min: new Date('2020-01-01T00:00:00.000Z'),
      max: new Date('2030-01-01T00:00:00.000Z'),
    })
    .filter(date => !isNaN(date.getTime())),

  // Generate overdue hours (0-720 hours = 30 days)
  overdueHours: fc.integer({ min: 0, max: 720 }),

  // Generate word IDs
  wordId: fc.integer({ min: 1, max: 10000 }),
};

// Generate complete StudyWord with property-based values
export const studyWordArbitrary = fc.record({
  root_id: fsrsArbitraries.wordId,
  user_id: fc.constant('test-user'),
  created_at: fc
    .date()
    .filter(d => !isNaN(d.getTime()))
    .map(d => d.toISOString()),
  fsrs_due: fsrsArbitraries.dueDate.map(d => d.toISOString()),
  fsrs_stability: fsrsArbitraries.stability,
  fsrs_difficulty: fsrsArbitraries.difficulty,
  fsrs_scheduled_days: fc.integer({ min: 0, max: 365 }),
  fsrs_learning_steps: fc.integer({ min: 0, max: 10 }),
  fsrs_reps: fsrsArbitraries.reps,
  fsrs_lapses: fsrsArbitraries.lapses,
  fsrs_state: fsrsArbitraries.state,
  fsrs_last_review: fc
    .date()
    .filter(d => !isNaN(d.getTime()))
    .map(d => d.toISOString()),
  difficulty: fc.float({ min: 0, max: 1, noDefaultInfinity: true, noNaN: true }),

  root: fc.constant(undefined),
}) as unknown as fc.Arbitrary<StudyWord>;

// Generate word sets with specific properties
export const wordSetArbitrary = (size: number = 10) =>
  fc.array(studyWordArbitrary, { minLength: size, maxLength: size });

// Generate hard/struggling words (lapses >= 2, matching isHardWord definition)
export const strugglingWordArbitrary = fc.record({
  root_id: fsrsArbitraries.wordId,
  user_id: fc.constant('test-user'),
  created_at: fc
    .date()
    .filter(d => !isNaN(d.getTime()))
    .map(d => d.toISOString()),
  fsrs_due: fsrsArbitraries.dueDate.map(d => d.toISOString()),
  fsrs_stability: fc.float({
    min: Math.fround(0.1),
    max: Math.fround(5),
    noDefaultInfinity: true,
    noNaN: true,
  }), // Low stability
  fsrs_difficulty: fc.float({
    min: Math.fround(8.0),
    max: Math.fround(10),
    noDefaultInfinity: true,
    noNaN: true,
  }), // High difficulty
  fsrs_scheduled_days: fc.integer({ min: 0, max: 365 }),
  fsrs_learning_steps: fc.integer({ min: 0, max: 10 }),
  fsrs_reps: fsrsArbitraries.reps,
  fsrs_lapses: fc.integer({ min: 2, max: 20 }), // At least 2 lapses (matches isHardWord)
  fsrs_state: fc.constantFrom(State.Learning, State.Review, State.Relearning), // Learning, Review, or Relearning
  fsrs_last_review: fc
    .date()
    .filter(d => !isNaN(d.getTime()))
    .map(d => d.toISOString()),
  difficulty: fc.float({
    min: Math.fround(0.7),
    max: Math.fround(1),
    noDefaultInfinity: true,
    noNaN: true,
  }), // High difficulty

  root: fc.constant(undefined),
}) as unknown as fc.Arbitrary<StudyWord>;

// Generate due words (overdue)

export const propertyTestUtils = {
  // Test that a function is idempotent (same result when called twice)
  testIdempotent: <T>(fn: (input: T) => any, arbitrary: fc.Arbitrary<T>) => {
    return fc.property(arbitrary, input => {
      const result1 = fn(input);
      const result2 = fn(input);
      expect(result1).toEqual(result2);
    });
  },

  // Test that a function never throws for valid inputs
  testNoThrows: <T>(fn: (input: T) => any, arbitrary: fc.Arbitrary<T>) => {
    return fc.property(arbitrary, input => {
      expect(() => fn(input)).not.toThrow();
    });
  },

  // Test that a function returns consistent types
  testConsistentTypes: <T, R>(
    fn: (input: T) => R,
    arbitrary: fc.Arbitrary<T>,
    expectedType: string,
  ) => {
    return fc.property(arbitrary, input => {
      const result = fn(input);
      expect(typeof result).toBe(expectedType);
    });
  },

  // Test that a function preserves invariants
  testInvariant: <T>(
    fn: (input: T) => any,
    arbitrary: fc.Arbitrary<T>,
    invariant: (input: T, output: any) => boolean,
  ) => {
    return fc.property(arbitrary, input => {
      const output = fn(input);
      expect(invariant(input, output)).toBeTruthy();
    });
  },
};

// Advanced test scenarios
export const advancedTestScenarios = {
  // Generate state transition sequences
  stateTransitionSequences: () => {
    const validTransitions = [
      [0, 1], // New -> Learning
      [1, 2], // Learning -> Review
      [1, 3], // Learning -> Relearning
      [2, 3], // Review -> Relearning
      [3, 1], // Relearning -> Learning
    ];

    return fc
      .array(fc.constantFrom(...validTransitions), { minLength: 3, maxLength: 10 })
      .map(transitions => {
        const words = transitions.map(([fromState], index) =>
          createTestWord({
            root_id: (index + 1) as RootId,
            fsrs_state: fromState as State,
            fsrs_reps: index,
            fsrs_last_review: new Date(Date.now() - index * 86400000).toISOString(),
          }),
        );
        return { transitions, words };
      });
  },

  // Generate performance stress tests
  performanceStressTests: () => {
    return fc
      .record({
        wordCount: fc.integer({ min: 100, max: 1000 }),
        complexity: fc.constantFrom('low', 'medium', 'high'),
      })
      .map(({ wordCount, complexity }) => {
        const words = Array.from({ length: wordCount }, (_, i) => {
          const baseWord = createTestWord({ root_id: (i + 1) as RootId });
          switch (complexity) {
            case 'low':
              return { ...baseWord, fsrs_stability: 5, fsrs_difficulty: 6.5 };
            case 'medium':
              return {
                ...baseWord,
                fsrs_stability: Math.random() * 10 + 1,
                fsrs_difficulty: Math.random() * 5 + 5,
                fsrs_state: Math.floor(Math.random() * 4) as State,
              };
            case 'high':
              return {
                ...baseWord,
                fsrs_stability: Math.random() * 100 + 1,
                fsrs_difficulty: Math.random() * 10 + 1,
                fsrs_state: Math.floor(Math.random() * 4) as State,
                fsrs_reps: Math.floor(Math.random() * 50),
                fsrs_lapses: Math.floor(Math.random() * 10),
              };
          }
        });
        return { wordCount, complexity, words };
      });
  },
};
