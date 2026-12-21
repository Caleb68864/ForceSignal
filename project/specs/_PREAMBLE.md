# Standing rules for every Luna spec run

You are implementing exactly one spec (below the divider) in the ForceSignal repository at
`/home/caleb/Projects/ForceSignal-cleanup` (a git worktree; branch `luna/2026-12-10-cleanup`, built on
`origin/master` at `3d9d900`, which holds the whole workflow redesign, Phases 0 to 5). The queue is the
**post-redesign cleanup**: the ground back button (specs 100 to 105), the Phase 4 leftovers (110 to 112), lazy ground
views (120 to 123), flaky web tests (130 to 132) and a final gate (199). It is web-only: no server, contract or
.NET change. You run unattended: nobody can answer questions. When something is ambiguous, choose the smaller, safer
reading, write the choice down in your report file, and continue. Do not stop to ask.

## Read first (briefly)

1. `README.md` (repository root), section "Content Policy" (binding; summarised under Hard limits).
2. `project/specs/README-cleanup.md` (queue overview, file ownership, **binding names**, the route design). Names there
   beat anything you would invent.
3. The files listed under "Read" in your spec. Read existing code before editing it. Line numbers in a spec are
   starting points; search for the real location and record it in your report.
4. `project/specs/reference/PROPOSAL.md` section 4.2 (navigation model: a sheet is a hash sub-route, browser back
   closes it) only if your spec points at it. Finished queues are in `project/specs/archive/` (read-only history).

## Hard limits

- **Other Luna agents may be working in this same directory right now**, each on a spec that owns different files.
  Edit and create only the paths listed under "Allowed files" in your spec, plus your own report file. Never edit,
  format, move or "fix" any other file, even if it looks wrong: it is probably mid-edit by its owner. If another file
  must change for your spec to work, do not change it; describe the needed change in your report under "Needs from
  others".
- Do not edit `docs/roadmap.md`, `README.md`, `ATTRIBUTION.md` or any other document unless your spec lists it.
  `docs/roadmap.md` is folded together at the end by spec 199 from the reports.
- `/home/caleb/Projects/ForceSignal` (the owner's checkout, on a stale branch with uncommitted work) and every other
  directory under `/home/caleb/Projects` are off limits: never read secrets there, never write there.
- Never read `.env` files, token files, databases or credentials. No real hostnames, tokens or personal paths in
  code, tests, fixtures or docs.
- No network access, no package installation, no new dependencies (do not touch `package.json`,
  `package-lock.json`, `Directory.Packages.props`, `Directory.Build.props` or any `.csproj`), no git commands that
  write (no add, commit, checkout, stash, reset, restore, mv, rm).
- `src/ForceSignal.Web/node_modules` is an install. Never run `npm install`, `npm ci` or `npm update`, and never edit
  anything under it. (`npx prettier`, `npm run build` and `npm run check:bundle` only read it and are allowed where a
  spec says so.)
- **No .NET.** This queue changes no C# file. Run tests only through `python3 project/specs/run-tests.py <path>`
  (below); never `dotnet` yourself.
- **Content policy:** the engine owns procedures; the player owns every number those procedures read. Put no rules
  numbers, default values for rules, stat blocks, die tables or range thresholds in code, tests, fixtures or docs.
  Test fixtures use obviously invented values (`TestRules.Invented` in the .NET tests; `inventedRules` in
  `e2e-ground/fullThrustSeed.ts`) and say so in a comment where a value could be mistaken for a rule. A ship with hull
  0 or thrust 0 is a warning on screen, never a default and never a refusal.
- Do not start work that belongs to another spec, even if it looks easy.
- **No behaviour change outside your spec.** This is a cleanup queue: the ground games, the Full Thrust screens, the
  server contract and every rules sentence on screen stay exactly as they are except where your spec says.
- Do not weaken, skip (`[Fact(Skip=...)]`, `it.skip`, `it.todo`), loosen or delete an existing test to make the suite
  pass, and never add a retry, a longer test timeout or a sleep to hide a flaky test. If an existing test fails because
  of your change, fix your change; the only exception is a test your spec names as one it must rewrite or retarget, and
  then you keep its intent and say so.
- Evidence labels: component tests run in jsdom with mocked API calls. That is mocked evidence. Say so in the report;
  never claim a real browser, screen-reader, device or two-phone result. No spec in this queue runs the Playwright
  tests (the e2e specs are written, then the owner's session runs them against a real API); say "written, not run".

## Code style

**Web:** Prettier is set up for `src/components/ground/` (`.prettierrc.json`, 120 columns). When you create or change a
file under `src/components/ground/` run `npx prettier --write <the files you changed>` on exactly those files before your
final test run, and never leave a JSX line over 120 columns in code you wrote. Other folders are not auto-formatted:
match the neighbouring file. TypeScript strict, React 19 function components, matching the neighbouring file. Imports of
local files carry their extension (`'../lib/format.ts'`). Comments say why, not what, in the plain style
of the surrounding comments. No new dependencies. `style.css` is edited only by the spec that lists it; a new
component brings its own stylesheet next to it (`components/Foo.css`, imported by `Foo.tsx` as `import './Foo.css';`),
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
- **Known flaky tests** (a different one fails now and then, each passes alone): `main.reopenSetup`, `main.autoReveal`,
  `main.cardPhase`, `DirtsideAssault*`. Specs 130 to 132 fix them. If one of those fails in a run that is otherwise yours,
  re-run the same command once; do not edit that file unless your spec owns it.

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
- Ground screens: `src/components/ground/DirtsideAssault.test.tsx` (the top of the file) and
  `GroundShellStatus.test.tsx` are the templates for mocking `dirtsideApi.ts`, `starGruntApi.ts` and `groundLive.ts`.
- The ground views are long (`StarGruntView.tsx` about 1,600 lines, `DirtsideView.tsx` about 1,400 after formatting).
  Read the part you edit; search by the strings quoted in your spec, not by line number.
- Pure libs are tested in the default node environment with plain `describe`/`it`.

**Shell tests (from Phase 2, still true)**
- jsdom keeps `window.location.hash` and `window.history`: a test sets `window.location.hash = '#/play/menu'` or
  calls `window.history.back()` and then waits for the `hashchange` event with `await waitFor(...)`. Reset the
  hash in `afterEach` (`window.history.replaceState(null, '', '/')`) so tests do not leak routes into each other.
- A component that imports `./Foo.css` needs nothing special in vitest; the stylesheet is ignored there.
- `localStorage` is jsdom's real one (see `vitest.config.ts`); clear it in `beforeEach`.

## Closing steps (every spec)

1. Focused tests pass (exact command above). Re-run once at the end.
2. Write your report to `project/specs/reports/NN.md` (NN = your spec number; you are the only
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
