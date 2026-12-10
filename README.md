# ReadySet

Adaptive four-day powerlifting program for one lifter. Vanilla HTML/CSS/JS, no dependencies.
Program logic is explained in [PROGRAM_GUIDE.md](PROGRAM_GUIDE.md).

## Using it on an iPhone

**The app (installable, works offline):** https://jeremiahsalamat.github.io/readyset/

Open that link in Safari, then Share → *Add to Home Screen*. It installs as a standalone app with
the barbell icon, works with no connection, and keeps your data in the phone's storage, which is
the only copy. *Save backup file* in Settings whenever you like and keep the files somewhere safe,
such as Files or iCloud Drive.

**Backup copy:** the same app is also published as a private claude.ai artifact
(https://claude.ai/artifact/3nBmAmwFdemozpSyvjyNCB). It stores data in your Claude account instead
of on the phone and needs claude.ai to be up. The two copies do not share data; a backup pastes
into either.

## Artifact

- Published app: https://jeremiahsalamat.github.io/readyset/ (GitHub Pages, `docs/` on `main`). Page file:
  `docs/index.html`, published with `docs/sw.js`, `docs/manifest.webmanifest`, `docs/version.txt` and `docs/icon-*.png`.
- claude.ai copy: "ReadySet", https://claude.ai/artifact/3nBmAmwFdemozpSyvjyNCB, page file `readyset.html`, published
  with `icon-180.png`. Republished on 2026-12-10 with build `bb06c5f65332` (the same build as `docs/`); its title carried
  the name's older spelling until then. The publisher takes a complete HTML document, so the page is wrapped first:
  `python dev/artifact_page.py <a file in this folder>`, publish that file as `index.html`, then delete it.
  Audit 19 suspected this copy had drawn a blank page since 2026-10-26 (the frame guard); the guard lets the claude.ai
  host through, and whether the copy now draws and saves is still to be confirmed by opening it signed in. "Save backup
  file" does nothing there (the viewer allows no downloads); "Copy backup" is the way out of that copy.

## Status

- 2026-12-10: all six test suites pass (70,188 / 350 / 1,290 / 1,290 / 64 / 155); page 401,029 B, gzip 115,937 B
  (budget 450 KB / 135 KB); build `bb06c5f65332`, on GitHub Pages and on the claude.ai copy.
- Refinement pass of 2026-12-10 (no audit report; tests named A20, an independent review of the diff, a mutation run).
  On the session screen: warm-ups left unticked no longer hold the next-set marker or keep a finished exercise open
  (they fold once a work set is ticked), and the header counts down the minutes left. Times learn your pace ("~71 at
  your pace" on Today, from four timed sessions on). The check-in's result opens at its top. History's rows are two
  tidy lines. Today's This week card names its counts once. The post screen shows the max saving will set, and Program
  shows each 1RM against the block's start. One training change, to accessories only: a stored weight now follows the
  block's rep range (`accForReps`; a new stored field, `acc.reps`), decided on a two-macro model of the accessory
  sets because the simulator does not model them: sessions four or more reps from failure fell from 10-15% to none
  for weights of 60 lb and up. The main-lift progression was re-checked over four simulated macros for four lifter
  types and left as it is (fatigue level, maxes tracking true strength and set counts all settle).
- Audit 19 (2026-12-09, report `AUDIT_REPORT_2026-12-09.md`, priority: logic refinement, progression, fatigue
  management, UI) ran 3 cycles and ended at its cycle limit; the third cycle's one fix had no review. It fixed 53 of 55
  findings (five Medium: a missed opener now counts in the weekly review; a block start and an earned set respect the
  phase's set ceiling; a restart after 14+ days keeps a remembered lower set count; History's chart scale ignores
  easy-only sessions; the readiness line averages the program's week) and applied 19 changes, among them: fewer reps
  when plates round a set up to near failure, no extra rest minute on deload and light days, an unanswered deload
  suggestion read as Push on, "Last time" and the reason for a trimmed day on the session screen, the day's estimates
  on the post screen, deload, easy and test weeks marked on the charts.
- Audit 18 (2026-12-08, report `AUDIT_REPORT_2026-12-08.md`, priority: logic and optimization checks) ran 2 cycles
  and ended when its review found nothing left to fix. It fixed 20 findings (one Medium: 49 engine rules no test could
  fail, now covered by 136 fuzz checks) and applied 2 changes (a faster icon build, a faster `sw_budget.js`). No
  training rule changed.
- Audit 17 (2026-12-04, report `AUDIT_REPORT_2026-12-04.md`) ran 2 cycles and ended when its review found
  nothing left to fix. It fixed 33 findings and applied 10 changes, among them one training rule: one week of readiness
  averaging under 48 (was 40) now suggests a deload.
- Still open: audit 17's Low C1P7-02 (after a mid-week Deload now, the resumed week's dots draw the days already done as
  still to come; cosmetic); audit 19's Low C3P1-01 (a session re-dated in History a week or more past a later session
  of its week draws that week as two readiness points; display only) and its suspected Medium C1P11-04 (the claude.ai
  copy may draw blank; guarded, unconfirmed). The undecided items from audit 16 are listed in its report, `AUDIT_REPORT_2026-11-25.md`.
- Waiting for the owner, from 2026-12-10: on the iPhone, the session header's minutes left and the folded warm-up row,
  the History rows, and the post screen's arrow; and opening the claude.ai copy to confirm it draws and saves.
- Waiting for the owner: from audit 19, on-phone checks of the new session-screen lines and of the style changes
  (dark-mode hints, "Drained" on one line, Reduce Motion), and republishing `readyset.html` to the claude.ai artifact to
  confirm it draws and saves; on-phone checks of audit 18 (RPE sheet and rest bar placement, one rest banner with the phone
  locked, Copy backup to Notes and Restore, the blank space above a session going on scroll) and of audit 17 (Restore/Cut
  notes; Today's report and This week readiness row; the new History charts and the Maxes table), plus the on-phone
  checklists of audits 14-16.

## Deploying an update

The site is served by GitHub Pages from the `docs/` folder on `main`. To ship a change:

```bash
python build.py
node tests/engine_fuzz.js && node tests/app_units.js && node tests/app_behaviour.js && BLUR_MODEL=W node tests/app_behaviour.js && node tests/sw_budget.js && node tests/static_checks.js
git status          # only intended files: never a backup file (readyset-backup-*.json) or scratch files
git add -A
git commit -m "describe the change"
git push
```

`build.py` checks the page (script hashes in the CSP, no attributed script tags, LF only, size
budget) before it writes anything, so a failed build leaves the last good files in place.
The built page leaves out the sources' full-line comments, indentation and blank lines (JS and
CSS; `src/` keeps them): about 18% of the page and a fifth of its gzip, and without it the page
would be over its 450 KB budget. Lines inside a template
literal or string are kept as written; a source the stripper cannot follow (an unclosed template,
a string continued with a backslash) stops the build with the file and line. A `/` right after `if (...)`,
`while (...)` or `for (...)` is read as a regex, as JavaScript reads it. The icons are drawn in about
a third of a second (the whole build takes about half a second).

Pages rebuilds in about a minute. The installed app checks `version.txt` every time it comes to
the front and reloads itself when a new build is there (immediately when idle; mid-session a bar
offers it, and it installs when the session ends or on a tap); all data lives in storage and survives the reload. Each build carries a
content hash of the page, worker, manifest and icons (`meta readyset-build`, `docs/version.txt`,
the service-worker cache name), so an unchanged build never triggers a reload. Never ask the owner to delete and re-add the icon: that
deletes the data.

If an update breaks the app, go back to the last good build:

```bash
git revert HEAD     # or: git revert <bad commit>
python build.py
node tests/engine_fuzz.js && node tests/app_units.js && node tests/app_behaviour.js && BLUR_MODEL=W node tests/app_behaviour.js && node tests/sw_budget.js && node tests/static_checks.js
git push
```

Pages serves the old build in about a minute. The build id is a content hash of its inputs, so a revert gives the earlier
id exactly; installed phones see a different id and reload to it at the next return, and the data stays in storage. Never
delete the icon to fix it: back up first, because deleting it deletes the data.

## Files

```
src/engine.js     training logic: blocks, sessions, readiness, weekly review, TM updates
src/sanitize.js   rebuilds every stored, pasted or synced state from a whitelist
src/appcore.js    the UI's testable parts: storage packing, backfill timestamps, typo check,
                  mid-session rebase, layoff tiers, the claude.ai copy's merge
src/app.js        UI: setup, today, session logger, post-session, cardio, program, history, settings
src/styles.css    design tokens and layout
src/body.html     page shell
build.py          assembles readyset.html (artifact) and docs/ (standalone PWA + icons)
readyset.html     artifact page (no html/head/body wrapper; dev/artifact_page.py adds one for publishing)
docs/index.html   standalone app; docs/sw.js (service worker), docs/manifest.webmanifest,
                  docs/version.txt (the build id phones check) and docs/icon-*.png are built too
tests/            engine_fuzz.js, app_units.js, app_behaviour.js, sw_budget.js, static_checks.js (see Tests)
dev/sim/          the training simulators; dev/reviews/ the review reports the rules came from
dev/mutate.js     mutation check of the lines changed since the last commit (see Tests)
dev/artifact_page.py  writes readyset.html as the complete document the claude.ai publisher takes (see Artifact)
```

Needs Python 3 for the build and Node 18 or newer for the tests and simulators (checked with Python
3.11 and 3.14 and Node 24); either Python builds the same files, because an icon whose pixels match
the committed file is kept byte for byte (with the icon files deleted, another Python's zlib writes
other bytes and so a new build id). Rebuild after editing anything in `src/`:

```bash
python build.py
```

Preview locally (a local, untracked `.claude/launch.json` entry can serve `docs/` on port 8765):

```bash
python -m http.server 8765 --directory docs
```

## Data and backups

On the phone everything is one JSON state object in the browser's storage (one key, sessions
inside it). The claude.ai copy keeps the state and one document per session in the Claude account.

