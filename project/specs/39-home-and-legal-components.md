# Spec 39 - The Home screen and the one-line legal notice (work package 2.5, components; decision D6)

Task: L39
Depends: 34
Verify: src/ForceSignal.Web/src/components/HomeScreen.test.tsx src/ForceSignal.Web/src/components/LegalNotice.test.tsx src/ForceSignal.Web/src/components/UnitIcon.test.ts src/ForceSignal.Web/src/components/contentPolicy.render.test.tsx
Requires: src/ForceSignal.Web/src/components/HomeScreen.tsx src/ForceSignal.Web/src/components/LegalNotice.tsx src/ForceSignal.Web/src/components/HomeScreen.css src/ForceSignal.Web/src/components/LegalNotice.css src/ForceSignal.Web/src/components/HomeScreen.test.tsx src/ForceSignal.Web/src/components/LegalNotice.test.tsx

## Goal

Home is where a device starts: the games it has played, two separate doors (Start a new game, Join with a room code), the backup tools, and the legal notice. The notice, by the
owner's decision D6, shows **one line on every visit** with a "Details" disclosure that holds today's full text, the artwork credit and the `data-icon-status` marker.
This spec builds both components. Spec 43 mounts them; until then nothing imports them.

## Read

- `project/specs/README.md`: "The shell, in one page" (Home) and the binding block for `HomeScreen` and `LegalNotice` (props are binding).
- `src/ForceSignal.Web/src/main.tsx` lines ~1676 to 1708 (`<section className="legal-notice" ...>`): **today's full text, both comment blocks about the credit, the `icon-credit` paragraph, its
  `data-icon-status="shipped-not-shown"` attribute and the Rules link.** Copy all of it verbatim into `LegalNotice.tsx` (the comments too), changing only the structure described below.
