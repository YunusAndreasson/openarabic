import { QueryClient } from '@tanstack/react-query';

/**
 * Standard QueryClient configuration for tests, one fresh client per test:
 * - No retries (fail fast)
 * - No garbage collection (`gcTime: Infinity`): nothing is evicted mid-test,
 *   and no collection timer outlives the test
 */
export const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: Infinity,
      },
      mutations: {
        retry: false,
      },
    },
  });

/** Shape of the callback `measureInWindow` hands its caller. */
export type MeasureCallback = (
  x: number | undefined,
  y: number | undefined,
  width: number,
  height: number,
) => void;

/**
 * Gives every element `getAllByTestId(testId)` finds a `measureInWindow`,
 * standing in for the native view's.
 *
 * A component that measures itself holds that ref privately, so a test cannot
 * reach the instance from the outside — and a host instance in this renderer
 * has no `measureInWindow` at all, which the component's own try/catch then
 * swallows. Three tooltip tests used to pass while asserting nothing for
 * exactly that reason: they installed their mock on a `wordRef` PROP the
 * component had stopped accepting, so the ref stayed null and "the tooltip did
 * not open" was true for a reason unrelated to measurement.
 *
 * Test Renderer (RNTL 14) hands a ref to a host element that element's
 * `TestInstance`, the very object a query returns, so the method installed
 * here is what the component's ref sees. Install it after the last render that
 * could remount the elements.
 *
 * @example
 * measuring(screen, /^sentence-word-/, cb => cb(12, 34, 56, 20));
 */
export const measuring = (
  screen: { getAllByTestId: (testId: RegExp | string) => object[] },
  testId: RegExp | string,
  measureInWindow: (cb: MeasureCallback) => void,
): void => {
  for (const instance of screen.getAllByTestId(testId))
    Object.assign(instance, { measureInWindow });
};