**On an iPhone, the home-screen app has its own storage, separate from Safari. Deleting the icon
deletes the data.** Never delete or re-add the icon without a backup. Two backups exist:

- **Save backup file:** opens the share sheet (Files, Notes, AirDrop). Saving to iCloud Drive keeps
  the copy off the phone. Restore from the setup screen or Settings with the file picker.
- **Copy backup:** the same JSON on the clipboard, to paste into Notes and back.

Backups are the owner's decision; nothing nags. One optional Settings toggle offers a one-tap backup
card on Today after each completed session (dismissible). Settings shows the last backup and how many
sessions are newer than it. Each file is a complete,
dated snapshot (`readyset-backup-YYYY-MM-DD-HHMM.json`; iOS cannot overwrite a file from the share
sheet), so the newest holds everything; keep the last few anyway, in case a newer one was taken
after a mistake (an older backup restored, a bad edit). Files are written compactly
(about 2.5 KB per session) and the share sheet receives the file alone, so no stray text file is saved. *Start over*
erases everything and cannot be undone.

## Tests

```bash
node tests/engine_fuzz.js
node tests/app_units.js
node tests/app_behaviour.js
BLUR_MODEL=W node tests/app_behaviour.js
node tests/sw_budget.js
node tests/static_checks.js
```

