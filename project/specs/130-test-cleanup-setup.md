# Spec 130 - A central `cleanup()` after every web test

Task: L130
Depends: none
Verify: src/ForceSignal.Web/src/test/cleanup.test.tsx src/ForceSignal.Web/src/components/ground/GroundTabs.test.tsx src/ForceSignal.Web/src/lib/useMatchSession.test.tsx
Requires: src/ForceSignal.Web/src/test/cleanup.ts

## Goal

Vitest runs here without `globals: true`, so testing-library's automatic unmount-after-each-test is never registered; each test file does its own `cleanup()` (all but `lib/useMatchSession.test.tsx`, whose hooks stay mounted until the worker ends) or mounts a root by hand. Components and hooks left mounted keep their timers, effects and pending lazy loads alive into the next test and past the end of a file ("window is not defined" when a lazy screen resolves after jsdom is torn down). Register the unmount centrally, and reset the route hash, which jsdom also keeps from one test to the next of a file: a whole-app test that waits for `window.location.hash` to equal `#/play` is satisfied at once by the `#/play` the previous test left behind (measured: `main.shell` test_09 failed about one run in three that way).

## Read

- `src/ForceSignal.Web/vitest.config.ts` and `src/ForceSignal.Web/src/test/warmDom.tsx` (the existing setup file; same style, same `typeof document` guard).
- `project/specs/README-cleanup.md`, item 5 (what was measured: this is hygiene; it does not by itself remove the flakes).

## Allowed files

- `src/ForceSignal.Web/src/test/cleanup.ts` (new), `src/ForceSignal.Web/src/test/cleanup.test.tsx` (new)
- `src/ForceSignal.Web/vitest.config.ts` (add the file to `setupFiles`, after `warmDom.tsx`)
- `project/specs/reports/130.md`

Must not change: any existing test file, `warmDom.tsx`.

## Behaviour

1. `src/test/cleanup.ts`: when `typeof document !== 'undefined'` (DOM files only), import `afterEach` from `vitest` and `cleanup`, `act` from `@testing-library/react`, and register `afterEach(async () => { await act(async () => {}); cleanup(); window.history.replaceState(null, '', window.location.pathname + window.location.search); })`; the last line drops the hash (and only the hash) so the next test starts at `#`-less `/`. The empty `act` first lets updates already queued by the test settle (a lazy import resolving, a mocked promise), so they finish inside the test instead of after it; `cleanup()` then unmounts every tree testing-library rendered, `renderHook` included. Explain both in a comment in the file's plain style. Node-environment files skip it.
2. It must be harmless for files that already call `cleanup()` or unmount their own roots (calling `cleanup()` twice is fine), and must not touch `document.body.innerHTML`, `localStorage`/`sessionStorage`, timers or mocks (some files mount in `beforeAll` and rely on storage between tests).
3. Add the file to `setupFiles` in `vitest.config.ts` with a comment saying why.

## Tests (4) in `cleanup.test.tsx` (`// @vitest-environment jsdom`; no local `afterEach(cleanup)` in this file, that is the point)

1. `test_01_a_component_rendered_in_one_test_is_gone_in_the_next` (two `it`s in order; the second asserts `document.body` has no leftover from the first)
2. `test_02_a_hook_rendered_in_one_test_is_unmounted_in_the_next` (render a hook whose effect cleanup flips a module-level flag; the next `it` sees the flag set)
3. `test_03_an_update_queued_by_the_test_settles_before_cleanup` (a component that sets state after `await Promise.resolve()` from an effect; no "not wrapped in act" warning is printed: spy on `console.error` and assert it was not called in the following `it`)
4. `test_04_the_route_hash_is_gone_in_the_next_test` (the first `it` sets `window.location.hash = '#/play'`; the next asserts `window.location.hash === ''`)

## Acceptance

Tests 01 to 04 pass; the other two Verify files pass; `tsc`, `eslint` clean. Also run the whole web suite once with `python3 project/specs/run-tests.py src/ForceSignal.Web/src/components src/ForceSignal.Web/src/lib` and report the summary line (a failure from the known flaky list is not yours; say which).

## Not to do

No `globals: true`, no `asyncWrapper` or `eventWrapper` override (measured: flushing effects inside every `findBy` or event makes `main.autoReveal` test_10, `main.reopenSetup` test_03 and `main.shell` test_07 fail every time), no retries, no timeout changes.
