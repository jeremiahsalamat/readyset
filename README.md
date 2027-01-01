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
  with `icon-180.png`. Republished on 2027-01-01 with build `115d735b228c` (the same build as `docs/`). The publisher takes a complete HTML document, so the page is wrapped first:
  `python dev/artifact_page.py <a file in this folder>`, publish that file as `index.html`, then delete it.
  Audit 19 suspected this copy had drawn a blank page since 2026-10-26 (the frame guard); the guard lets the claude.ai
  host through, and whether the copy now draws and saves is still to be confirmed by opening it signed in. "Save backup
  file" does nothing there (the viewer allows no downloads); "Copy backup" is the way out of that copy.

## Status

- 2027-01-01: all six test suites pass (70,499 / 353 / 1,660 / 1,660 / 64 / 158); page 429,588 B, gzip about 120,800 B
  (budget 450 KB / 135 KB: about 30 KB is left); build `115d735b228c`, committed and pushed on 2027-01-01 at the owner's request: on
  GitHub Pages and on the claude.ai copy.
- Changes of 2027-01-01 (owner's request: up to five cycles of checks and bug fixes, only what is sound and true; no audit report; three
  reviewers by agent, one each for the engine, the session screen, and Program / History / Settings, then a fresh one for the whole diff
  and again for the fixes to its findings; every finding reproduced before it was fixed; tests named TW and UN in the app suite, CY1 to CY5
  in the engine suite, run against the old code, where they fail). No setting or threshold changed, and one set table, the last item:
  - **Typed weights.** With one weight typed on set 1 and another on set 2, sets 3 and 4 follow set 2 (they stayed at set 1's, and an
    accessory's first session stored that number for next time). Sets the fatigue stop took off come back at the weight typed for them
    when its reading is corrected (a set ticked a rep short and then rated 8 brought them back at the plan's, or lower).
  - **Undo.** It puts the maxes back exactly as they were, also in a block with sessions an older version read (the re-read under today's
    rules moved them without a word: 347.5 to 340 in one case); it takes its own lines out of "Why things changed" when two edits end with
    the same line; and a delete made with a check-in half answered shows the Undo it promises.
  - **Time off answers the flags** (`layoffAdjust`): after 7 to 13 days off the week back asked for the deload the break had already been.
  - **Leaving a deficit around an easy week** (`setEnergy`): a day of the easy week that ends a macro counted as the next block trained in a
    deficit, which cleared the sets that block remembers (30 barbell sets in Build week 1, then 24 or 19).
  - **Volume dial at -2:** deloads and easy weeks had two sets of each accessory where the training weeks had one; now one.
  - Smaller: with calibration off a deload keeps the load cut of the weeks it relieves (it was 5 lb heavier); the stall report promises a
    set fewer only where there is one to take; a skipped test day stays in its test week on the volume card; the longest Eating line in
    the log is no longer cut off after a reload.
  - **A smaller page** (`build.py`): comments after code are left out too, as full-line ones were: 458,740 to 429,588 B, about a tenth less to
    download. The built scripts have the sources' syntax trees, as before.
  - Checked and sound: 25 kinds of lifter through the real app for up to 46 weeks (`dev/walk/persona.js`): rated honestly or on target the maxes follow true strength, a
    max typed 20% low or 15% high comes right, the plan comes back from the dial's floor within a macro; a harder rating, a missed set or a
    worse check-in earns more work only where the minutes one lift gives up go to another, or a set rated just over RPE 6 now counts as
    evidence (half a percent of cases, known); no stronger lifter gets a lighter bar (1.6 million plans); 1.9 million plans against the released
    engine (only the accessory sets above changed, none upward); 44 random-use runs; the four tabs, the check-in and the session screen at 402 px.
  - Left as they are: a set earned in the week back after 7 to 13 days off; clearing or deleting a typed set sends the later ones back to
    the plan; correcting the weight of a ticked set moves only the sets that carry its weight; rating only one set of a lift a session never raises its max (the guide's rule); aims shown on test lines after a Training
    Max change in mid-session.
  - **Sets of 6 for every pinned deadlift in Build** (`secondaryByEx`, the owner's choice the same day, a second build): a competition, paused
    or block-pull deadlift pinned as the second lift ran 8s where the guide says deadlifts use 5-6; it now has the deficit deadlift's table.
    Same sets and minutes, 5-7% more weight, about a fifth less total load, equal effort on the last set and never over its cap (22,656 plans);
    nothing else changed in 373,248 plans. Test CY6.
- Waiting for the owner, from 2027-01-01, on the iPhone: two different weights typed in one exercise, the second one ticked at once; a set
  ticked a rep short with a typed weight and then rated.
- 2026-12-30: all six test suites pass (70,485 / 353 / 1,613 / 1,613 / 64 / 156); page 458,740 B, gzip about 134,400 B
  (budget 450 KB / 135 KB: about 1 KB is left); build `9dcf41aa90ce`, committed and pushed on 2026-12-30 on the owner's go-ahead: on GitHub Pages and on the
  claude.ai copy.
- Changes of 2026-12-30 (owner's request: up to five cycles of bug fixing and optimizing, no new features; no audit report; two
  independent reviewers by agent, each also reviewing the fixes to its findings; every finding reproduced before it was fixed; tests named OT
  and ER in the engine suite, OT and AR in the app suite, run against the old code, where they fail). No setting or threshold changed:
  - **An opener rated on target no longer lightens the triples** (`asPlanned` in `liftCorrection`): its target was shown as 8 where the chart
    said 7.5, and half a point on a single is nearly 2% of a max, so 28% of on-target openers took a plate step off. A set done as
    planned and rated on its target now counts as exactly the plan, and the opener shows the chart's RPE for its weight.
  - **A red day or a deload never asks for more reps in all than the day it lightens.** With the plan already at two sets an exercise (dial -2, or
    a deficit at dial -1) no set comes off, and the light day was 32 reps where the good day was 30.
  - Smaller rules: a deficit left on day 1 of Build week 1 comes back in even steps (19, 22, 27, 32 sets, was 19, 27); at the dial's floor low
    readiness no longer uses up the step the Training Max needed; a lift flagged twice stays marked for the stall rule after an early deload;
    an accessory weight between the steps (12.5 lb) no longer jumps to 15 in the next block.
  - **Accessory weights after an edit or delete in History** follow what the log then says (`reAccessories`); one set in Settings during a session is
    used for the sets left and no longer lost on saving (`rebaseAccessory`).
  - Session screen: a field you leave shows what was kept (6.5 reps are 7, a cleared weight is the plan's); the line naming the reps that earn
    weight and the next set's grey reps follow at once; no "adds weight" on a bodyweight exercise; a deload shows its planned rep range; the light
    day has no note about a weight it does not use; swapping an exercise ends its typo check.
  - Also: a pinned bar position follows "Your squat"; a restore on a new install leaves rest alerts off until they are allowed; what a rating does is said
    as it is in light and test weeks; the accessories' earned set reads "+1 set each"; two small alignments.
  - **Check for updates** says when the build was made as well as which it is ("build 9dcf41a from Dec 30, 2026"), at the owner's request.
  - Checked and sound: random use of every control and field, Undo, reload, block replay, previews and post-screen arrows (about 150 walks);
    1.9 million planned sessions against the released engine (only the changes above, none asking for more work); the simulator over 24 seeds,
    both ways of modelling strength (gain and fatigue equal); overflow at 320 to 402 px, contrast in both themes, speed at 640 sessions (every tab under 21 ms).
  - Tried and not kept: letting the deadlift's earned set wait for the RDL's written one in Build A (no measurable effect).
  - Left open: deleting a Strength week 3 session can leave an accessory's next weight 5 lb lower (rounding between rep ranges).
- Waiting for the owner, from 2026-12-30, on the iPhone: a weight or reps field cleared or typed and then left; Strength week 3's opener rated on its target.
- 2026-12-23: all six test suites passed (70,469 / 353 / 1,545 / 1,545 / 64 / 155); page 454,613 B, gzip about 133,400 B
  (budget 450 KB / 135 KB, so little room is left); build `b4214e4cc2e6`, committed and pushed on 2026-12-23 on the owner's go-ahead: on GitHub Pages and on the claude.ai copy.
- Changes of 2026-12-23 (owner's request: every part of the app, the programming logic above all, for better progress and fatigue
  management, then a second run on the engine alone; no audit report; six independent reviews by agent, every finding reproduced
  before it was fixed; tests named SOSO, CLAMP, FLOOR, LOW, RESTART, SKIP, PLUS, DELOAD, WB and SS in the engine suite, SKIP, BEST
  and AF in the app suite; the new tests were run against the old code and fail there):
  - **A so-so day asked for more work than a good one.** Since 2026-12-21 the lighter load of a trimmed day, a pushed-on week or the
    week back after time off passed the last-set cap with the rep back on: Build week 4 was 8% more barbell work on a so-so day and
    13% more in the "5% lighter" week. Such a day now takes its reps from the same day at full load.
  - **Build's effort climbs evenly** (`TUNE.sustain.capByWeek`): last sets at RPE 7, 8, 8.5, 9; it was 7, 9, 8.5, 9.
  - **A deload can be skipped, by choice** (`TUNE.fresh`, `deloadOffer`, `skipDeload`): five weeks in nineteen are light whether or
    not there is fatigue. Today offers it only with readiness 60+, maxes held, three clean blocks behind and no deficit.
  - **The Strength deload keeps its load** (50% of the sets at 85%, was 70% / 70%).
  - **Readings.** Once a hard first set has brought the weight down, a later set on its own target no longer lowers it again.
    Easy sets are read one rep harder than rated, not all as 6.5, so a max entered too low climbs back. Without a missed rep a max
    cannot fall more than 10% under the best of the last five block starts (`lifts.*.starts`). The late-block credit no longer blocks a drop.
  - **Weekly review and blocks.** No set is earned in a week whose sets lowered that lift's max. The first week after a long break
    corrects the max without counting as fatigue. A block with more than a day a week skipped gives no volume back. A deficit left
    inside an easy week is eased out of too. Easy week 1 sets no longer lead to a cut where on-target ones hold.
  - **Calibration off:** the block-end estimate is a mean, not the best set of dozens (very hard sessions in 95 simulated weeks: 79 to 22).
  - **App:** best sets card in History and "New best" after lifting; "Last time" shows the same day's exercise, not the lighter bench of
    the day before; the note left on that day comes back; numbers typed in Settings are kept when the next tap is a chip or a
    checkbox; Program's week plan follows the way out of a deficit; and smaller fixes (AF tests).
  - **Simulated over 76 weeks against the released version** (32 seeds, both ways of modelling strength, effort rising inside a
    session): average lifter 7-9% more strength with every deload taken, 9-13% with the offers taken, and about half the days over the
    fatigue line; fast recoverer 6-7% and 19-27%; slow recoverer about 16% more strength from a small base (2.2 to 2.6 points, 1.2 to
    1.4) at 0.05 to 0.2 of a point more mean fatigue and up to 11% more days over the line. A model: read directions, not sizes.
  - **Tried and not kept** (simulated): taking the rep off only the last sets (three times the fatigue stops); a rep curve learned for each lifter
    (reads maxes better, no more strength); a top single every heavy week (neutral); a smaller late-block credit (fewer hard sets, but up
    to 9% less strength in one model for a lifter who rates on target); 25 other changes to sets, loads, triggers and caps, all within noise.
  - **Left open:** a dial set below zero by hand is still raised by a clean Build block; "run Build" chosen by hand at a macro's end
    drops the two easy weeks a stall asked for; switching Eating away and back the same day restarts its "since" date.
- Waiting for the owner, from 2026-12-23, on the iPhone: a number typed in Settings then a tap on a plate or a checkbox; the skip card when it first
  appears (three clean, fed blocks from now at the earliest); the best sets card at the phone's width.
- 2026-12-22: all six test suites pass (70,356 / 353 / 1,462 / 1,462 / 64 / 155); page 436,320 B, gzip about 127,800 B
  (budget 450 KB / 135 KB); build `1ea5119025b1`, committed and pushed on 2026-12-22 on the owner's
  go-ahead: on GitHub Pages and on the claude.ai copy.
- Changes of 2026-12-22 (owner's request: a rigorous check of the whole app, first the programming logic and the outlook
  for progression; no audit report; tests named ACC, ALW, PLT and AP; one review of the app's side and one of the diff,
  9 + 7 findings, all fixed; the new app tests were run against the old code and fail there):
  - **Accessories progress by the plan** (`TUNE.accessory`, `acc.goal`, `accTop`): every session was written at the bottom
    of the rep range and a tick logged just that, so doing what the plan said never earned weight (his log of 2026-12-18: every accessory set at 12). The planned reps now climb by one after a session done in full under RPE 9; the reps that earn weight are 15,
    more where 5 lb is a big jump (45 lb: 17). Model: `dev/sim/accessory.js`.
  - **Half the late-block credit in a deficit** (`TUNE.calibrate.allowanceDeficit`): ratings that only match the plan raised
    a max about 2% a block, in a cut too. In simulated deficits missed and near-failure sets fall by about two fifths;
    strength is equal in lens F and about 0.1 of a point lower in lens B (a fast recoverer up to half a point over 36 weeks).
    At maintenance nothing changes: every simulated run is identical to the build before.
  - The check-in waits for the layoff card's answer (started past it, the session ran at full loads and the offer was
    gone). An easy week put in by hand clears the fatigue window as an early deload does. Restore followed by a corrected
    typo no longer leaves the fatigue stop off. A max or Training Max raised mid-session takes reps and targets afresh for
    exercises not started. Sets that come back keep their bonus set and exact targets. With only large plates the load
    eases across a gap. Setting an accessory weight by hand ends the Undo that would have reverted it.
  - Display: this week's set counts follow a trimmed or light week; "since this block began" (`lifts.*.beganRM`) no longer
    restarts for all lifts when one max is set by hand; the post screen reads the day through the ratios saving will leave.
  - Ten further check cycles the same day (random-use walks of the real app and engine, each a different area; a finding
    counted only when reproduced). Fixed: **leaving a deficit in Build week 2** took all barbell sets from 19 to 29 in a
    week, the returned set landing with the plan's own step; the second lifts now wait until week 3 is over (`easeLength`,
    tests EASE; in simulation about 0.8 to 1.5 points less fatigue that week, equal strength). Removing every triple while the opener
    stayed threw an error; sets restored after an odd order of ticks could show two bonus sets; a changed max that rounds
    to the same bar weight left the old reps (all three from that day's own changes). A last independent review found six
    more, fixed with tests: a week off cut the second lifts' wait short; an easy week in Peak did not clear the fatigue
    window; with calibration off an easy week hid the block's earlier weeks from its max review (`program.blockSince`); the
    week 3 review promised a set week 4 cannot give; Program's folded header counted the full plan in a light week; and
    (older) tapping Deficit and back erased earned sets though nothing was trained in between. Clean: block replay, Undo, reload at any
    moment, test-week outcomes, layoffs from every position, settings changed mid-session, states from four older builds,
    damaged states, every preview and weekly count against what then ran, seven time zones.
  - Measured and left alone: easy sets as counter-evidence to a max drop (no effect in simulation); a harder rating that
    moves the next weight up a plate step (0.09% of cases: the set is trusted more, not read higher).
  - Tried and not kept: no late-block credit for a flagged lift (no measurable effect), none at all in a deficit (hardly
    fewer hard sets than half, for more strength given up).
- Waiting for the owner, from 2026-12-22, on the iPhone: an accessory's planned reps rising from one session to the next.
- 2026-12-21: all six test suites passed (70,305 / 353 / 1,404 / 1,404 / 64 / 155); page 427,645 B, gzip 124,372 B
  (budget 450 KB / 135 KB); build `3ff1a3323c47`, committed and pushed on 2026-12-21 on the owner's go-ahead: on GitHub Pages and on the
  claude.ai copy.
- Changes of 2026-12-21 (owner's request: a check of the programming logic, the RPE adjustments and how sustainable the
  prescribed sets are, with his backup of that day as the case; no audit report; tests named SUS and RAT; a literature
  check by a research agent, an independent review of the diff, simulator trials in `dev/sim/sustain.js`):
  - **What his log showed.** The overhead press was loaded at the table's 62% of his bench while his own sets read about
    56%, so it was an eight-rep max prescribed for three or four sets of eight, missed week after week, and no rule
    learned from it. And every set of an exercise carried the first set's RPE: Build weeks 3 and 4 opened at RPE 8.5 for
    four to six sets of eight, which puts the last sets at failure (the bench missed its fifth set of six planned on
    2026-12-15).
  - **Sets planned by their last set** (`TUNE.sustain`): effort is expected to rise half an RPE point a set at one weight
    (Refalo et al. 2023), each set has its own target, and the last set of every barbell exercise stays at RPE 9 or
    under, 8.5 in a deficit: reps come off first, then load. Build for a 337.5 squat is now 3x8, 4x8, 4x7, 4x6 at the same
    weights. Bonus reps sit on the last set. Readings take the expected rise back out, so a later set rated on its
    target no longer reads as a lower max; missed reps are read as they are. Peak, deload, easy and test weeks unchanged.
  - **Each variation's own ratio** (`TUNE.ratio`, `state.ratio`): a variation is loaded and read at the table's share times
    what the lifter's own sets show, learned after every session and read once from the existing log (his overhead
    press: 56% of bench, so 3x7 at 120 lb next, not 135 for eights). The Program tab's Exercise choices card lists them.
    This closes the "variation you are weaker at holds the max low" limit of 2026-12-15.
  - The rise is an allowance, never a credit: a later set rated no harder than the first is read as rated, so a lifter
    who rates every set the same (as the owner's log mostly does) is read exactly as before and gets no weight added.
    The independent review found that and six more, all fixed and tested (REV): the fatigue stop could no longer fire
    against a later set's higher target (a 9.5 now always counts); a bad day lowered a ratio and the max for the same
    reading (the ratio now gives back what the max took); ratios were seeded with calibration off; a Peak session got
    a rise when a set was removed; the post screen previewed a max change without the ratios; Undo left what a
    session taught a ratio.
  - Simulator, with effort made to rise inside a session (12 seeds, four lifter types, 36 weeks, new rules against the
    2026-12-15 engine): sets with missed reps down by four fifths or more (a half to two thirds for a lifter whose
    effort rises half again as fast as assumed, nine tenths with an overhead press 8% under the table), fatigue stops
    to about a third, sessions rated very hard about halved, strength gain equal under both lenses, mean fatigue equal
    or up to two tenths of a point lower. In the standard lenses, which have no rise at all, fatigue is equal or lower
    and gain equal in lens F, 0.17 points lower in lens B (reps trimmed for a rise that world does not have). Tried
    and not kept: a rise of 0.3 or 0.4 (more misses), a cap of 8.5 at maintenance (less fatigue, but a tenth less gain
    where nearness to failure counts), a deficit cap of 9 (the misses return) or 8 (nothing over 8.5 in lens B).
  - Simulator reference lines at maintenance (36 weeks, seed 7, lens B / F): normal +1.6/1.2/1.3 fat 4.3, +3.1/4.2/3.1
    fat 4.6; fragile +0.6/-0.6/0.3 fat 7.4, +1.4/1.0/1.2 fat 6.9; robust +3.0/3.6/3.4 fat 2.7, +4.4/6.2/4.3 fat 2.7;
    noisy +2.1/1.7/1.5 fat 3.8, +3.1/4.2/3.0 fat 4.0. One seed is noisy (the fragile lifter's days over the line swing
    by 30 between seeds); the 12-seed averages above are the comparison.
  - Not built, and why: learning each lifter's own set-to-set rise (ratings that copy the target shown, as the owner's
    mostly do, would hide it; missed reps already reach the max and the ratio).
- Waiting for the owner, from 2026-12-21, on the iPhone: the first session's targets rising set by set and
  the note under a lift whose reps were trimmed, the overhead press at its new weight, and the ratio line on Program
  (Exercise choices). Rate the last sets as they feel: a last set well over its target is what lowers a load.
- Earlier: 2026-12-15, all six test suites passed (70,269 / 350 / 1,372 / 1,372 / 64 / 155); page 415,726 B, gzip 120,800 B; build `7ae59db84790`, committed and pushed on 2026-12-15: on GitHub Pages and on the claude.ai
  copy.
- Changes of 2026-12-15 (owner's requests through the day; no audit report; tests named EB, VOL and R2; three
  independent reviews, 11 + 11 + 16 findings, the real ones fixed; simulator trials; two mutation runs over the
  interface lines, the second catching 117 of 160, the rest being lines of the removed bike step that do nothing put
  back alone, equivalents, or needing a real page layout, with the three real gaps given tests). In the order they were asked for:
  - **Eating** (Program tab): deficit, maintenance or surplus. A deficit takes one work set off every barbell exercise
    (never under two), runs no bonus reps or earned sets, adds nothing in the weekly review and keeps every load and
    accessory set; a block or macro with a deficit week teaches the remembered sets, the dial, the Training Max and the
    stall rule nothing. Maintenance is the plan as written. A surplus keeps the written sessions and the same pace;
    after a week with no fatigue signal an earned set need not wait for the plan's own step-up (within 20%), and
    accessories may earn their set in Strength too. Leaving a deficit trained in gives the set back in two steps
    (main lifts first, `program.easeBack`) and does not bring earned sets back mid-block.
  - **Pace, every condition** (changes to existing rules): no earned set lands in the week the plan itself adds one
    (`TUNE.review.stagger`); accessories earn their set from week 2's review on. With every week perfect, barbell sets
    rise at most 20% from one training week to the next inside a block (was 29%).
  - **History**: a new card, "Training volume, week by week": barbell load and working sets per week of the program,
    a four-week average of training weeks once eight are logged, tap a week for its table.
  - **Settings**: the footer is the Check for updates button alone (the build is named in its answer); the lines
    about mid-session returns and the screen, and the code that measured them, are gone.
  - **Cardio** is no part of the program: no bike step after lifting, no bike target, nothing planned. It is logged
    by hand in Settings (Cardio log); rides saved with older sessions stay.
  - **Adjustment logic** (from two scenario-by-scenario reviews): a set planned far from failure is read for a max
    only when rated 7.5+ or missed, and a light session lowers no max unless reps were missed (a light day rated 6.5
    used to take 5% off every max); max drops count toward "lowered twice" once a week per lift; a first set stopped
    short counts in full, and after an opener the first triple is no "first set"; the fatigue stop reads the set
    logged last; a set is earned only on the lift's own day done in full, and never in a review that asks for a
    deload; a deload taken early leaves one flag per lift and a block that is not clean; a removed working set
    counts as not done; several review lines and the in-session note and toast now say what happened.
  - Not changed, and why (each tried in the simulator and lost, or needs a bigger feature): banking an earned set
    that had to wait; softer responses to a single missed set; a per-lifter strength ratio for variations (a
    variation you are weaker at than the table assumes holds that lift's max a few percent low); a faster return of
    the volume dial after a cut (raise it by hand). These are in the guide's "Honest limits".
  - Simulator reference lines at maintenance (36 weeks, seed 7, lens B / F), which changed with the pace and
    calibration rules: normal +2.1/1.7/1.5 fat 4.4, +3.1/4.0/3.1 fat 5.0; fragile +0.1/-0.9/0.3 fat 6.7,
    +1.2/1.1/1.0 fat 6.7; robust +2.9/4.0/2.5 fat 2.8, +4.5/6.3/4.2 fat 3.0; noisy +1.8/2.5/1.1 fat 3.9,
    +3.1/4.4/3.1 fat 4.4. Averaged over 16 seeds the day's last bundle of changes is neutral there (within 0.06 points
    of gain and 0.09 of fatigue for every lifter type): it removes failure modes the simulated lifters rarely reach.
- Waiting for the owner, from 2026-12-15, on the iPhone: the Eating
  control and its note on Program, the This week row and the deficit note on Today, the volume card on History (tap a
  week, Earlier / Later, the table at the phone's width), Settings' foot, and a session saved straight from the
  rating screen.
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
The built page leaves out the sources' comments, indentation and blank lines (JS and
CSS; `src/` keeps them): about a quarter of the text and a third of its gzip, and without it the page
would be over its 450 KB budget. Lines inside a template
literal or string are kept as written; a source the stripper cannot follow (an unclosed template,
a string continued with a backslash) stops the build with the file and line. A `/` right after `if (...)`,
`while (...)` or `for (...)` is read as a regex, as JavaScript reads it. The icons are drawn in about
a third of a second (the whole build takes about half a second).

Pages rebuilds in about a minute. The installed app checks `version.txt` every time it comes to
the front and reloads itself when a new build is there (immediately when idle; mid-session a bar
offers it, and it installs when the session ends or on a tap); all data lives in storage and survives the reload. Each build carries a
content hash of the page, worker, manifest and icons (`meta readyset-build`, `docs/version.txt`,
the service-worker cache name), so an unchanged build never triggers a reload. Beside it stands the day that build was first made
(`meta readyset-built`, shown by Check for updates): it is no part of the hash, and a rebuild that gives the same id keeps it. Never ask the owner to delete and re-add the icon: that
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
src/app.js        UI: setup, today, session logger, post-session, program, history, settings
src/styles.css    design tokens and layout
src/body.html     page shell
build.py          assembles readyset.html (artifact) and docs/ (standalone PWA + icons)
readyset.html     artifact page (no html/head/body wrapper; dev/artifact_page.py adds one for publishing)
docs/index.html   standalone app; docs/sw.js (service worker), docs/manifest.webmanifest,
                  docs/version.txt (the build id phones check) and docs/icon-*.png are built too
tests/            engine_fuzz.js, app_units.js, app_behaviour.js, sw_budget.js, static_checks.js (see Tests)
dev/sim/          the training simulators (accessory.js: two engines side by side on the self-loaded exercises; sustain.js: two engines side by side with effort rising inside a
                  session); dev/reviews/ the review reports the rules came from
dev/walk/         random walkers over the real app (walk.js: a lifter's weeks; monkey.js: any control, the screen against a fresh redraw),
                  persona.js, lifters with one habit each (rates only the last set, trains three days, typed a max too high) for a macro or two, and
                  plandiff.js, every plan of two engines compared; usage in each file's head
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
from the same counts live calibration did, the simulator's lens M failing opener singles over capacity and each miss firing the fatigue stop, the minutes left of an open session against the estimate of every plan the engine builds, an accessory's weight converted between rep ranges: to the nearest step, never against the change, not in a deload, test or easy week, and the sanitizer keeping the range; the Eating setting (tests EB): maintenance and a surplus building the written session at every position, a deficit taking exactly one work set off each barbell exercise and nothing else, earned sets waiting out a deficit, the review holding in a deficit and climbing faster in a surplus, a block or macro with a deficit week teaching nothing, the sanitizer's fields and a deficit session never longer than the written one; the refinements of the two logic reviews (tests R2): sets planned far from failure and light days lowering no max, drops counted once a week, a stopped-short first set counted in full, the stop reading the set logged last, a set earned only on the lift's own day done in full and never in a review that asks for a deload, the add line's real count, an early deload's flags and clean mark, a removed accessory set, and the two-step way out of a deficit; the pace rules: an earned set waiting out the plan's own step-up, the surplus's allowance after a clean week and each fatigue signal that closes it, barbell sets rising at most 20% week to week over two macros of perfect weeks at maintenance and in a surplus, accessories earning from week 2's review on; and what holds when the setting changes around a block or a week: starting counts trimmed as fed, a layoff restart unmarked, no dial or Training Max step back from a deficit block, a week judged by what its sessions ran under), and that the reviews never write to a logged session; that the time budget covers only the required work;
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
Settings, each read back from storage; the session screen holding the tapped control still when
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
program its first read missed, accessories on full and light days, the easy-week and stall reports and the
chart details; and the Peak block: no correction over the plan, a max changed mid-test moving the test's lines without a
re-aim or a cut, the test week's end setting the maxes and queuing the easy week, which moves no max and hands over to Build,
a top single typed under the bar offering Fix it, and a weight then its reps typed within the save pause both kept when the
page closes; and the buttons and field handlers: what each stores or draws at once, and that none runs on into the next
(folds, warm-ups, Undo delete, the finish and post screens, setup, Push on, the dismissals, the dial's log,
plates, days, a logged ride removed, a big max, Copy and Save backup, the data set aside, Edit, a refused edit, Delete's Keep, a past
session, a tab touch lifted elsewhere); and the session and view rules the mutation map left open: Peak off unless ticked in
setup, the 55 lb plate, a calculator weight kept on screen, no deload card in a light week or with none suggested, a red day
in an easy week run as planned, one red day after a green one not counted as two, a past session dated today, a Monday's logged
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
range, converted and explained in a block with another range, and kept by an edit and a reload; and the Eating setting and the volume card (2026-12-15, tests named EB and VOL): the
control on Program stored with its date and a log line, the week plan, weekly sets, Today and History following it, a
change with a session open leaving that session alone, a week reviewed in a deficit holding every lift where the same
week at maintenance adds (the deadlift at once, the squat a week later, as the plan itself steps up), an exercise swapped in
an open session keeping the setting the session opened under, the way back from a deficit shown on Today, the in-session
note and toast after a cut is undone by a rating, "easier than planned" where the weight cannot rise, the first triple after
an opener ending the exercise, a removed accessory set holding the weight (tests R2), Settings ending with the update
button alone, a session saved from the rating screen with no bike step (and one an older build left on that step), and the volume card's weeks, totals, scales, picks and
comparisons (a week in progress, a week split by an early deload or started again after time off, days logged out of
order, a skipped day, a second easy week, a week partly in a deficit, eight whole weeks, an empty log). The volume charts
draw on a fake context of their own, so the older chart tests still count only the 1RM and readiness charts. A run that stops inside a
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

(profile, lens, weeks, seed). `sim3.run()` also takes `takeOffer: true`, a lifter who skips every deload the app offers to skip. The lens is `legacy` (or `baseline`, the old sim3), `A` (the app's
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
- `TUNE.calibrate.farPlan` 6.5 and `farRead` 7.5 (2026-12-15): a work set planned under RPE 6.5 is read for a max only
  when rated 7.5 or more, or missed. A light session lowers no max unless reps were missed.
- `TUNE.correction`: in-session ceiling 1.025 (1.0 in Peak and on light days), floor 0.85; the fatigue stop fires on a miss or a later set 2+ over target.
- `TUNE.sessionCapMin` 75 (minutes of required work). `TUNE.calibrate`: calibration reads sets at RPE 6.5 and over.
- `TUNE.deload`: two reds in a week; readiness under 50 for two weeks, or one week under 48 (`readinessVeryLow`, audit 17),
  from week 2 of a block. `TUNE.dial`: volume dial -2..+2, automatic rises off (`autoMax` 0).
- Weekly set caps `CAPS_BY_BLOCK`: Build squat 14 / bench 18 / deadlift 10, Strength 12/16/9, Peak 8/12/6.
- `BLOCKS`, `MACRO` (22-week sequence), `REST`, `TEST`, `DAYS`: tables in the same file, pinned by the fuzz fingerprint.
- Accessory weights between rep ranges (`accForReps`): a rep is worth 1/30 of the weight at zero reps; the result is the
  nearest step (5 lb, or the dumbbell step), a tie going down.
- `TUNE.energy` (the Eating setting, 2026-12-15): `deficitSets` -1 (work sets off every barbell exercise in a deficit, never
  under two), `deficitPlus` 0 (bonus reps in a deficit), `surplusWithStep` true and `surplusRise` 0.20 (in a surplus, after a
  week with no fatigue signal, an earned set need not wait for the plan's own step-up while next week's barbell sets stay
  within 20% of this week's), `surplusAccStrength` true (accessories may then earn their set in Strength too). Maintenance
  is the plan as written.
- `TUNE.sustain` (2026-12-21, sustainable sets): `rise` 0.5 (the RPE each further set at one weight is expected to cost),
  `shortRise` 0.1 more when the exercise's rest is under `shortRest` 150 s, times `lowRepsF` 0.75 for sets of `lowReps` 5 or
  fewer; `cap` 9 and `capDeficit` 8.5 (the highest RPE the LAST set of an exercise is planned at, to the half point);
  `capByWeek` (2026-12-23) a lower cap for some weeks: Build 9, 8, 8.5, 9, bonus reps included;
  `repsOff` 2 (reps that may come off the scheme to hold it, never under 3), then `loadFloor` 0.95 (load, 5% at most). Each
  work set stores its own `rpeTarget` and `rise`; readings take the rise back out, except on a set with missed reps. Bonus
  reps sit on the last set. Not applied in the Peak block or in deload, easy and test weeks.
- `TUNE.ratio` (2026-12-21, each variation's own ratio, `state.ratio[exercise] = { f, n, date, base }`; a variation is
  loaded and read at the catalog's multiplier times `f`): bounds `min` 0.80 and `max` 1.12; a reading under `downAt` 0.97
  of the ratio lowers it (at once for the overhead press and the RDL, half way for a close variation, `downMax` 0.95 a
  session), needing a set near failure, missed reps or a reading under `downSure` 0.95; a reading over `upAt` 1.02 raises
  it `smooth` 0.5 of the way, `upMax` 1.025 a session. Current values for the owner are in his own data, not here; the
  Program tab's Exercise choices card lists them.
- `TUNE.fresh` (2026-12-23, the deload that may be skipped): `ready` 60 (average readiness over the block's last two weeks), `checkins` 6,
  `held` 0.99 and `worst` 0.96 (the three maxes against the block's start, on average and the lowest), `cleanRun` 3 (clean, fed, trained
  blocks in a row before this one: `program.cleanRun`). The offer is `program.deloadOffer`; `program.straight` marks the block after a skipped one.
- Strength's first-half deload, `BLOCKS[1].deloadA`: `vol` 0.5, `int` 0.85 (2026-12-23; was 0.7 / 0.7).
- `TUNE.accessory` (2026-12-22): `range` 3 (reps from the bottom of the range to the ones that earn weight), `widest` 8 (the
  most, where a step is a big jump), `holdAt` 9 (a set rated this hard keeps the rep goal), `easeAt` 9.5 (takes one off).
- `TUNE.calibrate.allowance` 0.03 (late-block sets are read up to this much higher when a max may rise) and
  `allowanceDeficit` 0.015 (2026-12-22: the same in a deficit).
- `TUNE.review.stagger` true (2026-12-15, every eating condition): no earned set is added in the week the written plan
  itself adds a set to that lift (Build week 3); the lift can earn it at the next review. Accessories earn their set from week 2's review on, not week 1's.
  With every week perfect, barbell sets then rise at most 20% from one training week to the next inside a block.

Settings (defaults set in `src/sanitize.js`, changed in the app's Settings):
- Bar 45 lb; plates 45, 35, 25, 10, 5, 2.5; Training Max 90% of the max; days Mon, Tue, Thu, Fri.
- Rest 180 s main lifts, 120 s secondaries, 90 s accessories. Cardio is logged by hand (Settings, Cardio log); 110 W is
  the usual easy watts its kcal estimate uses. No session plans cardio, and there is no bike target any more.
- Calibration on, warm-up sets on, Peak block off unless ticked, rest notifications and the backup card off.
- Eating (`settings.energy`, changed on the Program tab, not in Settings): maintenance (stored blank), `deficit` or
  `surplus`, with the date it was set (`settings.energySince`). Each session built under a deficit or surplus is stamped
  with it (`energy`).

History's volume card (`volumeWeeks()` in `src/app.js`; display only): one point per week of the program (a new one when
the block, week number or kind of week changes, or the days start again); load is weight x reps of done working sets on
exercises loaded from a Training Max, sets are done working sets of every exercise; both scales run from 0 to a round
number about 8% over the highest week (`niceTop`); the comparisons use whole, finished training weeks only (not a week in
progress, nor one whose pass through the days was split or cut short).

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
- The deficit and surplus rules are `TUNE.energy`, read through `energyOf(state)` in `buildSession` (sets, bonus reps),
  `weeklyReview` (what a good week may add; the week is judged by what its sessions ran under, the next week by the
  setting as it stands) and `advanceDay` / `stallCheck` (what a block or macro run in a deficit teaches: nothing, to the
  remembered sets, the dial or the Training Max). A block's starting counts are trimmed as a fed week would run them
  (`fedView`). The reasoning and the studies are in the guide's "Eating" section; the pace rules are under "How fast the
  work may grow".
