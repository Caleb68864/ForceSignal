# Standing rules for every Luna spec run

You are implementing exactly one spec (below the divider) in the ForceSignal repository at
`/home/caleb/Projects/ForceSignal-p4` (a git worktree; branch `luna/2026-12-08-redesign-p4`, built on
`origin/master` at `bcdb5d8`, which already holds Phases 0, 1 and 2 of the redesign: the app shell, the screen
function, the header, the game menu and the action bar). The queue is **Phase 4, the Full Thrust play screens**
(work packages 4.1 to 4.5). It is web-only: no server, contract or .NET change. You run unattended: nobody can
answer questions. When something is ambiguous, choose the smaller, safer reading, write the choice down in your
report file, and continue. Do not stop to ask.

**Where this queue lives.** `project/specs/p4/` (README, this file, the specs, `reports/`). The runner's repair and
audit prompts say `project/specs/README.md` and `project/specs/reports/NN.md`: read those as
`project/specs/p4/README.md` and `project/specs/p4/reports/NN.md`. The files in `project/specs/` itself (numbers 32
to 45 and 99) are the finished Phase 2 queue: never read them for instructions and never edit them.

## Read first (briefly)

1. `README.md` (repository root), section "Content Policy" (binding; summarised under Hard limits).
2. `project/specs/p4/README.md` (queue overview, decisions, file ownership, **binding names**, the shell design). Names there beat anything you would invent.
3. The files listed under "Read" in your spec. Read existing code before editing it. Line numbers in
   a spec are starting points; search for the real location and record it in your report.
4. `project/specs/reference/PROPOSAL.md` (Phase 4 is section 8; the navigation model section 4.2; the back/edit/undo table 4.3) only if your spec points at a section of it. It is the UX
   review the queue implements; where it and the README disagree, the README wins.

## Hard limits

- **Other Luna agents may be working in this same directory right now**, each on a spec that owns
  different files. Edit and create only the paths listed under "Allowed files" in your spec, plus
  your own report file. Never edit, format, move or "fix" any other file, even if it looks wrong: it
  is probably mid-edit by its owner. If another file must change for your spec to work, do not change
  it; describe the needed change in your report under "Needs from others".
- Do not edit `docs/roadmap.md`, `README.md`, `ATTRIBUTION.md` or any other document unless your spec
  lists it. `docs/roadmap.md` is folded together at the end by spec 98 from the reports.
