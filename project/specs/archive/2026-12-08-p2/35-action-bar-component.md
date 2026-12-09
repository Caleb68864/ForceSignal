# Spec 35 - The action bar component (work package 2.4, component)

Task: L35
Depends: none
Verify: src/ForceSignal.Web/src/components/ActionBar.test.tsx src/ForceSignal.Web/src/components/NextStepBanner.test.tsx
Requires: src/ForceSignal.Web/src/components/ActionBar.tsx src/ForceSignal.Web/src/components/ActionBar.css src/ForceSignal.Web/src/components/ActionBar.test.tsx

## Goal

`NextStepBanner` becomes the bottom action bar: the same markup, class names and roles (existing tests and the Playwright specs look for
them), generalised so the ground views can use it too, with the last notice shown as a **toast above the bar** instead of inside its height.
This spec adds the new component beside the old one. Nothing is swapped yet (specs 41 and 44 do that), and `NextStepBanner.tsx` stays untouched.

## Read

- `project/specs/README.md`: "The shell, in one page" (Action bar) and the binding block "`components/ActionBar.tsx`". The prop names, types and markup there are binding.
- `src/ForceSignal.Web/src/components/NextStepBanner.tsx` and `NextStepBanner.test.tsx` (all): copy the behaviour, the effect that dismisses a non-error notice, and the always-mounted
  notice element.
- `src/ForceSignal.Web/src/lib/useStickyClearance.ts` (the bar must still call it so `--sticky-clearance` is set).
- `src/ForceSignal.Web/src/style.css`: the `.next-step` rules (search `The next-step banner`, about line 3212) and the `@media (max-width: 720px)` block after it. Do not edit them.
  Your stylesheet must win over them at the same specificity: write selectors as `.next-step.action-bar`.
- `src/ForceSignal.Web/e2e-ground/stickyCover.spec.ts` for what the Playwright suite expects of `.next-step`.

## Allowed files

- `src/ForceSignal.Web/src/components/ActionBar.tsx`, `ActionBar.css`, `ActionBar.test.tsx` (new)
- `project/specs/reports/35.md`

Must not change: `NextStepBanner.tsx` or its test, `style.css`, any other file.

## Behaviour

1. Export `NoticeTone`, `Notice`, `ActionBarAction`, `ActionBar` as in the README. The root is
   `<section ref={bar} className={yourMove ? 'next-step action-bar your-move' : 'next-step action-bar'} data-testid="next-step" aria-label="What to do next">`.
2. The guide `div.next-step-guide` renders only when `heading` or `you` is non-empty. Inside, in this order: `span.label` (heading), `strong` (you), `span.next-step-waiting` (waiting),
   then the action `button.next-step-action` (`type="button"`, disabled and onClick from the action), then the secondary `button.ghost.next-step-action`, then
   `small.command-blocker` with `hint` when set. The hint renders when `hint` is non-empty whether or not an action exists.
3. The notice element is always mounted, `<div className={'next-step-notice ' + tone} role={tone === 'error' ? 'alert' : 'status'}>`. With text it holds a `<span>` and, **only when `onDismiss` is given**, a
   `<button className="ghost" type="button" aria-label="Dismiss message" onClick={onDismiss}>×</button>` (the ground views pass none, and their tests read the notice's text as exactly the message). When `notice` is omitted use an empty notice (text `''`, tone `'info'`).
   A notice that is not an error calls `onDismiss` after 8000 ms (the same effect as the banner; clear the timer on change and unmount); with no `onDismiss`, do nothing.
4. `ActionBar.css`, imported by the component:
   - `.next-step.action-bar { position: fixed; left: 0; right: 0; top: auto; bottom: 0; margin: 0; z-index: 30; padding: 8px 12px calc(8px + env(safe-area-inset-bottom)); border-width: 1px 0 0; }` at every width.
   - The guide stays compact on a 390 px phone: the `strong` and the waiting text are clamped to two lines each (`display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden`),
     buttons have `min-height: 44px`, and the bar's total height must stay at or below 120 px for a heading, one two-line sentence, a primary and a secondary button. (A browser measures this later; write the
     CSS to that target.)
   - The notice is positioned **above** the bar and does not add to its height: `.next-step.action-bar .next-step-notice { position: absolute; left: 8px; right: 8px; bottom: calc(100% + 8px); box-shadow: 0 6px 18px rgba(0,0,0,.45); background: var(--panel-2); }`
     with the same tone border colours as `style.css` (`.success` green, `.error` red). `.next-step-notice:empty` stays hidden.
   - The page makes room for the bar at every width: `.shell:has(.action-bar) { padding-bottom: calc(var(--sticky-clearance, 96px) + 16px); }`.
   - `.command-blocker` in the bar uses the muted colour and `0.78rem`.
   - `@media print { .next-step.action-bar { display: none !important; } }` (Print Cards must not print the bar).

## Tests (10), `ActionBar.test.tsx` (jsdom; titles `test_NN_...`)

1. `test_01_refusal_is_exposed_as_an_alert` and 2. `test_02_status_is_exposed_as_a_status`: the two `NextStepBanner` tests, ported (props renamed).
3. `test_03_heading_you_and_waiting_render_in_order`
4. `test_04_the_primary_action_calls_back_and_respects_disabled`
5. `test_05_a_secondary_action_renders_after_the_primary_as_a_ghost_button`
6. `test_06_a_hint_renders_in_a_command_blocker_element`
7. `test_07_your_move_sets_the_class_and_the_test_id_and_label_are_kept`: `.next-step.action-bar.your-move`, `data-testid="next-step"`, `aria-label="What to do next"`.
8. `test_08_a_success_notice_dismisses_itself_after_eight_seconds_and_an_error_does_not`: `vi.useFakeTimers()`.
9. `test_09_the_dismiss_button_calls_on_dismiss_and_is_absent_without_a_handler`
10. `test_10_the_notice_is_inside_the_bar_section_so_existing_lookups_still_find_it`: `screen.getByRole('status').closest('[aria-label="What to do next"]')` is not null.

## Acceptance

Tests 01 to 10 and the existing `NextStepBanner.test.tsx` pass; `tsc`, `eslint` clean; the CSS file exists and is imported.
