Depends: none
Verify: src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/test/warmApp.test.ts
Requires: src/ForceSignal.Web/src/test/warmApp.ts

# 01 - Warm the app's module graph before the first test of every `main.*.test.tsx` file

## The defect (measured, not guessed)
`main.*.test.tsx` files do `vi.resetModules(); await import('./main.tsx')` inside each test's `open()` helper. The first
`open()` of a file pays the cold import of `main.tsx` and every module behind its `lazy(() => import(...))` calls
(play screen, setup screen, map, pixi renderer, etc.). `src/test/warmDom.tsx` already warms React, testing-library and
jsdom, but not the app's own module graph.

On a loaded machine (load average above 50) `src/main.autoReveal.test.tsx` fails about 1 run in 3:
`test_01` hits "Test timed out in 5000ms" while still importing, and the abandoned run then leaks into `test_02`
("NotFoundError: The node to be removed is not a child of this node") and `test_03` ("expected vi.fn() to be called ...
Number of calls: 0"). On GitHub CI the same race once produced an uncaught `ReferenceError: window is not defined`
from a lazy render after jsdom teardown (fixed in part by 3b4bc11). The cost belongs to the module graph, not to the test.

## What to build
1. Create `src/ForceSignal.Web/src/test/warmApp.ts` exporting `async function warmAppModules(): Promise<void>` that
   dynamically imports, in parallel with `Promise.all`, every module `src/main.tsx` reaches through `lazy(() => import(...))`
   (read `main.tsx`: the list is the `lazy(` lines near the top, e.g. HelpGuide, BattleLog, HomeScreen, NewGameScreen,
   JoinScreen, GameMenu, SetupScreen, PlayScreen, DebriefScreen, PlayMap, plus any other lazy import you find) and also
   the heavy static modules `main.tsx` pulls in. Do NOT import `main.tsx` itself: it mounts into `#app` as a side effect.
   Keep the list in one place with a comment that it mirrors the `lazy(` imports in `main.tsx`.
2. Add a test `src/ForceSignal.Web/src/test/warmApp.test.ts` (node environment is fine) that reads `src/main.tsx` as text,
   extracts every `import('./...')` specifier inside a `lazy(` call, and asserts each one is covered by `warmApp.ts`
   (read `warmApp.ts` as text and check the same specifier string appears). This fails if someone adds a lazy screen to
   `main.tsx` and forgets to warm it, and it fails on the old code (no `warmApp.ts`).
3. In EVERY file matching `src/ForceSignal.Web/src/main.*.test.tsx` and `main.test.tsx` (16 files; list them with `ls`),
   add `import { warmAppModules } from './test/warmApp.ts';` and, next to the existing `beforeEach`, a
   `beforeAll(async () => { await warmAppModules(); }, 120_000);` (import `beforeAll` from vitest where missing). The
   120 s budget is the hook's own; do not touch any test's timeout. Keep each file's existing mocks as they are: `vi.mock`
   calls are hoisted per file and apply to the warm imports, which is wanted.
4. Do not change `main.tsx`, `vitest.config.ts`, `warmDom.tsx` or any test body.

## Allowed files
`src/ForceSignal.Web/src/test/warmApp.ts`, `src/ForceSignal.Web/src/test/warmApp.test.ts`, and the 16
`src/ForceSignal.Web/src/main.*.test.tsx` / `main.test.tsx` files (only the import and `beforeAll` lines).

## Tests the runner runs
`src/main.autoReveal.test.tsx`, `src/main.test.tsx`, and `src/test/warmApp.test.ts` (add it to your own focused runs).
Also run the full web suite once: `python3 project/specs/run-tests.py src/ForceSignal.Web/src` and put the pass count in
your report.

## Report
Write `project/specs-flake/reports/01.md` with `## Result` (done / partial), the files touched, any lazy import you
found beyond the ones listed, and the full-suite counts.
