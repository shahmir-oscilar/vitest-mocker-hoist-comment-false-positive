# vitest-mocker-hoist-comment-false-positive

A minimal reproduction of a `@vitest/mocker` false positive: the literal
substring `vi.mock(` appearing inside a **comment** is enough to make the
hoist plugin rewrite every static `import` in the file as a top-level
`await wrapDynamicImport(...)`. Combined with a source-level import
cycle, this deadlocks chromium's ESM loader in `vitest --project=browser`
and the test sits in `[queued]` forever.

## Run

```bash
npm install
npm exec playwright install chromium
npm run test:browser
```

Expected (correct) behavior: the test passes in ~2 seconds.

Actual behavior: the test hangs in `[queued]` indefinitely. Kill it with
Ctrl-C.

## Make it pass

Open `src/cycle-a.ts` and delete (or rephrase) the line that contains
the literal substring `` `vi.mock(...)` ``. Re-run `npm run test:browser`.
Now it passes in ~2s. **Production code did not change** — only a JSDoc
comment.

## Files

```
src/
  cycle-a.ts       half of a source-level cycle. JSDoc contains the
                   literal `vi.mock(` substring → triggers the hoister.
  cycle-b.ts       other half of the cycle. No offending comment.
  cycle.test.ts    imports cycle-a, asserts a value, hangs.
```

The cycle (`cycle-a` ↔ `cycle-b`) on its own is benign — plain ESM
handles it via live bindings. The hang only appears because the comment
in `cycle-a` flips the hoister, which converts `cycle-a`'s static
imports into top-level await, and TLA does **not** tolerate cycles the
way plain ESM does.

## Mechanism

`@vitest/mocker`'s `hoistMocksPlugin` runs

```js
const needHoisting = regexpHoistable.test(code);
if (!needHoisting) return;
```

before any AST parse. `regexpHoistable` is

```js
/\b(?:vi|vitest)\s*\.\s*(?:mock|unmock|doMock|doUnmock|hoisted)\s*\(/
```

a plain substring regex against the raw source. It has no awareness of
comments or string literals — any match in any context flips hoisting
on.

When hoisting is on, every `ImportDeclaration` in the file is rewritten:

```js
// before
import { fromB } from './cycle-b';

// after
const __vi_import_0__ = await globalThis['__vitest_browser_runner__']
  .wrapDynamicImport(() => import('./cycle-b'));
// ...later, where fromB was used: __vi_import_0__.fromB
```

That `await` is at module top level. In a cycle, TLA modules wait on
each other and deadlock — chromium's loader never finishes evaluating
either module, the tester iframe's `iframe.onload` never fires, and
vitest's orchestrator hangs.

## Versions

```
vitest                       ^4.1.6
@vitest/browser-playwright   ^4.1.6
vite                         ^8.0.13
playwright                   ^1.60.0
```

## Suggested fix

Strip comments and string literals from the source before testing
against `regexpHoistable`, or replace the regex check with an AST scan
for actual `vi.mock(...)` call expressions. The hoister already parses
the AST when `needHoisting` is true, so the AST walk is cheap to do up
front for the detection too.

Source:
[`@vitest/mocker/dist/chunk-hoistMocks.js`](https://github.com/vitest-dev/vitest/blob/main/packages/mocker/src/node/hoistMocks.ts)
(the `hoistMocks` function, near the top: `regexpHoistable.test(code)`).
