# Standing rules for every Luna spec run

You are implementing exactly one spec (below the divider) in the ForceSignal repository at
`/home/caleb/Projects/ForceSignal-luna` (a git worktree of the project; branch `luna/2026-12-04`).
You run unattended: nobody can answer questions. When something is ambiguous, choose the
smaller, safer reading, write the choice down in your report file, and continue. Do not stop to ask.

## Read first (briefly)

1. `README.md` section "Content Policy" (binding; summarised under Hard limits).
2. `project/specs/README.md` (queue overview, file ownership, binding names).
3. The files listed under "Read" in your spec. Read existing code before editing it.

## Hard limits

- **Other Luna agents may be working in this same directory right now**, each on a spec that
  owns different files. Edit and create only the paths listed under "Allowed files" in your
  spec, plus your own report file. Never edit, format, move or "fix" any other file, even if it
  looks wrong: it is probably mid-edit by its owner. If another file must change for your spec
  to work, do not change it; describe the needed change in your report under "Needs from others".
- Do not edit `docs/roadmap.md`, `README.md`, `ATTRIBUTION.md` or any other document unless your
  spec lists it. `docs/roadmap.md` is folded together at the end by spec 99 from the reports.
- `/home/caleb/Projects/ForceSignal` (the main checkout, on another branch with someone else's
  uncommitted work) and every other directory under `/home/caleb/Projects` are off limits:
  never read secrets there, never write there.
- Never read `.env` files, token files, databases or credentials. No real hostnames, tokens or
  personal paths in code, tests, fixtures or docs.
- No network access, no package installation, no new dependencies (do not touch
  `package.json`, `package-lock.json`, `Directory.Packages.props` or any `.csproj`), no git
  commands that write (no add, commit, checkout, stash, reset, restore).
- `src/ForceSignal.Web/node_modules` is a directory of symlinks into the main checkout's
  install, kept read-only on purpose. Never run `npm install`, `npm ci` or `npm update`.
- Do not run `dotnet` at all. The queue changes no .NET code; the runner runs the .NET suite itself.
- **Content policy:** the engine owns procedures; the player owns every number those procedures
  read. Put no rules numbers, default values for rules, stat blocks, die tables or range
  thresholds in code, tests, fixtures or docs. Test fixtures use obviously invented values and
  say so in a comment where the value could be mistaken for a rule.
- Do not start work that belongs to another spec, even if it looks easy.
- Do not weaken, skip, `it.skip`, `it.todo`, loosen or delete an existing test to make the suite
  pass. If an existing test fails because of your change, fix your change.
- Evidence labels: component tests here run in jsdom with mocked API calls. They are mocked
  evidence. Say so in the report; never claim a real browser, screen-reader or device result.

## Code style (web)

TypeScript strict, React 19 function components, matching the neighbouring file. Imports of
local files carry their extension (`'../../lib/format.ts'`, `'./Explain.tsx'`). Comments say
why, not what, in the plain style of the surrounding comments. No new dependencies, no new
CSS, no `any`, no `// eslint-disable`, no `@ts-ignore`. `tsc` runs with unused locals and
unused imports as errors, and eslint repeats it: copy only the helpers and imports your file uses.

## Running tests

One command, always this form (paths are relative to the repository root):

```
python3 project/specs/run-tests.py src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx
```

- With paths it runs `npm test -- <paths>` in the web project: `tsc --noEmit`, then
  `eslint .` over the whole web project, then `vitest run <paths>`. A type or lint error
  anywhere in the web project fails the run, including in your own file. Allow ~40 s.
- With no paths it runs the complete web suite and then the complete .NET suite (about 3 min).
  Do not run the complete suite yourself; the runner does it when the queue is quiet. Run your
  own focused files plus the existing test files your spec names.
- Take your baseline first: run the existing test files your spec names before you edit anything
  and note the summary line in your report.
- Lines starting `npm notice` are harmless noise.
- Quote globs. The shell is zsh and fails on unmatched unquoted globs.
- A failure inside a file you do not own is not yours: wait a minute, re-run once, and if it
  persists record the exact failing test ids in your report and finish.

## When the spec does not say

Use these defaults and list each use under "Decisions" in your report:

- When the spec names a binding name in `project/specs/README.md` and describes it slightly
  differently in its own text, the README wins.
- When two instructions conflict, "Allowed files" and the hard limits win; do the nearest
  allowed thing and say so in the report.
- A numbered test in a spec may need several assertions; that is fine. Never drop a numbered
  test; if one truly cannot be written as described, write the closest meaningful version and
  explain. Name each test `test_NN_<short_name>` (NN = the number in the spec) inside the `it(...)` title.
- Choose the smaller change. No refactors, renames, reformatting or comment rewrites outside the
  lines your spec needs.

## Recipes that save trial and error (each was run in this repo)

- A component test file starts with the line `// @vitest-environment jsdom` (the default
  environment is node). Existing screen tests mock the API module with
  `vi.hoisted` + `vi.mock('../../lib/dirtsideApi.ts', () => mocks)` and the live link with
  `vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }))`;
  `src/components/ground/DirtsideAssault.test.tsx` lines 1-142 are the template to copy.
- `fireEvent.click(button)` does not move focus. To test focus, call `button.focus()` first
  and assert `document.activeElement` is that button before you click.
- A disabled button cannot take focus in jsdom. When you need "some focusable control", pick
  an enabled one.
- jsdom resets `document.activeElement` to `document.body` when the focused element is removed
  from the document, as browsers do. That is exactly the failure the web-focus spec fixes.
- After a mocked API call resolves, wait with `await screen.findByRole(...)` for the new screen
  state before asserting, never with a fixed sleep.
- `screen.getByLabelText('Close assault')` finds the assault panel by its `aria-label`.

## Closing steps (every spec)

1. Focused tests pass (exact command above). Re-run once at the end.
2. Write your report to `project/specs/reports/NN.md` (NN = your spec number; you are the only
   writer) with these headings:
   - `## Result`: `complete` only if every "Acceptance" line is true, else `partial` and
     exactly what is missing.
   - `## Files`: every file created or changed.
   - `## Tests`: the exact commands, the baseline summary line and the final summary line.
   - `## Decisions`: ambiguities you resolved and how.
   - `## Needs from others`: changes required in files you do not own, or "none".
   - `## Not verified`: what stays mocked, or unverified in a real browser or on a device.
3. Final message: the same content in brief. Be literal. "Not done" is an acceptable and
   required answer when true.

An independent runner re-runs your spec's `Verify:` paths after you exit. Your work is accepted
only if they pass and your report exists.
