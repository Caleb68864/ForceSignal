# Spec 112 - Remove CSS that no longer matches anything

Task: L112
Depends: 111
Verify: src/ForceSignal.Web/src/styleDeadRules.test.ts src/ForceSignal.Web/src/cssClassesUsed.test.ts src/ForceSignal.Web/src/components/AppHeader.test.tsx src/ForceSignal.Web/src/components/ActionBar.test.tsx
Requires: src/ForceSignal.Web/src/cssClassesUsed.test.ts

## Goal

Phases 3 to 5 and spec 111 left rules in the stylesheets for markup that no longer exists (`.battle-over`, `.battle-over h3`, `.battle-over-sides` in `style.css` are known; the old workspace's `.ship-card`, `.ship-grid`, `.columns` and friends are likely). Remove every rule whose class selectors match nothing, checking each one with grep first, and add a guard so dead classes do not creep back.

## Read

- `src/ForceSignal.Web/src/style.css` (about 3,800 lines) and every other `*.css` under `src/` (`find src -name '*.css'`).
- `src/ForceSignal.Web/src/styleDeadRules.test.ts` (existing guard of the same kind; keep its two tests).
- `src/ForceSignal.Web/index.html` (class names can appear there).

## Allowed files

- Every `*.css` file under `src/ForceSignal.Web/src/` (delete rules only; never add a rule, never change a value)
- `src/ForceSignal.Web/src/styleDeadRules.test.ts` (add tests; keep the two existing)
- `src/ForceSignal.Web/src/cssClassesUsed.test.ts` (new)
- `project/specs/reports/112.md`

Must not change: any `.ts` or `.tsx` source other than the two test files named, `index.html`, `public/`.

## Method (do it in this order)

1. **List candidates with a throwaway script**, written outside the repo (`/tmp/css-audit-112.mjs`, not committed, not listed in Files). It reads each CSS file, extracts every class token from every selector (`\.[A-Za-z_][\w-]*`; ignore ones inside `url(...)`, `@keyframes` names, custom properties and attribute selectors), and for each token reports whether it occurs as a whole word in any non-test file under `src/` (`.ts`, `.tsx`) or in `index.html`. Test files (`*.test.ts`, `*.test.tsx`) and the CSS files themselves do not count as use.
2. **Check each candidate by grep before removing it.** For a token with no whole-word hit, also look for a dynamic form: build the prefix up to its last `-` (for example `tone-attention` gives `tone-`) and grep the sources for that prefix followed by `${` or a string concatenation, and for the token inside a longer `className={...}` expression. A token built dynamically stays. Also keep any token that `e2e/` or `e2e-ground/` selects by (`grep -r` there), and every token that some `.tsx` uses in `aria-` or `data-` attribute selectors in a CSS rule you keep. Keep state-only classes added with `classList` in code (grep `classList`).
3. **A rule is removed only if every class token in its selector list is dead.** In a comma list, drop just the dead selectors and keep the rest. Remove an `@media` block only when it becomes empty. Keep a rule that has element, id, attribute or pseudo selectors with no class if you cannot prove it dead; `body`, `html`, `:root` and `@font-face` are never touched.
4. Remove the section comments that described only removed rules; keep the others.
5. List in the report, per file, the removed selectors and the grep that proved each group dead (one line per group is enough), and the CSS line counts before and after.

## Behaviour

No visual change anywhere. Do not reorder rules, rename classes, merge rules or change a value (the cascade between kept rules must be identical).

## Tests

In `styleDeadRules.test.ts` add:
1. `test_03_battle_over_rules_are_gone` (`style.css` does not match `/\.battle-over\b/`)

In the new `cssClassesUsed.test.ts` (node environment; read files with the same `node:fs` access used in `styleDeadRules.test.ts`; it needs a recursive listing, so use `readdirSync` from the same builtin):
2. `test_04_every_css_class_token_is_used_by_a_source_file_or_listed_as_dynamic` walks every `*.css` under `src/`, extracts class tokens as in step 1, and asserts each one occurs as a whole word in some non-test `.ts`/`.tsx` file or `index.html`, or is covered by an entry of a `dynamicPrefixes` array defined at the top of the test with a one-line comment saying which code builds it. The array holds only the prefixes step 2 found (for example the `tone-` family). The failure message names the token and the file.
3. `test_05_the_dynamic_prefix_list_has_no_unused_entry` (each entry still matches at least one CSS token, so the list shrinks with the CSS).

## Acceptance

Tests 03 to 05 pass; the two old tests pass; every Verify file passes; the full web suite still passes (the runner runs it); no `.ts`, `.tsx`, `index.html` change except the two test files; the report has the removal list with proofs.

## Not to do

No new CSS, no value changes, no class renames. Do not delete a rule you could not prove dead; list it under "Found and left" instead.