Fuzzes the engine and the state sanitizer: random settings, maxes and program positions through
session generation (loads finite, at or above the bar, rounded to the plates; set and rep counts
sane), rep-max math properties, in-session correction caps, readiness ranges, a 240-session walk
through the state machine with random early deloads and easy weeks, degenerate review inputs, and
a hostile backup (prototype keys, markup in names, out-of-range values, unknown exercise ids), and
regression checks for every rule in the guide (openers, bonus-rep caps, earned sets, the stop
rule, calibration guards, the layoff and stall rules, the dial, the readiness triggers, each chronic
and acute deload signal, the test week and the calibration-off block-end rules, accessory double
progression, a test reading just over a max typed off the 2.5 lb grid never lowering it, a block re-read starting
from the same counts live calibration did, the simulator's lens M failing opener singles over capacity and each miss firing the fatigue stop, the minutes left of an open session against the estimate of every plan the engine builds, an accessory's weight converted between rep ranges: to the nearest step, never against the change, not in a deload, test or easy week, and the sanitizer keeping the range), and that the reviews never write to a logged session; that the time budget covers only the required work;
that the readiness trigger fires under 48 for one week and quotes its average rounded down; that the simulator runs a
declined deload's green days trimmed, as the app does; that each rule has a check that fails when the rule is broken (audit 16:
223 engine mutants, all but one caught, the one left a duplicate clamp; audit 17: 152 more over the review and
calibration code, 133 caught, the 19 left judged equivalent, a float or rep boundary, text only or marginal), with a fingerprint of the tuned tables (`RM`, `BLOCKS`, `MACRO`, `REST`, `TEST`, `TUNE`, the caps, `DAYS`) and of the exercise catalogue's load multipliers
so that changing a tuned value means updating it on purpose; and
that storage compaction is lossless (36 simulated weeks plus hand-made cases round-trip byte for
byte, in the new format and the old one). `app_units.js` covers `src/appcore.js`: the per-session
pack cache against an uncached pack, where a session logged after the fact lands among that date's
sessions, the typo check and number cleaning (1 or 2 reps typed on a set of ten or more is asked about), the mid-session rebase after a max or plate change,
the layoff rule's tiers, and the claude.ai copy's merge against a stubbed account store (a delete
that never landed stays deleted; Undo and a restore bring a session back; a call that never settles is given up), and that the sanitizer keeps
what the app writes (a missed set's 0 reps, sets not done, the session order, default-true settings
left off). `app_behaviour.js` runs the
real `src/app.js` with the engine, sanitizer and appcore in node, one vm context per window, on a small
fake DOM (the HTML the app draws, parsed; run it twice, as above: `BLUR_MODEL=W` makes every page send a change event when the app moves the focus off an edited field, as headless Edge does, and the iPhone may or may not, so a fix must pass under both), a localStorage shared by the windows (with the storage events
a browser sends between them) and one manual clock; it clicks the buttons the app drew and reads what it
stored: finishing a session and the week and block reviews, a session logged after the fact in a test
week and in a two-red week, edit, delete and Undo (an edit that moves a session out of the block re-reads it), two windows (a window that is behind never writes,
no account push from it, a save during an update download, a save made while the claude.ai copy waits
for the account, a window that changed nothing writes nothing while a repair made on load is still saved, a window reloaded onto another's save keeping a half-answered check-in), the typo check's "Fix it" and carried "Use",
focus into and out of the sheets, when a backup counts, the copy set aside after an error, the update
and save bars keeping the sets in place as they appear, the storage-full text (short, and about sets only with a session open), a delete saved without its Undo copy saying so, the first tick after a reload not packing the history again, History rows whose session id is a name such as "constructor" loading closed, the two-tap skip, the session buttons' labels (no two
alike) and the check-in's named answer groups, a value the typo check would question (typed the phone's way,
with no blur) neither saved nor used until a tick, leaving the field or any other tap asks, a tab or rest-bar touch
included, whether or not the phone sends a change event when the app leaves the field (never dropped
without a word, and the plates under it no longer describe another weight), while a sane typed value is still
saved as you type and is committed before another session button acts, so it carries to the later sets as on a desktop, "Earlier" and "Later" under a chart and "Remove sets" held under the finger (the chart
details keep their height while you step), the rest bar naming the next exercise after a fatigue stop, a cut
or a delete and this one again when cut sets come back, sets cut after a missed opener coming back as planned, and the taps it ignores on purpose just
after a tick opens the RPE sheet or a set is deleted; the row's own tick on a questioned value asking once and its answer still ticking the set, under
both blur models and after "Fix it"; and Start over, Deload now and Easy week (with their Undo), the layoff choice, a backup pasted in
Settings and the bike after lifting, each read back from storage; the session screen holding the tapped control still when
leaving a typed field adds a note and when a typo-check answer ticks the set, a sane weight typed before a touch on "+30s" or a tab
carrying to the later sets (the plan's own number typed over a corrected weight too), the rest bar after an exercise is skipped or swapped after a warm-up, sets restored on a max changed after a missed opener, a logged
session holding only what a reload keeps, the warm-up rows named for their exercise, and their fold near the page top held by a
spacer that goes unseen once scrolled past; around the sessions: the setup wizard
asking again for a number it would not keep, its "from a set" calculator refusing over 12 reps or an RPE outside 5-10, a stale Undo saying so, a jump back to a History row laying every row out for two frames, History naming deload, easy and test weeks, Program's week
plan matching Today, the week dots, past-session dates, the check-in's answers and red-day choice, edits, cancels and deletes and
what they do to accessories, and the Settings fields, each read back from storage; and the app shell: an update taken back
before it installs losing its bar while a waiting one still installs once when idle, the rest timer across a hidden spell, a
reload, midnight, +30s, Done, the last set and an hour, the screen kept awake once per session, and card folds that survive
unreadable values, the keyboard focus staying on a button that redraws the screen (and two buttons worked from the
keyboard in a row both acting, Tab staying inside an open sheet), a refused save stored once the copy set aside is removed, and the frame guard letting only
the claude.ai copy through; and the backup size Settings quotes matching the real backup (an edit of an older session included),
and the boot's pack of the stored data waiting for the first frame while a hide or a tap before it still saves exactly as
before; and the data paths: what a backup leaves out, its kind, file name and the count since it, the log's 200 lines, the restore
question (both sides, the older, empty and same-day warnings, Cancel), a chosen file or pasted text up to 20 MB, the account copy (a boot in step
and a hide after a push send nothing, a restore sends every session, a delete reaches it, a write that never settles given up after 8 s so the later ones still go), the recovery card (unreadable bytes kept,
Start over after a boot error setting the data aside, Copy), a #history address, the one-time re-read, setup reloading onto a
program its first read missed, accessories on full and light days, the easy-week and stall reports, an edited bike time and the
chart details; and the Peak block: no correction over the plan, a max changed mid-test moving the test's lines without a
re-aim or a cut, the test week's end setting the maxes and queuing the easy week, which moves no max and hands over to Build,
a top single typed under the bar offering Fix it, and a weight then its reps typed within the save pause both kept when the
page closes; and the buttons and field handlers: what each stores or draws at once, and that none runs on into the next
(folds, warm-ups, Undo delete, the finish and post screens, the bike's guards, setup, Push on, the dismissals, the dial's log,
plates, days, a bike ride removed, a big max, Copy and Save backup, the data set aside, Edit, a refused edit, Delete's Keep, a past
session, a tab touch lifted elsewhere); and the session and view rules the mutation map left open: Peak off unless ticked in
setup, the 55 lb plate, a calculator weight kept on screen, no deload card in a light week or with none suggested, a red day
in an easy week run as planned, one red day after a green one not counted as two, a past session dated today, a Monday's bike
ride in the week's total, an Undo saved by an older build keeping the older log, the rest after an exercise's last set naming
the next one with sets left, Undo delete keeping carried weights on their set, Restore, a delete, its Undo and an untick never
cutting sets while a stop waits for the next tick (an untick of the set a stop was read from bringing the cut sets back), the
main rest and backup offer changed in Settings, and Program's folded macro card naming an easy week; and what audit 17
added: the notes under an exercise naming what cut or moved its sets (a miss, a set still over target, the floor, or a
cut you made), Today's report above the next plan on the day of its session with only the newest session's max lines on
top and its fatigue and earned lines coloured, the This week card's readiness average (rounded down), Program's week plan
in a light or pushed-on week, and History's 1RM step line, a week of only easy sets left out of the trend and the
readiness line joining the weekly averages; and the gaps a mutation run over app.js found in audit 18: a cleared or
deleted weight letting go of the sets it carried to, a weight kept on the check not asked about again on them, "Use" naming
the corrected weight it stores, a deload week's check-in text, a half-answered check-in refused, a block's end clearing a
deload suggestion, the week dots counting only this week's sessions and a past session dated outside the allowed days
refused; and those `dev/mutate.js` found in audit 19: card titles as second-level headings, a red check-in's other
choice while a deload suggestion waits, an easy week previewed as planned, the chart scale's four steps, the weekly
readiness dots, the shaded weeks and a session dot's size; the last value's label on a chart beside a ring on its edge,
and a week started again after a layoff drawn as two points on the readiness chart (a week carried on after one
stays one point); and the refinements of 2026-12-10 (tests named A20): warm-ups left unticked folding into one row once a
work set is ticked, with the next-set marker on the work sets and the finished exercise folding, the minutes left in the
session header (a ticked set and the warm-ups it passed coming off, "optional left", none in a past session), the pace
line on Today (four timed sessions, the 4-minute threshold, the 0.75-1.5 limits, nothing learned from sessions logged
after the fact), the check-in's result opening at its top, This week's caption and Program's line of each 1RM against
the block's start, the post screen's arrow to the max saving will set, equal to what saving then stores (and absent
with calibration off or for a session from before the last max reset), and an accessory's weight stored with its rep
range, converted and explained in a block with another range, and kept by an edit and a reload. A run that stops inside a
test (a promise that never settles) fails, and so does one that ends with a rejection nobody handled or whose `ONLY=`
names no test.
`node dev/mutate.js` asks whether a test holds each line changed since the last commit in `src/app.js`,
`src/appcore.js` and `src/sanitize.js`: on a copy of `src/` in the system's temp folder it puts the old lines back, or
turns over a condition of a new line, and runs `app_behaviour.js` (both models) and `app_units.js` on the copy (both take
a project root as their argument). It lists the mutants no test failed on, writes nothing in the project, and takes
about 3 minutes for 130 mutants.
`sw_budget.js` runs the built `docs/sw.js` (so build first)
with stubbed caches and network: a return never waits on the network, offline, updates, fonts, the
captive-portal guard (and a page cut off before its end), an install that fails part-way leaving no
page, other origins and non-GET requests left alone, the page request skipping the HTTP cache (the install's
requests too), a file or a page the cache lacks coming from the network, and
one rest banner per deadline (a cancel, also one landing while the worker checks for a visible page,
a restarted worker and an update mid-rest, the fired mark on disk, two 'due' messages at once while the
disk is slow, the page on screen, a replaced worker, the 5 s limit, a tap on the banner focusing the open
app), with only ReadySet's own caches deleted on an update. The rest-banner checks run side by side, so
the file takes about 5 s.
`static_checks.js` (also after a build) compiles every script, source and built (`app_behaviour.js` runs
only the source `app.js`, so a syntax error in a built script would otherwise ship a blank app), compares each
built script's syntax tree with its source's (Node's own parser, behind `--expose-internals`; skipped with a
note where it is missing) and the built style's rules with the source's, so stripping comments cannot change
what runs, runs the stripper itself on hard cases (a regex after `if (...)`, a `/*/` line; Python needed,
skipped with a note without it), checks that every inline script of the built page has its hash in the
page's CSP and that every file the worker, the manifest and the page name is built, and guards the layout rules behind the rest bar and RPE sheet
(nothing placed with `position: fixed`; the rest bar sits on the dock above the tab bar; overlays
inside `#app`; a page left panned is put back; no text under 11 px; the check-in scales and the rest bar fitting a
narrow phone at large text; History's rows skipping their layout off screen,
laid out in full for a jump to a row), the display name ReadySet in the sources and the
built files, and the identifiers installed phones depend on (storage keys, cache names, the build
meta tag, the manifest's install fields), read from the code with its comments left out, so a name kept only in a comment does not count.

The training rules were tuned with the simulators in `dev/sim/`: `sim2.js` fits the calibration
against a hidden true max (with the older wiring: no fatigue stop, no caps on the in-session correction, so it
is kept for reference like `sim4.js`); `sim3.js` is a fitness-fatigue model of four lifter types (normal,
fragile, robust, noisy) that scores a rule change by true strength gained at equal or lower
fatigue, never by the app's own numbers; `sim4.js` is the earlier fitness-fatigue model, kept for
reference (`node dev/sim/sim4.js src/engine.js normal app`). Run sim3 with

```bash
node dev/sim/run3.js fragile baseline 36 7
```

(profile, lens, weeks, seed). The lens is `legacy` (or `baseline`, the old sim3), `A` (the app's
wiring), `B` (A plus realistic rating noise and structural gain) or `F` (B plus load-based
stimulus); judge a change under both B and F, over several seeds. In A, B and F a set misses reps
only when the lifter's real effort passes failure; rating noise above 10 is a set rated 10 (the
legacy lens keeps the old rule), and no set ever ends with 0 reps, so no single is ever missed.
Lens `M` is B plus sets that fail outright: a load that leaves no rep at all (for a single, a
real effort a rep or more past failure) is a 0-rep set, read as the app reads one, and its line
adds the count (`fails`). Use it for rules built on misses (the opener's fatigue stop, the floor,
test-week misses); F with misses is `Object.assign(lens.F(p), { fails: true })`. The lifters it
models rarely get there: in 36-week runs it fails nothing, so a trial of a miss rule also has to
put loads past capacity (the fuzz types the maxes 30% high before an opener week). `sim3.run()` takes `preload` and
`patch` hooks for variants, and `dev/sim/variants.js` holds the older named variants (`jt2like`, the
high-volume program that buried the owner, is the yardstick) for scripts that call `applyVariant`. The three review reports the rules came from are in `dev/reviews/`.

## Security

- No server, no sign-up (the claude.ai copy uses your Claude account), no analytics, no third-party scripts. Network use: Google Fonts for type
  (cached by the service worker for offline use), nothing else.
- Every state object from outside the running page (storage, a pasted or chosen backup)
  is rebuilt through `src/sanitize.js`: whitelisted fields, typed and clamped values, enumerations
  coerced, unknown exercise ids and prototype keys dropped. Rendering escapes all text.
- `docs/index.html` carries a Content Security Policy that allows only the page's own scripts by
  hash, so injected markup cannot execute, and no network calls except to its own origin and fonts.
- The service worker stores only the app page (and only a page carrying the build tag, so a
  captive portal's page is never kept), the manifest and icons, the Google Fonts files and the
  rest-timer deadline. Other origins are never cached or answered by it, and an update deletes only
  ReadySet's own old caches.
- If the saved data ever fails to load, the app shows a recovery card (copy the stored data,
  start over) instead of a dead page.
- Known limits: `username.github.io` is one origin for every GitHub Pages project under that
  account, so do not host other projects there (they would share this app's storage); a meta
  CSP cannot stop framing, so the app blanks itself when framed (except as the claude.ai copy, which
  its host frames and which alone is given the account store).

## Parameters

Training rules (`src/engine.js`; change only with the simulator, see Tests):
- `TUNE.readiness`: green 50, yellow 35. `TUNE.trim.load` 0.975 (a trimmed day's load).
- `TUNE.correction`: in-session ceiling 1.025 (1.0 in Peak and on light days), floor 0.85; the fatigue stop fires on a miss or a later set 2+ over target.
- `TUNE.sessionCapMin` 75 (minutes of required work). `TUNE.calibrate`: calibration reads sets at RPE 6.5 and over.
- `TUNE.deload`: two reds in a week; readiness under 50 for two weeks, or one week under 48 (`readinessVeryLow`, audit 17),
  from week 2 of a block. `TUNE.dial`: volume dial -2..+2, automatic rises off (`autoMax` 0).
- Weekly set caps `CAPS_BY_BLOCK`: Build squat 14 / bench 18 / deadlift 10, Strength 12/16/9, Peak 8/12/6.
- `BLOCKS`, `MACRO` (22-week sequence), `REST`, `TEST`, `DAYS`: tables in the same file, pinned by the fuzz fingerprint.
- Accessory weights between rep ranges (`accForReps`): a rep is worth 1/30 of the weight at zero reps; the result is the
  nearest step (5 lb, or the dumbbell step), a tie going down.

Settings (defaults set in `src/sanitize.js`, changed in the app's Settings):
- Bar 45 lb; plates 45, 35, 25, 10, 5, 2.5; Training Max 90% of the max; days Mon, Tue, Thu, Fri.
- Rest 180 s main lifts, 120 s secondaries, 90 s accessories; bike 40 min at 110 W.
- Calibration on, warm-up sets on, Peak block off unless ticked, rest notifications and the backup card off.

Times on screen (`pace()` and `previewTime()` in `src/app.js`; display only, no rule reads them): your pace is the
median of the last 8 timed sessions' duration over the plan's estimate of what was done, used from 4 sessions on and held
to 0.75-1.5; Today says "at your pace" when that moves the required minutes by 4 or more. The minutes left in a session
are `minutesLeft()` in `src/engine.js` times that pace.

Build (`build.py`): page budget 450 KB, gzip 135 KB; the build refuses a page over either.

## Changing the program

- Block schemes (sets, reps, % of Training Max per week, the opener, per-lift overrides) are the
  `BLOCKS` table in `src/engine.js`; the 22-week sequence and variation sets are `MACRO`.
- Weekly set ceilings per phase are `CAPS_BY_BLOCK`. The four-day layout is `DAYS`. Exercises and
  swap lists are `EX` and `SWAPS`.
- Every threshold (readiness bands, correction caps and the stop rule, calibration guards, deload
  triggers, the dial, the session time budget) is in `TUNE`; `applyTune(name)` holds the presets
  the simulator sweeps. The weekly review scoring is `weeklyReview`; the layoff and stall rules
  are `layoffAdjust` and `stallCheck`.
