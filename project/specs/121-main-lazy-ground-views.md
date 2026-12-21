# Spec 121 - Lazy-load the ground views

Task: L121
Depends: 111, 120
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.ground.test.tsx src/ForceSignal.Web/src/main.groundRoute.test.tsx src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.bar.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.lazyGround.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx
Requires: src/ForceSignal.Web/src/main.lazyGround.test.tsx

## Goal

The entry chunk is 137.3 of 147 kB gzip because `main.tsx` imports `StarGruntView` and `DirtsideView` (about 1,500 and 1,400 lines, plus their panels and libs) statically. Load them lazily, like every other screen. Spec 120 made the scroll restore safe for a late-mounting view; this spec does the move.

## Read

- `project/specs/README-cleanup.md`; reports `104.md`, `111.md`, `120.md`.
- `src/ForceSignal.Web/src/main.tsx`: the imports `StarGruntView` and `DirtsideView`, the other `lazy(() => import(...).then((module) => ({ default: module.X })))` lines near the top, and the two ground mounts (search `<StarGruntView`).
- `src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx` and `main.ground.test.tsx` (how the app is mounted with ground mocks).

## Allowed files

- `src/ForceSignal.Web/src/main.tsx`
- `src/ForceSignal.Web/src/main.lazyGround.test.tsx` (new)
- Existing `main*.test.tsx` and `components/ground/GroundShellStatus.test.tsx`, only to change a synchronous query (`getBy...`, `queryBy...` followed by an assertion of presence) on ground content into an awaited one (`await screen.findBy...`), keeping every assertion's meaning (the report lists each)
- `project/specs/reports/121.md`

Must not change: the view files, `useScrollRestore.ts`, any CSS, the route wiring from spec 104, `scripts/check-bundle-budget.mjs` (spec 122).

## Behaviour

1. Replace the two static imports with
   `const StarGruntView = lazy(() => import('./components/ground/StarGruntView.tsx').then((module) => ({ default: module.StarGruntView })));` and the same for `DirtsideView`. Keep their props (including the `sheet`, `onOpenSheet`, `onCloseSheet` from spec 104).
2. Wrap each mount in `<Suspense fallback={<p className="constraint-line" role="status">Reopening your game...</p>}>`. (The page keeps a visible, short line while the chunk loads; the hash route and `data-screen` are unaffected because the shell derives them from state it owns.)
3. `screen` while a ground game's chunk is loading: unchanged (`setup` until the view reports its status); do not add shell state.
4. If you can see a cheap way to start the chunk download before it is needed (for example calling `import(...)` once when the New game sheet opens with a ground choice available, or when a stored ground game key exists at startup), do it only for the stored-game-at-startup case: `if (groundSystem) void import(...)` at module level of the effect that already reads the stored system; skip it if it is not obviously safe. Say what you did.
5. Tests in other files that now see the fallback first must `await` the view with `findBy...`. Never change an assertion's meaning and never raise a timeout.

## Tests (5) in `main.lazyGround.test.tsx`

Whole app, jsdom, mocked ground APIs and `groundLive.ts`; hash reset in `afterEach`.

1. `test_01_a_stored_stargrunt_game_shows_the_fallback_then_the_board`
2. `test_02_a_stored_dirtside_game_shows_the_fallback_then_the_board`
3. `test_03_the_route_hash_survives_the_lazy_load` (start at `#/setup/forces`; after the view appears the Forces sheet is open and the hash unchanged)
4. `test_04_home_does_not_load_a_ground_view` (spy: the mocked ground API module is never called on Home with no stored game)
5. `test_05_the_menu_works_after_the_lazy_view_mounts` (open the menu hash; the ground menu dialog appears)

## Acceptance

Tests 01 to 05 pass; every Verify file passes; `main.tsx` has no static import of either view; `tsc`, `eslint` clean. The bundle numbers are spec 122's job, but run `npm run build` once from `src/ForceSignal.Web`, copy the `check:bundle` line into your report, and delete `src/ForceSignal.Web/dist`.

## Not to do

Do not edit the budget script. Do not make anything else lazy. Do not touch scroll code.
