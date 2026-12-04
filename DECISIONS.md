# DECISIONS

Why things are the way they are. Newest first. One line of context per
decision beats re-deriving it from git archaeology.

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-04 | A scrolling box that holds screen-reader-only labels is their positioning parent (position: relative), starting with the tracker grid | The labels are absolutely positioned; without a positioned scroll box they sat at the far right of the wide grid and stretched the whole page 640px sideways on a phone (found on the live walk, fixed the same hour) |
| 2026-12-04 | Module insights gains a Tracker mode: one row a learner, one column a module, cells Completed / % in progress / Not started / not enrolled, with an Excel-ready export (/dashboard/tracker.csv) | A provider asked for the module view "to look like a tracker", matching the spreadsheet they keep by hand |
| 2026-12-04 | Tracker columns run most finished first (ties A to Z), recomputed for the cohort on screen | The platform stores no module order, but in a sequence earlier modules have more finishers, so this reads as day 1, day 2... without asking anyone to configure it (UI law 6) |
| 2026-12-04 | Providers can move a learner between cohort groups from the learner profile (join first, then leave; confirm step; audited without naming the learner; 300 moves a scope a day; shipped OFF: KV ops:group-moves-on = "1" turns it on once a test account confirms leaving a group keeps course enrolments; ops:group-moves-off is the emergency stop) | Provider feedback asked to swap learners between groups without emailing lists in |
| 2026-12-04 | A group is a provider's to move learners in when it holds at least one of their learners and no other provider's; non-roster accounts (tutors) are ignored by the test; whole-school codes see every group with a learner in it | Lets providers manage their own intakes while making another provider's group impossible to touch; a brand-new empty group needs its first learner added on the platform |
| 2026-11-07 | Adopted standing docs (CONTEXT, UI, DECISIONS) and ticketed UI refinement | Following rory.ridgers' working system at the founder's request: small tickets, standing context, outcomes logged |
| 2026-11-07 | Ticket 01 DONE: Refresh button talks while it works and confirms with a tick | UI.md law 5: nothing a user triggers completes silently |
| 2026-11-07 | Ticket 02 DONE: cohort bar folds beyond 7 chips behind +N more | UI.md law 2 (Hick's): HQ had reached 29 simultaneous chips |
| 2026-11-07 | Ticket 03 DONE: Refresh data is the one solid-orange action per view | UI.md law 3: exactly one dominant control per screen |
| 2026-11-07 | Ticket 04 DONE: every empty state says the honest reason and what will change it | UI.md standing pattern; "No data" tells a provider nothing actionable |
| 2026-11-07 | Tickets 05 and 06 PASSED AS AUDIT: mobile nav is conventional and every target measured 44px at 390px width | UI.md laws 1 and 4 were already met; audits logged so nobody re-litigates them |
| 2026-11-07 | Ticket 07 PASSED AS AUDIT: every triggered action shows visible completion (verified live, both scopes) | UI.md law 5; evidence copy buttons show their tick chips |
| 2026-11-07 | Provider Refresh walks the roster via browser-driven steps (/dashboard/refresh/step), never a background chain | waitUntil work is cancelled ~30s after the response: a press refreshed 23 of 369 learners and quietly stopped, leaving module charts half-fresh |
| 2026-11-24 | Reflections gains a "By learner" section: a learner list from counts (byLearner), one learner's answers fetched only when opened | Founder asked to press a learner and read only their reflections; shipping every answer to the page to build a list would be 16,000+ rows |
| 2026-11-24 | Question titles pass through cleanQ before display (form-builder field label stripped, house dash rule applied); answers never do | Questions are our own copy so the copy law applies; a learner's words are evidence and stay exactly as typed |
| 2026-11-24 | A profile's Back button returns to the view it was opened from (home, students, module insights, reflections) | Opening a learner from Reflections and landing in Students on Back lost the tutor's place |
| 2026-11-24 | A finished Refresh drops the page's cached reflections so the Reflections view re-reads them | The refresh rebuilt the answers server-side but the open page kept showing the earlier read until a reload |
| 2026-11-24 | Deploys are gated on the test command's real exit code, never on filtered output | A deploy went out with the copy-law guard failing because a pipe swallowed the failure (fixed forward within minutes) |
| 2026-11-12 | Module insights is its own sidebar page fed by /dashboard/module-insights, not a section of the main payload | The main payload caps each learner at 12 modules; a learner-by-module register needs the full record, read lazily from the roster so ordinary page loads stay light |
| 2026-11-12 | Enrolled-but-unfinished is the flag: in progress (amber) and not started (red) are both flagged; 100% always and only means completed | Founder's definition of what a tutor needs to chase; an unfinished module must never read as done |
| 2026-11-12 | The engagement tier rules are printed under the Engagement mix chart (TIER_KEY mirrors lib/risk.ts) | Providers asked what the groups mean; a definition belongs beside the chart that counts it, never in a hover |
| 2026-11-07 | Adopted Tesler's law as UI.md law 6, from rory4154154/ux-laws-skill | The one law in rory.ridgers' published skill our laws had not named; the other four were already laws 1-5 |
| 2026-11-07 | mikehasa/golive-skill and morluto/rea noted, not adopted | golive automates first-time hosting/domain/payments setup (ours is live and settled); rea is a reverse-engineering toolkit, no Fledglings use |
| 2026-11-06 | Automatic refresh daily at 06:00 UTC; AI deep read stays weekly | Founder wanted daily data; the weekly scan cache keeps model cost flat |
| 2026-10-28 | Long lists open on a top slice with Show more | 385-row walls read as unprofessional; weakest-first sorting makes the top slice the useful one |
| 2026-10-27 | Safeguarding rubric: "say-so flags, guesswork never does" | Topic vocabulary from safeguarding modules flooded the flags; stated first-person experience is the test, past tense and named friends count as monitor |
| 2026-10-26 | Pattern layer requires first-person voice outside definitional framing | Nine of nine live flags were keyword lists and definitions |
| 2026-10-19 | Swift scoped to their "Official" tag, not a cohort group | The October intake arrived as a second group; the offering tag covers every intake |
| 2026-10-12 | Scoping state (tags patch) persists with no TTL | A 24h TTL silently zeroed a provider's reflections every week under the weekly cadence |
| 2026-10-12 | Weekly cron day spelt as MON; no literal cron-string gates | Numeric day 1 fired on Sundays on this scheduler; a string gate would have silently dropped firings |
| 2026-10-13 | Skipped questions appear in exports as "(left blank)" | Absent rows read as lost data to providers; a labelled blank is the learner's own choice |
| 2026-10-13 | A course that fails its sweep retries carries forward from the last snapshot | Transient platform failures were deleting a module's answers for a whole cycle |
| 2026-09-28 | Learners under 7 days old always read "New starter" | Day-one cohorts otherwise flood the attention list as "Inactive" |
| 2026-09-27 | Session cookies 8h, signature-bound; login brute-force lockout per IP; 90-day access audit | UK education data-handling expectations (DfE standards, UK GDPR accountability) |
| 2026-09-26 | Reflections coverage recorded only after every response page is read | Recording it earlier let a transient failure mark a course covered with zero answers |
| 2026-09-20 | Analytics is a deck of sections, each opening with a plain-English reading | The founder's fix for "confusing" is sections to flick plus one interpreting sentence, never more charts |
| 2026-09-17 | Provider scoping treats the user group as truth via a tag overlay | Raw platform tags covered only half the live cohort |
