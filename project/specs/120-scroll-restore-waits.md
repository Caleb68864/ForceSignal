# Spec 120 - `useScrollRestore` waits until the page is tall enough

Task: L120
Depends: none
Verify: src/ForceSignal.Web/src/components/ground/useScrollRestore.test.tsx src/ForceSignal.Web/src/components/ground/StarGruntView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx
Requires: src/ForceSignal.Web/src/components/ground/useScrollRestore.test.tsx

## Goal

Spec 121 makes `StarGruntView` and `DirtsideView` lazy chunks. A reload then shows a short page (the Suspense fallback), then the view mounts and later its game arrives; `useScrollRestore(key, ready)` calls `window.scrollTo(0, saved)` once, in one animation frame after `ready`. If the page is not yet tall enough in that frame the browser clamps the scroll and the saved position is lost for good (this is what broke the earlier lazy attempt, `e2e-ground/phoneLayout.spec.ts`). Make the hook wait for the content.

## Read

- `src/ForceSignal.Web/src/components/ground/useScrollRestore.ts` (about 40 lines) and where the views call it (`useScrollRestore('forcesignal.ground-scroll.stargrunt', snapshot !== null)`).
- `src/ForceSignal.Web/e2e-ground/phoneLayout.spec.ts`, the test `a reload of a ground game comes back where the player was scrolled to`.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/useScrollRestore.ts`
- `src/ForceSignal.Web/src/components/ground/useScrollRestore.test.tsx` (new)
- `project/specs/reports/120.md`

Must not change: the views, `main.tsx`, the e2e files.

## Behaviour

Keep the signature `useScrollRestore(key: string, ready: boolean)` and everything it does today (no recording before `ready`; restore at most once per mount; the scroll listener records `Math.round(window.scrollY)` under `key`; every storage access in try/catch).

1. When `ready` first becomes true and a positive position is saved, restore it by polling in `requestAnimationFrame`: on each frame, if `document.documentElement.scrollHeight - window.innerHeight >= saved` (the page can reach the position), call `window.scrollTo(0, saved)` and stop; otherwise try again next frame, up to 90 frames (about 1.5 s at 60 Hz; export the number as `maxRestoreFrames` for the test). After the last frame call `window.scrollTo(0, saved)` anyway (the browser clamps it) and stop.
2. Stop at once if the player scrolls on their own before the restore lands: a `wheel`, `touchstart` or `keydown` event on `window` cancels the pending restore (listen with `{ passive: true }`, remove the listeners when the restore finishes or the hook unmounts). The scroll position is recorded as before from then on.
3. Cancel the pending frame (`cancelAnimationFrame`) and remove the listeners on unmount or when `key` changes.
4. Do not record scroll positions caused by the restore itself before it has landed (the recording listener is attached only after the restore is done or cancelled, so a clamped intermediate scroll cannot overwrite the saved value).
5. Run `npx prettier --write` on the two files before the final test run.

## Tests (7) in `useScrollRestore.test.tsx` (jsdom; stub `requestAnimationFrame` with a manual queue you flush, `window.scrollTo` with `vi.fn()`, and define `scrollHeight` and `innerHeight` with `Object.defineProperty`)

1. `test_01_nothing_is_restored_before_ready`
2. `test_02_restores_on_the_first_frame_when_the_page_is_tall_enough`
3. `test_03_waits_while_the_page_is_too_short_then_restores_once_it_grows`
4. `test_04_gives_up_after_max_restore_frames_and_scrolls_anyway`
5. `test_05_a_wheel_event_cancels_the_pending_restore`
6. `test_06_unmount_cancels_the_pending_frame`
7. `test_07_scroll_events_before_the_restore_lands_do_not_overwrite_the_saved_value`

## Acceptance

Tests 01 to 07 pass; the two view test files still pass; `tsc`, `eslint` clean; prettier-clean.

## Not to do

No change to which key the views use, to when `ready` is true, or to `sessionStorage` use. No timers other than animation frames.
