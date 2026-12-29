const IDLE_TIMEOUT_MS = 1000;

/**
 * Defer non-urgent work until the JS runtime has idle time, while guaranteeing
 * that it still runs when the app stays busy. The timer fallback keeps tests
 * and runtimes without the global deterministic without importing deprecated
 * RN APIs.
 */
export function runWhenIdle(task: () => void): void {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(task, { timeout: IDLE_TIMEOUT_MS });
    return;
  }

  setTimeout(task, 0);
}

/**
 * Does something for each item between other work, one item at a time, so that a
 * tap or a frame never waits for more than one. Returns the way to stop.
 */
export function eachWhenIdle<T>(items: Iterable<T>, work: (item: T) => unknown): () => void {
  const waiting = items[Symbol.iterator]();
  let stopped = false;
  const next = () => {
    if (stopped) return;
    const item = waiting.next();
    if (item.done) return;
    work(item.value);
    runWhenIdle(next);
  };
  runWhenIdle(next);
  return () => {
    stopped = true;
  };
}
