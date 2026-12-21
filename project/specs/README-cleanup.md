# Luna spec queue, 2026-12-10: post-redesign cleanup

Worktree `/home/caleb/Projects/ForceSignal-cleanup`, branch `luna/2026-12-10-cleanup`, from `origin/master` at `3d9d900`
(PRs #31 to #35: the whole workflow redesign). Run it with
`python3 /home/caleb/Projects/codex-luna/run_specs.py --repo /home/caleb/Projects/ForceSignal-cleanup --jobs 5`
(the queue lives in `project/specs/` because the runner's `--specs` option cannot be used: its prompts hard-code
`project/specs/reports`). The finished queues (Phases 2 to 5) are in `archive/`.

Done before the queue ran, as their own commits: the Phase 3 to 5 queues archived; `prettier` added as a pinned dev
dependency (`.prettierrc.json`, `npm run format:ground`, `format:ground:check`) and run over `src/components/ground/`.
The repo had no formatter and eslint has no layout rules, so the hand-wrapping of about 480 long lines was not
worth doing by hand. Layout only; the suite was green (the flaky ones aside) before and after.

## The five items

1. **Ground back button** (100 to 105). StarGrunt and Dirtside setup sheets (`numbers`, `forces`, `device`; Dirtside also
   `tables`, `chitpot`) become hash sub-routes of the setup screen, exactly like Full Thrust's `#/setup/numbers`:
   browser back closes the sheet, an invalid sub-route falls back to the screen root, a reload keeps the screen and the
   open sheet. The activation action picker (`activationForm`) and the game tabs are inline choices inside a screen,
   not overlays; they stay local state (decision, see the final report).
2. **Phase 4 leftovers** (110 to 112). A read-only `PublicStatusView` replaces the old "Match console" workspace in
   `main.tsx` (reached only from the public display during setup or debrief, or while a stored session loads); the old
   workspace code is deleted; dead CSS is removed with a grep per rule and a guard test.
3. **Lazy ground views** (120 to 123): `StarGruntView` and `DirtsideView` become lazy chunks; scroll restore waits for
   the view to mount and for the page to be tall enough; the bundle budget moves down.
4. **Formatting**: done before the queue (above). Specs only run prettier on the ground files they touch.
5. **Flaky web tests** (130 to 132). Findings, measured before the queue:
   - `main.reopenSetup` failed in about 30% of single-file runs. Its readiness wait was an unscoped
     `findByRole('navigation', { name: 'Battle views' })`. The old workspace in `main.tsx` also renders a
     `Battle views` nav, and it is on screen while a stored session's snapshot is still loading, so the test clicked
     Menu on the `setup` screen; when the snapshot landed the screen became `play`, the shell replaced the hash with
     `#/play`, and the menu sheet closed. `main.autoReveal` has the same wait. Deleting the old workspace (111) removes
     the second nav; 132 scopes the waits to `nav.play-tabs` / the setup board anyway.
   - `DirtsideAssault*` / `DirtsideAssaultFocus` failed with "Unable to find ... Resolve Aftermath" right after
     `open()`: the views reset `activationForm` in a `useEffect` keyed on `activatingUnitId`; the test clicks the
     Assault button as soon as the "Reopened" text appears, before that passive effect has run, and the effect then
     overwrites the click. 131 derives the reset during render (the pattern `play/PlayScreen.tsx` already uses).
   - Hygiene found on the way: vitest runs without `globals`, so testing-library's automatic `cleanup()` is never
     registered; every file does its own. 130 adds a central `afterEach(cleanup)`. It was measured and did **not**
     remove the flakes by itself, so it is not claimed as the fix.

## File ownership (one owner per file; a later spec may edit a file only through `Depends`)

| Spec | Owns |
|---|---|
| 100 | `lib/screen.ts`, `lib/useHashRoute.ts`, `lib/screen.test.ts`, `lib/useHashRoute.test.tsx` |
| 101 | `components/ground/useGroundSheet.ts`, `useGroundSheet.test.tsx` |
| 102 | `components/ground/StarGruntView.tsx`, new `StarGruntSheetRoute.test.tsx` |
| 103 | `components/ground/DirtsideView.tsx`, new `DirtsideSheetRoute.test.tsx` |
| 104 | `main.tsx` (ground mounts and `useHashRoute` call only), new `main.groundRoute.test.tsx` |
| 105 | new `e2e-ground/groundBack.spec.ts` |
| 110 | new `components/setup/PublicStatusView.tsx`, `.css`, `.test.tsx` |
| 111 | `main.tsx` (old workspace, dead state), `components/ShipCard.tsx` (unreferenced exports only), main tests the removal makes false |
| 112 | every `*.css` under `src/`, `styleDeadRules.test.ts`, new `cssClassesUsed.test.ts` |
| 120 | `components/ground/useScrollRestore.ts`, new `useScrollRestore.test.tsx` |
| 121 | `main.tsx` (lazy ground views), main tests that must now `await` the lazy view |
| 122 | `scripts/check-bundle-budget.mjs` |
| 123 | `e2e-ground/phoneLayout.spec.ts` |
| 130 | `src/test/cleanup.ts` (new), `vitest.config.ts`, new `src/test/cleanup.test.tsx` |
| 131 | `StarGruntView.tsx`, `DirtsideView.tsx` (the activation reset only), new `GroundActivationReset.test.tsx` |
| 132 | `main.reopenSetup.test.tsx`, `main.autoReveal.test.tsx`, `main.cardPhase.test.tsx` |
| 199 | `docs/roadmap.md` and `reports/199.md` |

`main.tsx` is edited by 104, then 111, then 121, strictly in that order (`Locks: maintsx` plus `Depends`).
The two view files are edited by 102 and 103, then by 131 (`Depends`).

## Binding names

- `lib/screen.ts`: `export type RouteSystem = 'fullthrust' | GroundSystem | null;`
  `sheetsFor(screen: Screen, system: RouteSystem = null): readonly string[]` and
  `resolveRoute(screen: Screen, hash: string, system: RouteSystem = null): string[]`. With `system` omitted or
  `'fullthrust'` every result is exactly what it is today. For the `setup` screen with `'stargrunt'`:
  `['menu', 'help', 'numbers', 'forces', 'device']`; with `'dirtside'`:
  `['menu', 'help', 'numbers', 'tables', 'chitpot', 'forces', 'device']`. The Full Thrust ship path
  (`#/setup/fleet/ship/<id>`) resolves only for `null` / `'fullthrust'`; for a ground system it falls back to `['setup']`.
  Other screens (`home`, `play`, `debrief`) are unchanged for every system.
- `lib/useHashRoute.ts`: `useHashRoute(screen: Screen, system: RouteSystem = null): HashRoute`; `HashRoute` is unchanged.
- `components/ground/useGroundSheet.ts`:
  `export type GroundSheetProps = { sheet?: string | null; onOpenSheet?: (name: string) => void; onCloseSheet?: () => void };`
  `useGroundSheet<T extends string>(allowed: readonly T[], props: GroundSheetProps): { sheet: T | null; open: (name: T) => void; close: () => void }`.
  Controlled when `props.sheet !== undefined`: `sheet` is `props.sheet` if it is in `allowed`, else `null`; `open` calls
  `props.onOpenSheet` and `close` calls `props.onCloseSheet`. Uncontrolled (the views used on their own, as in their
  existing tests): a local `useState`.
- `StarGruntView` and `DirtsideView` take `GroundSheetProps` in addition to today's props
  (`onStatus`, `menuOpen`, `onCloseMenu`, `onHome`).
- `components/setup/PublicStatusView.tsx`: `PublicStatusView(props: { snapshot: MatchSnapshot | null }): JSX.Element`,
  root `<section className="public-status" aria-label="Public display">`.
- Test names: `test_NN_<short_name>` inside the `it(...)` title.
