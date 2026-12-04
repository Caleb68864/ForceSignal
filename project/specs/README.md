# Luna spec queue, 2026-12-04

Written 2026-12-04 for `run_specs.py` (`/home/caleb/Projects/codex-luna`). Worktree
`/home/caleb/Projects/ForceSignal-luna`, branch `luna/2026-12-04`, taken from `origin/master`
(`347e0ff`). Run it from anywhere with `python3 /home/caleb/Projects/codex-luna/run_specs.py
--repo /home/caleb/Projects/ForceSignal-luna`.

## What was checked and what qualified

`docs/roadmap.md` and `docs/dirtside-fidelity-gaps.md` were scanned for open items that need no
rules answer, no owner decision, no wire-contract change and no real-device check. Exactly one
qualifies. Everything else open is rules-blocked (interception, indirect fire, softskins,
guns on stands, riders, rocket), an owner decision, or already done.
The short version:

| Candidate | Verdict |
|---|---|
| Refused-shot push not reachable from the screen (`roadmap.md` ~545) | dropped: an observation, not a defect. The push is built and covered by `FireRefusalPushTests`; nothing to change |
| p7 red 400 in the console (~247) | dropped: the browser writes that line for any failed `fetch`; the only "fix" is answering 200 to refusals, which the roadmap rejects |
| Presence freshness (~639) | dropped: only fix is a keep-alive/timeout trade or a new `ParticipantDto` field (wire change); the roadmap says revisit with two-device evidence |
| Gap 17, show the halved movement on the card | dropped: already done (`DirtsideGameService.cs` ~1088 halves it; `DirtsideView.tsx` ~810 shows it) |
| F24, focus lost when an assault stage unmounts (`roadmap.md` ~2016) | **queued as spec 01** |
| F24, no `<form>` so Enter submits nothing | not queued: touches every screen's submit path, "a design pass" |

## Queue

| Spec | Task | Depends | Outcome |
|---|---|---|---|
| `01-assault-panel-focus` | Hand focus to the Close assault panel when a stage change removes the button that had it | none | `DirtsideAssaultPanel.tsx` change + 8 tests |
| `99-roadmap-fold` | Fold the reports into `docs/roadmap.md` | runs last, alone (`After: all`) | roadmap F24 bullet updated honestly |

## File ownership

| File | Owner |
|---|---|
| `src/ForceSignal.Web/src/components/ground/DirtsideAssaultPanel.tsx` | 01 |
| `src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx` (new) | 01 |
| `project/specs/reports/01.md` | 01 |
| `docs/roadmap.md` | 99 only |
| `project/specs/reports/99.md` | 99 |
| `project/specs/run-tests.py`, `runner.json`, `_PREAMBLE.md`, this file, the specs | not owned by any agent; never edit |

Nothing in the queue touches .NET code, so no spec takes a `Locks:` name. If a .NET spec is
ever added, give every spec that builds the solution `Locks: dotnet` (parallel builds in one
directory collide on `obj/`).

## Shared binding names

- The assault panel root element keeps `aria-label="Close assault"`. The focus target is that
  element; it gets `tabIndex={-1}` so it can take programmatic focus without joining the Tab order.
- Stage names come from `DirtsideAssaultState.stage`: `AwaitingDefender`, `AwaitingRound`,
  `AwaitingAftermath`, `AwaitingFollowThrough`; no assault is the launch form.
- Test titles: `test_NN_<short_name>`.

## Test tooling (verified 2026-12-04)

Baselines taken in a read-only, no-network sandbox that mimics the agents' (bwrap):

- Web: `npm test` in `src/ForceSignal.Web`: `tsc --noEmit`, `eslint .`, vitest: 54 files, 548 tests
  pass, about 70 s.
- .NET: `dotnet test ForceSignal.slnx`: 1,741 tests pass (Domain 94, GroundCombat 124, FullThrust 166,
  StarGrunt 318, Dirtside 335, Infrastructure 14, Application 545, Api 145), about 105 s,
  `bin`/`obj` output about 270 MB, all inside the worktree.
- `node_modules` in the web project is a real directory of symlinks into the main checkout's
  install (identical `package.json` and `package-lock.json` were checked), with writable
  `.vite`, `.vite-temp` and `.tmp`, because vite and vitest write there and the symlink target is
  read-only in the sandbox. Recreate it the same way if it is lost.
- NuGet packages come from `~/.nuget/packages` (337 MB). That cache did not exist on this machine
  until 2026-12-04 and was filled by one online `dotnet restore`. Restore then works offline.
- `project/specs/run-tests.py` is the single entry point the runner and the agents use.
