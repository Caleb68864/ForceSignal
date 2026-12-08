# Standing rules for every Luna spec run

You are implementing exactly one spec (below the divider) in the ForceSignal repository at
`/home/caleb/Projects/ForceSignal-luna` (a git worktree; branch `luna/2026-12-07-redesign-p01`,
built on `feat/profile-lock` at commit `3a033b0`). The queue is Phases 0 and 1 of the workflow
redesign. You run unattended: nobody can answer questions. When something is ambiguous, choose the
smaller, safer reading, write the choice down in your report file, and continue. Do not stop to ask.

## Read first (briefly)

1. `README.md` (repository root), section "Content Policy" (binding; summarised under Hard limits).
2. `project/specs/README.md` (queue overview, decisions, file ownership, **binding names**, worked
   examples). Names there beat anything you would invent.
3. The files listed under "Read" in your spec. Read existing code before editing it. Line numbers in
   a spec are starting points; search for the real location and record it in your report.
4. `project/specs/reference/PROPOSAL.md` only if your spec points at a section of it. It is the UX
   review the queue implements; where it and the README disagree, the README wins.

## Hard limits

- **Other Luna agents may be working in this same directory right now**, each on a spec that owns
  different files. Edit and create only the paths listed under "Allowed files" in your spec, plus
  your own report file. Never edit, format, move or "fix" any other file, even if it looks wrong: it
  is probably mid-edit by its owner. If another file must change for your spec to work, do not change
  it; describe the needed change in your report under "Needs from others".
- Do not edit `docs/roadmap.md`, `README.md`, `ATTRIBUTION.md` or any other document unless your spec
  lists it. `docs/roadmap.md` is folded together at the end by spec 99 from the reports.
- `/home/caleb/Projects/ForceSignal` (the main checkout, with someone else's uncommitted work),
  `/home/caleb/Projects/ForceSignal-lock` and every other directory under `/home/caleb/Projects`
  are off limits: never read secrets there, never write there.
- Never read `.env` files, token files, databases or credentials. No real hostnames, tokens or
  personal paths in code, tests, fixtures or docs.
- No network access, no package installation, no new dependencies (do not touch `package.json`,
  `package-lock.json`, `Directory.Packages.props`, `Directory.Build.props` or any `.csproj`), no git
  commands that write (no add, commit, checkout, stash, reset, restore, mv, rm).
- `src/ForceSignal.Web/node_modules` is a directory of symlinks into the main checkout's install,
  kept read-only on purpose. Never run `npm install`, `npm ci` or `npm update`.
- **dotnet:** run it only through `python3 project/specs/run-tests.py <test path>` (below), never
  `dotnet build`, `dotnet run`, `dotnet restore` or `dotnet format` yourself. Specs that change .NET
  code carry `Locks: dotnet` so only one builds at a time; two builds in one directory collide.
- **Content policy:** the engine owns procedures; the player owns every number those procedures
  read. Put no rules numbers, default values for rules, stat blocks, die tables or range thresholds in
  code, tests, fixtures or docs. Test fixtures use obviously invented values (`TestRules.Invented`
  in the .NET tests; `inventedRules` in `e2e-ground/fullThrustSeed.ts`) and say so in a comment where
  a value could be mistaken for a rule. A ship with hull 0 or thrust 0 is a warning on screen, never a
  default and never a refusal (decision D9).
- Do not start work that belongs to another spec, even if it looks easy. Do not start Phase 2 (the
  app shell, screens, hash routes, header, action bar); this queue keeps the single page.
- Do not weaken, skip (`[Fact(Skip=...)]`, `it.skip`, `it.todo`), loosen or delete an existing test to
  make the suite pass. If an existing test fails because of your change, fix your change; the only
  exception is a test your spec names as one it must rewrite, and then you keep its intent and say so.
- Evidence labels: component tests run in jsdom with mocked API calls; .NET tests run in process or
  against an in-memory test host. Those are mocked or in-process evidence. Say so in the report; never
  claim a real browser, screen-reader, device or two-phone result. No spec in this queue runs the
  Playwright tests (see README "What can and cannot run here").

## Code style

**Web:** TypeScript strict, React 19 function components, matching the neighbouring file. Imports of
local files carry their extension (`'../lib/format.ts'`). Comments say why, not what, in the plain style
of the surrounding comments. No new dependencies, no new CSS files (a few lines appended to `style.css`
are allowed only where a spec lists it), no `any`, no `// eslint-disable`, no `@ts-ignore`. `tsc` runs
with unused locals and unused imports as errors and eslint repeats it. Files use LF line endings.

**C#:** .NET 10, file-scoped namespaces, `Nullable` on, `TreatWarningsAsErrors` on with analyzers at
`Recommended`. A warning is a build failure: fix the code; never add `#pragma warning disable`,
`[SuppressMessage]`, `NoWarn` or `.editorconfig` changes. Match the neighbouring file (braces on their
own lines, `lock (_gate)` around service state, `InvalidOperationException` for a refusal that is the
caller's fault (HTTP 400), `UnauthorizedAccessException` for a wrong seat or token (403),
`NotFoundException` for a missing thing (404)). Public members of non-test projects carry a one-line
`<summary>`. Files use LF line endings.

## Running tests

One command, always this form (paths relative to the repository root, quoted if they hold globs):

```
python3 project/specs/run-tests.py src/ForceSignal.Web/src/lib/nextStep.test.ts
python3 project/specs/run-tests.py tests/ForceSignal.Application.Tests/InMemoryMatchServiceStartTests.cs
```

- A `src/ForceSignal.Web/...` path runs `npm test -- <paths>` in the web project: `tsc --noEmit`, then
  `eslint .` over the whole web project, then `vitest run <paths>`. A type or lint error anywhere in the
  web project fails the run, including in your own file. Allow ~50 s.
- A `tests/<Project>/...` path runs `dotnet test tests/<Project>` for the whole project (it cannot select
  by file): Application.Tests about 15 s plus build, Api.Tests about 45 s plus build. Allow 2 to 4 min.
  Build output is inside the worktree. Use `--filter`-style narrowing only by passing a smaller project.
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

**.NET**
- Application tests build a service directly: `new InMemoryMatchService(_ => 6)` (a constant die) or
  `new InMemoryMatchService(null, store, loadPersisted: true)`. `TestRules.Invented` is the invented
  rules profile (pass as `Rules:` to `CreateMatchRequest`). The long setup in
  `InMemoryMatchServiceBattleOverTests.cs` (`Ready()`, lines 22-40) is the template for a two-player
  table with a ship each.
- A participant is "online" when `service.SetParticipantConnection(matchId, token, true)` has been called.
- Endpoint tests use `WebApplicationFactory<Program>` with `UseEnvironment("Development")`;
  `tests/ForceSignal.Api.Tests/RulesProfileEndpointTests.cs` is the template, and
  `FireRefusalPushTests.cs` (constructor, lines 31-50) shows swapping in your own `InMemoryMatchService`
  through `ConfigureTestServices` so the test can drive it directly. JSON options:
  `new JsonSerializerOptions(JsonSerializerDefaults.Web)`; enums travel as names. The participant
  token goes in the body for the routes that take a request record, and in `X-Participant-Token` for
  routes that take none.
- A **contract test** serialises the new or changed record with the API's JSON options and asserts the
  property names and shapes a client reads (camelCase names, enum names, optional fields present).
  An **endpoint test** sends the HTTP request and asserts status code, body and the refusal sentence.
- Test classes are `public sealed class`; one `[Fact]` per numbered test.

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
