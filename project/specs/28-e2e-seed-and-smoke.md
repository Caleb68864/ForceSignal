# Spec 28 - Keep the Playwright seed and the two-player smoke script in step with the new flow (follow-up to 1.3, 1.10, 0.4, 1.11)

Task: L28
Depends: 17, 20, 23
Verify: src/ForceSignal.Web/src/lib/nextStep.test.ts
Requires: src/ForceSignal.Web/e2e-ground/setupDoors.spec.ts

## Goal

After specs 04 to 08 and 17 to 23, readiness no longer starts a battle, reveal is automatic and movement resolves by itself. Two helpers that drive a real
browser were written for the old flow and would now stall: `e2e-ground/fullThrustSeed.ts` (seeds a match "in order entry" by posting ready twice) and
`scripts/two-player-smoke.py` (clicks Ready, Reveal and Advance Turn). Update them, and add one two-phone spec that walks the new setup doors.

**None of this can be run by the runner or by you.** The Playwright tests need a running API, the Vite dev server and a Chromium (README, "What can and cannot run here"). The
only machine check on your work is `tsc` and `eslint` through the Verify command. The report must say plainly that nothing here was run, and list what a person must run.

## Read

- `src/ForceSignal.Web/e2e-ground/fullThrustSeed.ts` (all of it), `fullThrustLayout.spec.ts`, `twoDevices.spec.ts`, `phoneLayout.spec.ts` (how specs and viewports are set up),
  `src/ForceSignal.Web/playwright.ground.config.ts` (ports, env).
- `scripts/two-player-smoke.py` (all of it: the ready, reveal and advance steps and the `watch` helper).
- README of this queue: worked examples 1 to 9 and 6 (reopen).
- `main.tsx` button texts as built by specs 17, 20, 23: `Ready`, `Not ready`, `Start battle`, `Back to Setup`, `Lock Fleet Orders`, `Resume Plotting`.

## Allowed files

- `src/ForceSignal.Web/e2e-ground/fullThrustSeed.ts` (edit)
- `scripts/two-player-smoke.py` (edit)
- `src/ForceSignal.Web/e2e-ground/setupDoors.spec.ts` (new)
- `project/specs/reports/28.md`

Must not change: any other spec file, any `src/` file other than `e2e-ground`, the Playwright configs.

## Behaviour

1. `fullThrustSeed.ts`: after the two ready posts (only when `options.ready !== false`), the host starts the battle:
   `POST ${apiBase}/api/matches/${host.matchId}/start` with body `{ participantToken: host.participantToken }` through the same `json(...)` helper. Update the doc comment on
   `openSeededMatch` (it now says "ready and started"). Seeds with `ready: false` are unchanged.
2. `scripts/two-player-smoke.py`: after both press Ready the host presses **Start battle** (accept the confirm dialog with `page.once("dialog", lambda d: d.accept())` before the click);
   remove the explicit "Reveal Fleet Orders" clicks and instead wait (with the script's existing wait helper and its timeout style) for the phase to become Firing on both pages; remove the host's
   "Advance Turn" click that moved the ships; keep the one that closes firing, which either player can now press. Keep the script's printing and exit-code style. Update its module docstring's description of the flow.
3. `setupDoors.spec.ts`: one spec, "two phones walk the setup doors", using the structure of `twoDevices.spec.ts` (two contexts at 390x844). Steps: seed with `openSeededMatch(host, request, { ready: false })`;
   open the guest through the room code on a second page (Join Match: the join now looks the room up first); both add nothing further (ships are seeded); the guest presses Ready, then Not ready, then Ready;
   the host presses Ready: assert the host sees **Start battle** and the guest does not; the host presses Start battle (accept the dialog): assert both pages show order entry (`Order entry` in the banner heading);
   the host sees **Back to Setup**; the host presses it (accept): both pages show `Fleet setup` and both Ready buttons are back; ready again, start again.
   Assert at each step that the primary action is inside the viewport (`boundingBox`, `y + height <= 844`) without scrolling (use the banner's button, which is sticky). It ends there: locking and the rest are
   covered by the smoke script.
4. Do not add a dependency or change `playwright.ground.config.ts`.

## Checks (no numbered runtime tests; the runner can only lint)

1. `python3 -m py_compile scripts/two-player-smoke.py` passes (run it yourself; this is the one thing here you can run; remove any `__pycache__` it leaves).
2. The Verify command (`tsc` and `eslint` over the whole web project, then `nextStep.test.ts`) passes, so the new spec and the seed are type-clean and lint-clean.
3. In the report, list: each changed line group, the exact commands a person runs after the queue
   (`cd src/ForceSignal.Web && CHROMIUM_PATH=<chromium> npx playwright test -c playwright.ground.config.ts e2e-ground/setupDoors.spec.ts e2e-ground/fullThrustLayout.spec.ts`
   and `python3 scripts/two-player-smoke.py` against a dev pair), and "not run" for every one.

## Acceptance

- The three files are edited or created as described; the py_compile and Verify commands pass.
- The report says nothing in this spec was run in a browser.

## Not to do

Do not claim a browser result. Do not edit other e2e specs (a person re-runs them and files what breaks). No new dependency.
