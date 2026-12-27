import { replaceEqualDeep } from '@tanstack/react-query';
import { useState } from 'react';

/**
 * `value`, with every part that did not change still the object it was.
 *
 * What TanStack does for the data of a query, for something worked out from
 * several: the component is worked out again, and only the parts that came out
 * different render. The parts have to be plain objects and arrays.
 */
export function useStructuralSharing<T>(value: T): T {
  const [previous, setPrevious] = useState(value);
  const shared = replaceEqualDeep(previous, value);
  if (shared !== previous) setPrevious(() => shared);
  return shared;
}
