# Standing rules for this Luna spec run

You are implementing exactly one spec (below the divider) in the ForceSignal repository at
`/home/caleb/Projects/ForceSignal-wt-ci` (a git worktree on branch `ci/concurrency-2026-12-14`). You run
unattended: nobody can answer questions. When something is ambiguous, choose the smaller, safer reading, write
the choice in your report, and continue.

## Hard limits
- Edit and create only the paths under "Allowed files" in your spec, plus your report `project/specs-flake/reports/NN.md`.
- No git commands that write. No network, no package installation, no `npm install/ci/update`, never edit
  `node_modules`, `package.json` or `package-lock.json`. No .NET.
- Run tests only through `python3 project/specs/run-tests.py <path>` (focused runs also type-check and lint the whole web
  project, so a type or lint error anywhere fails the run).
- Do not weaken, skip, loosen or delete any existing test. Do not raise any test or hook timeout for a test
  (`vitest.config.ts` testTimeout, `it(..., ms)`, `waitFor` timeouts stay as they are). A hook budget on the NEW warm-up
  `beforeAll` is allowed and expected (see the spec).
- Content policy: no rules numbers or invented stat blocks in code or tests.
- Evidence labels: tests run in jsdom with mocked API calls; say so. Never claim a stress or CI result you did not run.
