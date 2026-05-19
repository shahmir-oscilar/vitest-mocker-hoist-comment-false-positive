// Other half of the cycle. No trigger substring here — the hoister
// leaves this file's imports as plain static ESM.

import { fromA } from './cycle-a';

export function fromB(): number {
  // Touch `fromA` so this is a value-level cycle, not type-only.
  // (Don't call it — that would infinite-recurse.)
  void fromA;
  return 41;
}
