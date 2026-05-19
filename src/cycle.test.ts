import { expect, test } from 'vitest';

import { fromA } from './cycle-a';

test('cycle evaluates and fromA returns 42', () => {
  // With the TRIGGER line in `cycle-a.ts` present: hangs in `[queued]`.
  // With it removed: passes in ~2s. See `cycle-a.ts` for explanation.
  expect(fromA()).toBe(42);
});
