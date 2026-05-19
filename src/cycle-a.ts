// One half of a source-level import cycle: cycle-a ↔ cycle-b. Plain ESM
// handles this cycle fine via live bindings — both files evaluate, and
// the cycled symbol is only read inside the function body which runs
// later.

import { fromB } from './cycle-b';

/**
 * The line marked TRIGGER below contains the substring that
 * `@vitest/mocker`'s hoister scans for. Delete just that one line and
 * re-run to see the test pass in ~2s.
 *
 * With the TRIGGER line present, every static `import` in this file is
 * rewritten as a top-level-await dynamic import. Combined with the
 * cycle-a ↔ cycle-b cycle, that deadlocks chromium's ESM loader.
 *
 * TRIGGER:
 * `vi.mock('./cycle-b')`
 */
export function fromA(): number {
  return fromB() + 1;
}