- `/home/caleb/Projects/ForceSignal` (the main checkout, with someone else's uncommitted work),
  `/home/caleb/Projects/ForceSignal-lock` and every other directory under `/home/caleb/Projects`
  are off limits: never read secrets there, never write there.
- Never read `.env` files, token files, databases or credentials. No real hostnames, tokens or
  personal paths in code, tests, fixtures or docs.
- No network access, no package installation, no new dependencies (do not touch `package.json`,
  `package-lock.json`, `Directory.Packages.props`, `Directory.Build.props` or any `.csproj`), no git
  commands that write (no add, commit, checkout, stash, reset, restore, mv, rm).
- `src/ForceSignal.Web/node_modules` is a copy of the main checkout's install. Never run `npm install`, `npm ci` or `npm update`.
- **No .NET.** This queue changes no C# file. Run tests only through `python3 project/specs/run-tests.py <path>`
  (below); never `dotnet` yourself.
- **Content policy:** the engine owns procedures; the player owns every number those procedures
  read. Put no rules numbers, default values for rules, stat blocks, die tables or range thresholds in
  code, tests, fixtures or docs. Test fixtures use obviously invented values (`TestRules.Invented`
  in the .NET tests; `inventedRules` in `e2e-ground/fullThrustSeed.ts`) and say so in a comment where
  a value could be mistaken for a rule. A ship with hull 0 or thrust 0 is a warning on screen, never a
  default and never a refusal (decision D9).
- Do not start work that belongs to another spec, even if it looks easy. Do not start Phase 3 or Phase 5
  (the setup board and ship editor sheets, `components/setup/*`, `lib/setupStatus.ts`; everything under
  `components/ground/`, the ground libs and the ground debrief). Other agents are building those at the same time
  in other worktrees; the files they own are listed in the README under "Not ours" and are off limits.
- Do not weaken, skip (`[Fact(Skip=...)]`, `it.skip`, `it.todo`), loosen or delete an existing test to
  make the suite pass. If an existing test fails because of your change, fix your change; the only
  exception is a test your spec names as one it must rewrite, and then you keep its intent and say so.
- Evidence labels: component tests run in jsdom with mocked API calls. That is mocked evidence. Say so in the report; never
  claim a real browser, screen-reader, device or two-phone result. No spec in this queue runs the
  Playwright tests; the owner's agent runs them after the queue.

## Code style

**Web:** TypeScript strict, React 19 function components, matching the neighbouring file. Imports of
local files carry their extension (`'../lib/format.ts'`). Comments say why, not what, in the plain style
of the surrounding comments. No new dependencies. `style.css` is not edited by this queue; a new component
brings its own stylesheet next to it (`components/Foo.css`, imported by `Foo.tsx` as `import './Foo.css';`),
using the colour variables `style.css` already defines (`--panel`, `--panel-2`, `--line`, `--line-hot`,
`--amber`, `--green`, `--red`, `--muted`, `--bg`). No `any`, no `// eslint-disable`, no `@ts-ignore`. `tsc` runs
with unused locals and unused imports as errors and eslint repeats it. Files use LF line endings.

## Running tests

One command, always this form (paths relative to the repository root, quoted if they hold globs):

```
python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/nextStep.test.ts
```

- A `src/ForceSignal.Web/...` path runs `npm test -- <paths>` in the web project: `tsc --noEmit`, then
  `eslint .` over the whole web project, then `vitest run <paths>`. A type or lint error anywhere in the
  web project fails the run, including in your own file. Allow ~50 s.
- With no paths it runs the complete web suite then the complete .NET suite (~3 min). Do not run the
  complete suite yourself; the runner does it when the queue is quiet.
- Take your baseline first: run the test files your spec names before you edit anything and note the
  summary line in your report.
- Lines starting `npm notice` are harmless noise. Quote all globs: the shell is zsh.
- A failure inside a file you do not own is not yours: wait a minute, re-run once, and if it persists
  record the exact failing test ids in your report and finish. (Exception: a spec that says it must fix
  the tests its change breaks.)

## When the spec does not say

Use these defaults and list each use under "Decisions" in your report:

- The README wins over a spec's own wording for a binding name.
- When two instructions conflict, "Allowed files" and the hard limits win; do the nearest allowed
  thing and say so.
- Tests are numbered in the spec. Name each one `test_NN_<short_name>` inside the `it(...)` title
  (web) or `TestNN_<ShortName>` as the C# method name (xUnit `[Fact]`). Never drop a numbered test; if
  one cannot be written as described, write the closest meaningful version and explain. Write every
  numbered test; the report lists each number with pass or not.
- A refusal from the server is the server's sentence, shown as written. A missing optional field reads
  as its default (empty string, 0, false, empty list). Never invent a rules number to fill a gap.
- Choose the smaller change. No refactors, renames, reformatting or comment rewrites outside the lines
  your spec needs.

## Recipes that save trial and error (each was run in this repo)

**Web**
- A component test file starts with `// @vitest-environment jsdom` (the default environment is node).
  Whole-app tests copy the harness at the top of `src/ForceSignal.Web/src/main.test.tsx` (lines 1 to
  about 168: the `get`/`post` mocks, the SignalR mock, `mountedRoots`, `beforeAll` warm-up, `session()`
  and `snapshot()` builders). Copy it into your own new test file; do not import from a test file.
- Find buttons in whole-app tests by text (`screen.getByText(name, { selector: 'button' })`), not by
  role; role queries cost about 35 ms each on the match board.
- After a mocked call resolves, wait with `await screen.findBy...`; never sleep.
- `fireEvent.click` does not move focus. `window.confirm` is not implemented in jsdom: stub it with
  `vi.spyOn(window, 'confirm').mockReturnValue(true)`.
- Ground screens: `src/components/ground/DirtsideAssault.test.tsx` lines 1 to 142 are the template for
  mocking `dirtsideApi.ts` and `groundLive.ts`.
- Pure libs are tested in the default node environment with plain `describe`/`it`.

**Shell tests (this queue)**
- jsdom keeps `window.location.hash` and `window.history`: a test sets `window.location.hash = '#/play/menu'` or
  calls `window.history.back()` and then waits for the `hashchange` event with `await waitFor(...)`. Reset the
  hash in `afterEach` (`window.history.replaceState(null, '', '/')`) so tests do not leak routes into each other.
- A component that imports `./Foo.css` needs nothing special in vitest; the stylesheet is ignored there.
- `localStorage` is jsdom's real one (see `vitest.config.ts`); clear it in `beforeEach`.

**Play screens (this queue)**
- A whole-app test that needs the play screen sets a `session` in storage and serves a snapshot with a play phase
  (`OrderEntry`, `Firing`) from the mocked `get`; copy the builders from `main.screens.test.tsx` (it already does this).
- The play screens are lazy chunks; a whole-app test finds their content with `await screen.findBy...`, never `getBy`.
- Component tests for `components/play/*` render the component directly with a hand-built `Ship` / `MatchSnapshot`
  (copy `ship()` from `components/firingReadout.test.tsx`). Every number in such a fixture is invented; say so in a
  comment at the top of the builder.

## Closing steps (every spec)

1. Focused tests pass (exact command above). Re-run once at the end.
2. Write your report to `project/specs/p4/reports/NN.md` (NN = your spec number; you are the only
   writer) with these headings:
   - `## Result`: `complete` only if every "Acceptance" line is true, else `partial` and exactly what
     is missing.
   - `## Files`: every file created or changed.
   - `## Tests`: the exact commands, the baseline summary line and the final summary line, and one line
     per numbered test (`test_NN`: pass or what failed).
   - `## Decisions`: ambiguities you resolved and how, and where each real code location differed from
     the spec's anchors.
   - `## Needs from others`: changes required in files you do not own, or "none".
   - `## Not verified`: what stays mocked or in-process, or unverified in a real browser or on a device.
3. Final message: the same content in brief. Be literal. "Not done" is an acceptable and required
   answer when true.

An independent runner re-runs your spec's `Verify:` paths after you exit. Your work is accepted only
if they pass and your report exists. A report whose Result says `partial` gets one repair pass.