- `src/ForceSignal.Web/src/components/UnitIcon.test.ts` lines ~100 to 140 (`unitIconCreditIsTrue`: it reads the notice's source text) and the `importersOf` helper near the top.
- `src/ForceSignal.Web/src/lib/recentGames.ts` (spec 34): `RecentGame`, `describeRecent`. `src/ForceSignal.Web/src/components/ActionBar.tsx` (spec 35) exports `NoticeTone`; if it does not exist yet,
  wait one minute and look again; if it still does not, define the tone union `'success' | 'error' | 'info'` locally and say so in the report.
- `src/ForceSignal.Web/src/main.tsx` lines ~1737 to 1773: the current start screen's backup buttons (`Export Last Device Backup`, `Restore Match From Backup`).

## Allowed files

- `src/ForceSignal.Web/src/components/LegalNotice.tsx`, `LegalNotice.css`, `LegalNotice.test.tsx` (new)
- `src/ForceSignal.Web/src/components/HomeScreen.tsx`, `HomeScreen.css`, `HomeScreen.test.tsx` (new)
- `src/ForceSignal.Web/src/components/UnitIcon.test.ts` (edit: **one line**, see below)
- `project/specs/reports/39.md`

Must not change: `main.tsx` (the old notice stays there until spec 43), `style.css`, any other file.

## Behaviour

**LegalNotice** (no props):

```
<section className="legal-notice legal-notice-collapsed" aria-label="Unofficial companion notice">
  <p className="legal-line"><strong>Unofficial companion</strong> · not affiliated with Ground Zero Games.</p>
  <details className="legal-details">
    <summary>Details</summary>
    ...today's two paragraphs, the comment blocks, the icon-credit paragraph with data-icon-status, and the Rules link...
  </details>
</section>
```

The details element is closed by default on every render (no stored "seen" flag, no `open` attribute). The one-line text must contain `Unofficial companion` and `Ground Zero Games`. All of today's text is inside the `<details>`:
both "unofficial tabletop companion" paragraphs, the `p.icon-credit` paragraph with its attribute and the `<a href={officialRulesUrl}>Rules</a>` link (import `officialRulesUrl` from `../constants.ts`). `LegalNotice.css`: the line and
the `Details` summary share one row (flex, wrap off), muted colour, small text; the summary is a 44 px-tall tap target; open details lay the text out below.

**UnitIcon.test.ts, one line.** `unitIconCreditIsTrue` reads the notice from `sources['../main.tsx']`. The notice now lives in `LegalNotice.tsx`, so change that one lookup to `sources['../components/LegalNotice.tsx']` (the glob keys are relative to
the test file's folder's parent; confirm the exact key by printing `Object.keys(sources)` once in a scratch run, or by the existing `importersOf` usage). Change nothing else in the file: its three assertions on the text (`Unofficial companion`,
`data-icon-status=`, the four artists, the licence link) must pass unmodified, and the "reached the subject" test stays as it is. Say in the report that this one line moved because the notice moved.

**HomeScreen**:

- `<section className="home" aria-label="Home">`.
- Recent games: `<section aria-label="Recent games"><h2>Recent games</h2>`; with none: `<p className="home-empty">No games on this device yet.</p>`. Otherwise a `<ul>`; each `<li>` shows `describeRecent(game, now)`'s title (strong) and detail (small),
  an `Open` button (`aria-label={`Open ${title}`}`, calls `onOpenRecent(game)`, disabled while `busy`) and a `Forget` ghost button (`aria-label={`Forget ${title}`}`, calls `onForgetRecent(game)`). A `key` of `system:key`.
- `<button type="button" className="home-primary" onClick={onNewGame}>Start a new game</button>` and `<button type="button" className="ghost" onClick={onJoin}>Join with a room code</button>`.
- `<details className="home-more"><summary>More</summary>` holding `Export Last Device Backup` (calls `onExportBackup`) and `Restore Match From Backup` (calls `onRestoreBackup`), both `ghost` buttons. (The hidden file input stays in `App`.)
- `message`, when it has text: `<p className={`auth-status ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>`.
- Last, `<LegalNotice />`.
- `HomeScreen.css`: single column, `max-width: 560px`, centred; list rows are cards (`var(--panel)`, `var(--line)` border), 56 px minimum height, the `Open` button is a primary-looking 44 px target; `.home-primary` is full width.

## Tests

`HomeScreen.test.tsx` (jsdom; titles `test_NN_...`), 8:

1. `test_01_no_recent_games_says_so`
2. `test_02_each_recent_game_shows_its_title_and_detail`: two games, fixed `now`; text from `describeRecent`.
3. `test_03_open_and_forget_call_back_with_that_game`
4. `test_04_start_and_join_are_two_separate_buttons`
5. `test_05_the_backup_tools_are_under_more_and_call_back`
6. `test_06_a_message_renders_as_an_alert_or_a_status_by_tone`
7. `test_07_busy_disables_open`
8. `test_08_the_legal_notice_is_on_home`

`LegalNotice.test.tsx` (jsdom), 4:

9. `test_09_the_notice_is_one_line_with_a_closed_details_disclosure`: the line text is visible; `details` has no `open` attribute; `summary` text is `Details`.
10. `test_10_the_full_text_the_credit_and_the_marker_are_inside_the_details`: `details` contains `not affiliated with, endorsed by, or sponsored by Ground Zero Games`, `Lorc`, `Delapouite`, `Skoll`, `sbed`, a `p.icon-credit[data-icon-status="shipped-not-shown"]`, and the Rules link with the `officialRulesUrl` href.
11. `test_11_it_is_closed_again_on_every_mount`: open it, unmount, render again -> closed.
12. `test_12_the_credit_links_open_in_a_new_tab_safely`: `target="_blank"` with `rel` containing `noreferrer`.

## Acceptance

Tests 01 to 12 exist and pass; the four Verify files all pass; `tsc`, `eslint` clean; the diff to `UnitIcon.test.ts` is the one lookup line; `main.tsx` untouched.
