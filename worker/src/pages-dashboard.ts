/* /dashboard - the provider backend dashboard (seat-manager view).
 * Mockup-faithful admin shell: Workbench sidebar, KPI cards, students
 * table with cohort filters, cohort cards, analytics charts, CSV
 * export. Everything renders from /dashboard/data (tag-scoped by the
 * provider's portal code) - scores, attempts and timestamps only;
 * learner documents and recordings never exist server-side. Visual
 * first: numbers count up, bars fill, prose stays minimal. */

import { WORDMARK_LIGHT } from "./brand";
import { esc } from "./pages";

const ICONS: Record<string, string> = {
  home: "<svg aria-hidden='true' focusable='false' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='M3 10.5 12 3l9 7.5'/><path d='M5 9.5V21h14V9.5'/></svg>",
  students: "<svg aria-hidden='true' focusable='false' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><circle cx='9' cy='8' r='3.2'/><path d='M2.8 20a6.2 6.2 0 0 1 12.4 0'/><path d='M15.5 8.5a2.8 2.8 0 1 1 2.2 4.6M16.6 14.6a5.4 5.4 0 0 1 4.6 5.4'/></svg>",
  cohorts: "<svg aria-hidden='true' focusable='false' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='m12 4 10 4-10 4L2 8z'/><path d='M6 10.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-5.5'/></svg>",
  analytics: "<svg aria-hidden='true' focusable='false' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='M4 20V10M10 20V4M16 20v-7M21 20H3'/></svg>",
  csv: "<svg aria-hidden='true' focusable='false' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='M12 3v12m0 0 4-4m-4 4-4-4'/><path d='M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2'/></svg>",
  reflect: "<svg aria-hidden='true' focusable='false' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='M21 12a8 8 0 0 1-8 8H4l2.5-2.7A8 8 0 1 1 21 12z'/><path d='M9 10h6M9 13.5h4'/></svg>",
  shield: "<svg aria-hidden='true' focusable='false' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z'/><path d='m9 12 2 2 4-4.5'/></svg>",
  modules: "<svg aria-hidden='true' focusable='false' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><rect x='4' y='3.5' width='16' height='17' rx='2.5'/><path d='m8 9 1.6 1.6L12.5 7.6M15 9h1.5M8 15h.01M11.5 15h5'/></svg>",
};

/* The engagement tiers, defined once and shown beside the chart that
 * counts them - a provider should never have to ask what "Cooling
 * off" means. The wording mirrors lib/risk.ts; change them together. */
const TIER_KEY: Array<[string, string, string]> = [
  ["#1A7649", "Engaged", "signed in within the last 7 days"],
  ["#13507F", "New starters", "joined in the last 7 days"],
  ["#ED9249", "Watch list", "8 to 9 days since last sign-in"],
  ["#9A5812", "Cooling off", "10 to 20 days"],
  ["#B93A22", "Needs contact", "21+ days"],
];

export function renderDashboardPage(): string {
  const nav = (id: string, icon: string, label: string) =>
    `<button type='button' class='dn${id === "home" ? " on" : ""}' data-view='${id}'>${ICONS[icon]}<span>${esc(label)}</span></button>`;

  const body =
    "<a class='dskip' href='#dmain-content'>Skip to dashboard content</a>" +
    "<nav class='dside' aria-label='Dashboard sections'>" +
    `<div class='dlogo'>${WORDMARK_LIGHT}</div>` +
    "<div class='dsec'>Workbench</div>" +
    nav("home", "home", "Home") +
    nav("students", "students", "Students") +
    nav("modules", "modules", "Module insights") +
    nav("cohorts", "cohorts", "Cohorts") +
    nav("reflections", "reflect", "Reflections") +
    nav("analytics", "analytics", "Analytics") +
    nav("evidence", "shield", "Evidence") +
    "<div class='dsec'>Administration</div>" +
    `<a class='dn' href='/dashboard/export.csv'>${ICONS.csv}<span>Download CSV</span></a>` +
    "<div class='dfoot'><span class='dscope' id='dscope'>…</span>" +
    "<a href='/portal/logout' class='dout'>Sign out</a></div>" +
    "</nav>" +

    "<main class='dmain' id='dmain-content' tabindex='-1'>" +
    "<header class='dhead'><div><h1 id='dh-title'>Home</h1>" +
    "<p id='dh-sub'>Outcomes, progress and attention - at a glance</p></div>" +
    "<div class='dheadr'><span class='dperiod' id='dperiod'>Recent sample</span>" +
    /* UI.md law 3: the one dominant action on every dashboard view
     * is pulling fresh numbers - it alone wears the solid orange. */
    "<button type='button' class='dbtn' id='dh-refresh' title='Pull the latest numbers from the platform'>↻ Refresh data</button></div></header>" +

    /* One cohort filter for the whole dashboard - pick a cohort once
     * and every view follows, so splitting by tag is a single tap. */
    "<div class='dbar gbar' id='g-bar' hidden><span class='dbarlabel'>Cohort</span>" +
    "<div class='chips' id='g-chips'></div></div>" +

    /* ---------- login (shown on 401) ---------- */
    "<section class='dview' id='v-login' hidden><div class='dcard dlogin'>" +
    "<h2>Provider access</h2><p>Enter your Fledglings access code - your code decides which learners you see.</p>" +
    "<p class='derr' id='login-err' hidden>That code didn&#39;t work - check it and try again.</p>" +
    "<form method='POST' action='/portal/login'><input type='hidden' name='next' value='/dashboard'>" +
    "<input type='password' name='code' aria-label='Access code' placeholder='Access code' autocomplete='off' required>" +
    "<button type='submit' class='dbtn'>Open dashboard</button></form></div></section>" +

    /* ---------- home ---------- */
    "<section class='dview' id='v-home'>" +
    "<div class='kpigrid'>" +
    kpi("k-learners", "👥", "Learners", "in your scope") +
    kpi("k-modules", "🎓", "Modules completed", "across your learners") +
    kpi("k-active", "⚡", "Active this week", "logged in within 7 days") +
    kpi("k-reflect", "💬", "Reflection answers", "in their own words") +
    "</div>" +
    "<div class='dcard'><h2>Learner pipeline <span class='dmut' style='font-weight:500'>from enrolment to completed modules - learning progress in one picture</span></h2>" +
    "<div id='funnel'></div></div>" +
    "<div class='dsplit'>" +
    "<div><div class='dcard'><h2>Live activity <span class='livedot' aria-hidden='true'></span></h2>" +
    "<div id='feed-list'><div class='dempty'>Listening…</div></div></div>" +
    "<div class='dcard'><h2>Quick actions</h2><div class='qacts'>" +
    "<button type='button' class='dbtn ghost' data-view='students'>👥 Students</button>" +
    "<button type='button' class='dbtn ghost' data-view='analytics'>📊 Analytics</button>" +
    "<button type='button' class='dbtn ghost' data-view='reflections'>💬 Reflections</button>" +
    "<a class='dbtn ghost' href='/dashboard/export.csv'>⬇ Download CSV</a>" +
    "</div></div></div>" + // closes quick-actions card + the left column
    "<div class='dcard'><h2>Students needing attention <span class='dtag' id='att-count'></span></h2>" +
    "<div class='dtablewrap'><table class='dtable' id='att-table' aria-label='Students needing attention'>" +
    "<thead><tr><th scope='col'>Student</th><th scope='col'>Issue</th><th scope='col'>Modules</th><th scope='col'>Last active</th><th scope='col'></th></tr></thead>" +
    "<tbody id='att-body'></tbody></table>" +
    "<div class='dempty' id='att-empty' hidden>🎉 No one flagged - everyone looks engaged.</div></div></div>" +
    "</div></section>" +

    /* ---------- students ---------- */
    "<section class='dview' id='v-students' hidden>" +
    "<div class='dstats' id='s-stats'></div>" +
    "<div class='dbar'><input type='text' id='s-search' aria-label='Search students by name or email' placeholder='🔍 Search students…'>" +
    "<a class='dbtn ghost' href='/dashboard/export.csv'>⬇ CSV</a></div>" +
    "<div class='chips' id='s-chips' style='margin-bottom:10px'>" +
    "<button type='button' class='chip on' data-stu='all'>All students</button>" +
    "<button type='button' class='chip' data-stu='engaged'>Engaged</button>" +
    "<button type='button' class='chip' data-stu='watch'>Watch list</button>" +
    "<button type='button' class='chip' data-stu='inactive'>Inactive</button>" +
    "</div>" +
    "<div class='dcard'><div class='dtablewrap'><table class='dtable' aria-label='Every student in your scope'>" +
    "<thead><tr><th scope='col'>Student</th><th scope='col'>Cohort</th><th scope='col'>Modules</th><th scope='col'>Study time</th><th scope='col'>Last active</th><th scope='col'>Status</th></tr></thead>" +
    "<tbody id='s-body'></tbody></table>" +
    /* Same learners, laid out for a phone. Which one shows is a CSS
     * decision, so there is no breakpoint logic in JS and rotating the
     * handset needs no re-render. */
    "<div class='scards' id='s-cards'></div>" +
    "<div class='dempty' id='s-empty' hidden>No learners match - clear the search or pick a different filter.</div>" +
    "<div class='dmore' id='s-more'></div></div></div>" +
    "</section>" +

    /* ---------- learner profile: the central record for one learner ---------- */
    "<section class='dview' id='v-profile' hidden>" +
    "<button type='button' class='dlink' id='prof-back' style='margin-bottom:12px'>← Back to students</button>" +
    "<div id='prof-body'></div>" +
    "</section>" +

    /* ---------- module insights: who has finished what ---------- */
    "<section class='dview' id='v-modules' hidden>" +
    "<p class='interp' id='mi-read'>Loading module records…</p>" +
    "<div class='dbar'>" +
    "<label class='sr-only' for='mi-module'>Show one module</label>" +
    "<select id='mi-module' class='dselect'><option value=''>All modules</option></select>" +
    "<a class='dbtn ghost' id='mi-csv' href='/dashboard/outstanding.csv'>⬇ Unfinished modules CSV</a>" +
    "<a class='dbtn ghost' id='trk-csv' href='/dashboard/tracker.xlsx' hidden>⬇ Download tracker (Excel)</a></div>" +
    "<div class='chips' id='mi-mode' role='group' aria-label='How to show the modules' style='margin-bottom:8px'>" +
    "<button type='button' class='chip on' data-mm='list' aria-pressed='true'>By learner</button>" +
    "<button type='button' class='chip' data-mm='grid' aria-pressed='false'>Tracker</button></div>" +
    "<div class='chips' id='mi-chips' style='margin-bottom:10px'>" +
    "<button type='button' class='chip on' data-mi='all' aria-pressed='true'>All learners</button>" +
    "<button type='button' class='chip' data-mi='out' aria-pressed='false'>Not finished</button>" +
    "<button type='button' class='chip' data-mi='done' aria-pressed='false'>Finished</button>" +
    "</div>" +
    "<div class='dcard' id='mi-list'><div class='dtablewrap'><table class='dtable mi-table' aria-label='Module completion by learner'>" +
    "<thead id='mi-head'></thead><tbody id='mi-body'></tbody></table>" +
    "<div class='dempty' id='mi-empty' hidden></div>" +
    "<div class='dmore' id='mi-more'></div></div></div>" +
    /* Tracker: one row a learner, one column a module, in the order the
     * modules are taken - the provider's own spreadsheet, kept live. */
    "<div class='dcard' id='mi-grid' hidden>" +
    "<div class='trk-key' aria-hidden='true'><span><i class='trk-sw done'></i>Completed</span>" +
    "<span><i class='trk-sw going'></i>In progress</span><span><i class='trk-sw todo'></i>Not started</span>" +
    "<span><i class='trk-sw none'></i>Not enrolled</span><span class='dmut'>Modules run left to right, most finished first</span></div>" +
    "<div class='trk-wrap' tabindex='0' aria-label='Module tracker, scrolls sideways'><table class='trk' id='trk'></table></div>" +
    "<div class='dempty' id='trk-empty' hidden></div>" +
    "<div class='dmore' id='trk-more'></div></div>" +
    "</section>" +

    /* ---------- cohorts ---------- */
    "<section class='dview' id='v-cohorts' hidden>" +
    "<div class='dbar'><a class='dbtn ghost' href='/dashboard/cohorts.csv'>⬇ Cohort rollup CSV</a></div>" +
    "<div class='dcard' id='co-compare' hidden><h2>Cohorts compared " +
    "<span class='dmut' style='font-weight:500'>averages per learner - tap a bar to open that cohort's students</span></h2>" +
    "<h3 class='co-h'>Average modules completed</h3><div id='cmp-mods'></div>" +
    "<h3 class='co-h'>Average time on the platform</h3><div id='cmp-time'></div>" +
    "<h3 class='co-h'>Active this week</h3><div id='cmp-active'></div></div>" +
    "<div class='cogrid' id='co-grid'></div>" +
    "<div class='dempty' id='co-empty' hidden>No cohort tags found on these learners yet - add a cohort tag to learners and they appear here.</div></section>" +

    /* ---------- reflections ---------- */
    "<section class='dview' id='v-reflections' hidden>" +
    "<div class='dcard' id='rf-loading'><div class='dempty'>Loading reflections…</div></div>" +
    /* plan-gated state */
    "<div class='dcard rf-gate' id='rf-gate' hidden><h2 id='rf-gate-title'>Reflection insights are on their way</h2>" +
    "<p class='rf-p' id='rf-gate-body'>Learners already answer a written self-reflection before and after every module. " +
    "Reading those answers into this dashboard is being switched on - check back soon.</p>" +
    /* Whole-school codes see the actionable supplier ask; scoped
     * provider codes never see vendor plumbing. */
    "<div id='rf-gate-hq' hidden>" +
    "<textarea class='rf-ask' id='rf-ask' aria-label='Message to send to platform support' readonly rows='4'></textarea>" +
    "<button type='button' class='dbtn sm' id='rf-copy'>Copy message for platform support</button>" +
    "</div>" +
    "<p class='dmut' id='rf-coverage-note' style='margin-top:10px'></p></div>" +
    /* building state */
    "<div class='dcard' id='rf-building' hidden><h2>Reading reflections…</h2>" +
    "<p class='rf-p' id='rf-progress'></p><div class='msb wide'><b id='rf-progress-bar' style='background:#13507F'></b></div></div>" +
    /* ready: stats + charts + raw */
    "<div id='rf-ready' hidden>" +
    "<div class='kpigrid'>" +
    kpi("rf-pre", "📝", "Reflected before", "learners who answered a pre-module reflection") +
    kpi("rf-post", "🏁", "Reflected after", "learners who answered a post-module reflection") +
    kpi("rf-raw", "💬", "Answers on record", "raw question-and-answer pairs") +
    "</div>" +
    "<p class='dmut' id='rf-cohort-note' hidden style='margin:-4px 0 12px'></p>" +
    "<div class='chips' id='rf-deck-chips' style='margin-bottom:14px'></div>" +
    "<div class='dcard rf-flags rf-sec' data-rfl='⚠ Wellbeing' id='rf-flags-card' hidden><h2>⚠ Wellbeing, adjustments and wins <span class='dtag' id='rf-flags-count'></span></h2>" +
    "<p class='rf-p'>Two layers read every answer: crisis patterns run on every data sweep, and a deeper read of the written answers every Monday morning surfaces who to check in with, reasonable adjustments to consider, and strong answers worth praising back.</p>" +
    "<div id='rf-flags'></div>" +
    "<div class='dempty' id='rf-flags-empty' hidden>✅ No crisis-pattern matches - every answer on record is checked on every sweep. The written-answer read below goes deeper.</div>" +
    "<div id='rf-scan'><div class='dempty'>Reading the written answers…</div></div></div>" +
    /* ---------- one learner's own answers ---------- */
    "<div class='dcard rf-sec' data-rfl='👤 By learner' id='rf-learner-card' hidden>" +
    "<div id='rfl-list'>" +
    "<h2>Reflections by learner <span class='dtag' id='rfl-count'></span></h2>" +
    "<p class='rf-p'>Press a learner to read only their answers, module by module.</p>" +
    "<div class='dbar'><input type='text' id='rfl-search' aria-label='Search learners by name or email' placeholder='🔍 Search learners…'></div>" +
    "<div class='chips' id='rfl-chips' style='margin-bottom:10px'>" +
    "<button type='button' class='chip on' data-rflf='with' aria-pressed='true'>With answers</button>" +
    "<button type='button' class='chip' data-rflf='none' aria-pressed='false'>No answers yet</button>" +
    "</div>" +
    "<div class='dtablewrap'><table class='dtable mi-table' id='rfl-table' aria-label='Learners and their reflection answers'>" +
    "<thead><tr><th scope='col'>Learner</th><th scope='col'>Cohort</th><th scope='col'>Answers</th><th scope='col'>Last answered</th><th scope='col'><span class='sr-only'>Read their answers</span></th></tr></thead>" +
    "<tbody id='rfl-body'></tbody></table></div>" +
    "<div class='dempty' id='rfl-empty' hidden></div>" +
    "<div class='dmore' id='rfl-more'></div>" +
    "</div>" +
    "<div id='rfl-one' hidden></div>" +
    "</div>" +
    "<div class='dcard rf-sec' data-rfl='📊 Confidence shifts' id='rf-shifts-card'><h2>Confidence shift by module <span class='dmut' style='font-weight:500'>bar = after · ▏marker = before · grey only = awaiting after-module answers</span></h2>" +
    "<div id='rf-shifts'></div></div>" +
    /* ---------- knowledge-check scores ---------- */
    "<div class='dcard rf-sec' data-rfl='📝 Test scores' id='rf-scores-card' hidden>" +
    "<h2>📝 Knowledge-check scores <span class='dtag' id='rf-scores-count'></span></h2>" +
    "<p class='dmut' id='rf-scores-note' style='font-size:12.5px'></p>" +
    "<div class='chips' id='rf-score-chips' style='margin:10px 0'></div>" +
    "<div class='dtablewrap'><table class='dtable' aria-label='Learners scoring low on knowledge checks'>" +
    "<thead><tr><th scope='col'>Learner</th><th scope='col'>Knowledge check</th><th scope='col'>Score</th><th scope='col'>Attempts</th><th scope='col'>Last tried</th><th scope='col'></th></tr></thead>" +
    "<tbody id='rf-scores'></tbody></table></div>" +
    "<div class='dempty' id='rf-scores-empty' hidden></div>" +
    "<div class='dmore' id='rf-scores-more'></div>" +
    "<h2 style='margin-top:22px'>Average by check <span class='dmut' style='font-weight:500'>latest attempt per learner - hardest first</span></h2>" +
    "<div id='rf-score-units'></div></div>" +
    "<div class='dcard rf-sec' data-rfl='🗣 In their words' id='rf-voice-card' hidden>" +
    "<h2>How learners describe the modules <span class='dmut' style='font-weight:500'>their own words, counted - spellings of one word grouped together</span></h2>" +
    "<div id='rf-words'></div>" +
    "<h2 style='margin-top:22px'>How the learning felt <span class='dmut' style='font-weight:500'>average of learners' own ratings</span></h2>" +
    "<div id='rf-experience'></div></div>" +
    "<div class='dcard rf-sec' data-rfl='💡 What they asked for' id='rf-asks-card' hidden>" +
    "<h2>What learners asked for <span class='dtag' id='rf-asks-count'></span></h2>" +
    "<p class='rf-p'>Answers to “what would you add or change”, in the learner's own words and not attributed to them - this is what the modules are missing, straight from the people taking them.</p>" +
    "<div id='rf-asks'></div>" +
    "<p class='dmut' id='rf-asks-more' hidden></p>" +
    "<div class='dbar'><a class='dbtn ghost' href='/dashboard/reflections.csv'>⬇ Download every reflection (CSV)</a></div></div>" +
    "<div class='dcard rf-sec' data-rfl='💬 Latest answers' id='rf-answers-card' hidden><h2>Latest answers - a sample <span class='dmut' style='font-weight:500' id='rf-recent-note'></span></h2>" +
    "<div class='dbar'><a class='dbtn' href='/dashboard/reflections.csv'>⬇ Download every answer (Excel)</a></div>" +
    "<div class='dtablewrap'><table class='dtable' aria-label='Latest reflection answers'><thead><tr><th scope='col'>Student</th><th scope='col'>Module</th><th scope='col'>When</th><th scope='col'>Question</th><th scope='col'>Answer</th></tr></thead>" +
    "<tbody id='rf-recent'></tbody></table>" +
    "<div class='dempty' id='rf-recent-empty' hidden>No answers on record yet - they appear as learners finish their first reflections.</div></div></div>" +
    "</div></section>" +

    /* ---------- analytics ---------- */
    /* Analytics is a chip deck - one story at a time, each with a
     * plain-English reading, never one long wall of charts. */
    "<section class='dview' id='v-analytics' hidden>" +
    "<div class='chips' id='a-secs' style='margin-bottom:14px'></div>" +

    "<div class='a-sec' data-al='📊 Cohorts compared'>" +
    "<p class='interp' id='ai-cohorts'></p>" +
    "<div class='dsplit even'>" +
    "<div class='dcard'><h2>The shape of each cohort <span class='dmut' style='font-weight:500'>five measures, 0–100 - tap the legend to focus</span></h2>" +
    "<div id='ch-radar'></div><div class='chips' id='radar-legend' style='margin-top:10px'></div></div>" +
    /* Right column: the numbers on top, the bubble map filling the
     * space beneath them so the section reads as one solid block. */
    "<div>" +
    "<div class='dcard'><h2>The numbers behind it <span class='dmut' style='font-weight:500'>darker = stronger, per cohort</span></h2>" +
    "<div id='ch-heat'></div></div>" +
    "<div class='dcard'><h2>Study time per learner <span class='dmut' style='font-weight:500'>average minutes each cohort has put in</span></h2>" +
    "<div id='ch-cohtime'></div></div>" +
    "</div>" +
    "</div></div>" +

    "<div class='a-sec' data-al='⚡ Engagement' hidden>" +
    "<p class='interp' id='ai-engage'></p>" +
    "<div class='dsplit even'>" +
    "<div class='dcard'><h2>Effort against outcome <span class='dmut' style='font-weight:500'>every learner - time put in across, modules finished up</span></h2>" +
    "<div id='ch-scatter'></div></div>" +
    "<div>" +
    "<div class='dcard'><h2>Engagement mix</h2><div id='ch-tiers'></div>" +
    "<div class='tierkey'><div class='tk-h'>How each group is defined</div>" +
    TIER_KEY.map(
      ([colour, label, rule]) =>
        `<div class='tk'><i style='background:${colour}'></i><b>${esc(label)}</b><span>${esc(rule)}</span></div>`,
    ).join("") +
    "<div class='tk-n'>Never signed in: Watch list after 7 days, Needs contact after 14.</div></div></div>" +
    "<div class='dcard'><h2>When learners were last active</h2><div id='ch-recency'></div></div>" +
    "</div>" +
    "</div></div>" +

    "<div class='a-sec' data-al='📚 Learning' hidden>" +
    "<p class='interp' id='ai-learn'></p>" +
    "<div class='dsplit even'>" +
    "<div class='dcard'><div class='cardhead'><h2>Module by module <span class='dtag' id='lc-note' hidden>all cohorts</span></h2>" +
    "<a class='dbtn ghost sm' href='/dashboard/modules.csv'>⬇ Module CSV</a></div>" +
    "<div class='chips' id='lrn-chips' style='margin-bottom:10px'>" +
    "<button type='button' class='chip on' data-lrn='all'>All learners</button>" +
    "<button type='button' class='chip' data-lrn='active'>Active this week</button>" +
    "<button type='button' class='chip' data-lrn='watch'>Watch list</button>" +
    "<button type='button' class='chip' data-lrn='disengaged'>Disengaged</button>" +
    "</div>" +
    "<div class='modscroll'><div id='ch-courses'></div></div></div>" +
    "<div>" +
    "<div class='dcard'><h2>Time invested so far <span class='dmut' style='font-weight:500'>learners by total study time</span></h2>" +
    "<div id='ch-hist'></div></div>" +
    "<div class='dcard'><h2>Curriculum impact <span class='dtag' id='cu-note' hidden>all cohorts</span></h2><div id='ch-curriculum'></div></div>" +
    "</div>" +
    "</div>" +
    /* School-wide stall analysis is HQ's view of provision, not a
     * provider's - it never shows on a scoped code. */
    "<div class='dcard' id='stalls-card'><h2>Where learners stall <span class='dmut' style='font-weight:500'>the unit in each module where most give up</span></h2>" +
    "<div id='ch-stalls' aria-live='polite'><div class='dempty'>Loading module health…</div></div></div>" +
    "</div>" +
    "</section>" +

    /* ---------- evidence (SAR narrative + inspector link) ---------- */
    "<section class='dview' id='v-evidence' hidden>" +
    "<div class='dcard'><h2>Evidence narrative</h2>" +
    "<p class='dmut'>Three short paragraphs drafted from your live aggregate figures - ready to paste into a self-assessment " +
    "report or personal development evidence. Honest about what the data can and cannot claim; no learner is ever named.</p>" +
    "<div class='evnarr' id='ev-narr' aria-live='polite'><div class='dempty' id='ev-narr-wait'>Drafting from your live figures - this takes a few seconds…</div></div>" +
    "<div class='dbar' style='margin-top:12px'>" +
    "<button type='button' class='dbtn ghost' id='ev-copy' hidden>📋 Copy narrative</button>" +
    "<span class='dtag' id='ev-copied' hidden>Copied ✓</span></div></div>" +
    "<div class='dcard'><h2>Inspector link</h2>" +
    "<p class='dmut'>A read-only evidence snapshot you can hand to an inspector or governor - aggregate figures and the narrative " +
    "only, no learner names or emails anywhere on it. Each link works for 7 days; create a fresh one any time.</p>" +
    "<div class='dbar' style='margin-top:12px'><button type='button' class='dbtn' id='ev-link-make'>🔗 Create inspector link (7 days)</button></div>" +
    "<div id='ev-link-out' hidden style='margin-top:10px'>" +
    "<input type='text' id='ev-link-url' aria-label='Shareable evidence link' readonly style='width:100%;padding:10px 12px;border:1px solid #E3DDDA;border-radius:10px;font-size:13px'>" +
    "<div class='dbar' style='margin-top:8px'>" +
    "<button type='button' class='dbtn ghost' id='ev-link-copy'>📋 Copy link</button>" +
    "<a class='dbtn ghost' id='ev-link-open' target='_blank' rel='noopener'>↗ Preview it</a>" +
    "<span class='dtag' id='ev-link-copied' hidden>Copied ✓</span></div></div></div>" +
    "</section>" +

    "<p class='dnote'>Learning progress, engagement and timestamps only - learner files and documents are never stored. " +
    "Self-reflections are read straight from learners&#39; own course records. Coverage: <span id='dsample'></span>.</p>" +
    "</main>" +
    "<script>" + DASH_JS + "</script>";

  return (
    "<!doctype html><html lang='en-GB'><head><meta charset='utf-8'><link rel='icon' type='image/png' href='/favicon.png?v=2'>" +
    "<meta name='viewport' content='width=device-width,initial-scale=1'>" +
    "<meta name='robots' content='noindex'><title>Fledglings - Provider Dashboard</title>" +
    "<link rel='preconnect' href='https://fonts.googleapis.com'>" +
    "<link href='https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap' rel='stylesheet'>" +
    `<style>${DASH_CSS}</style></head><body>` +
    body +
    "</body></html>"
  );
}

function kpi(id: string, ico: string, label: string, sub: string): string {
  return (
    `<div class='kpi'><span class='kpi-ico'>${ico}</span>` +
    `<div class='kpi-n' id='${id}'>–</div>` +
    `<div class='kpi-l'>${esc(label)}</div><div class='kpi-s'>${esc(sub)}</div>` +
    `<div class='kpi-bar'><i id='${id}-bar'></i></div></div>`
  );
}

const DASH_JS = String.raw`(function(){
var $=function(id){return document.getElementById(id)};
function esc2(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')}
/* liveness: rise-in on view swaps + count-up numbers */
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Thousands separators on every counter - a bare "2024" reads as a
 * year, not a count (founder, 2026-09-26). */
function fmtN(n){return Math.round(n).toLocaleString('en-GB')}
function countUp(el,to,suffix){suffix=suffix||'';to=Math.round(to);
if(reduce||document.hidden||!window.requestAnimationFrame){el.textContent=fmtN(to)+suffix;return;}
var start=performance.now(),dur=600;
(function tick(now){var p=Math.min(1,(now-start)/dur);p=1-Math.pow(1-p,3);
el.textContent=fmtN(to*p)+suffix;if(p<1)requestAnimationFrame(tick);})(start);}
function band(s){return s>=70?'#1A7649':s>=50?'#9A5812':'#B93A22'}
var DATA=null,view='home',cohortFilter=null,search='';
/* ---------- navigation ---------- */
var TITLES={home:['Home','Outcomes, progress and attention - at a glance'],
students:['Students','Every learner in your scope with their learning record'],
modules:['Module insights','Who has finished what - and which enrolled modules are still to finish'],
cohorts:['Cohorts','Groups by cohort tag'],
reflections:['Self-Reflections','What learners say before and after each module - in their own words'],
analytics:['Analytics','Learning, engagement and where to help - visual first'],
evidence:['Evidence','Inspection-ready narrative and a shareable read-only snapshot'],
profile:['Learner profile','Their full record - modules, time and reflections']};
var userActed=false;
['pointerdown','keydown'].forEach(function(t){addEventListener(t,function(){userActed=true},true)});
/* The cohort bar follows the tutor across every data view - one pick,
 * whole dashboard. It hides where a cohort split has no meaning. */
var GBAR_VIEWS={home:1,students:1,modules:1,reflections:1,analytics:1};
function renderGlobalChips(){if(!DATA)return;chips($('g-chips'),refresh);}
function refresh(){renderGlobalChips();
if(view==='home')renderHome();
if(view==='students')renderStudents();
if(view==='modules')loadModuleInsights();
if(view==='reflections')loadReflections();
if(view==='analytics')renderAnalytics();}
function go(v){view=v;
document.querySelectorAll('.dn[data-view]').forEach(function(b){var on=b.dataset.view===v;
b.classList.toggle('on',on);
if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
document.querySelectorAll('.dview').forEach(function(s){s.hidden=true});
var sec=$('v-'+v);sec.hidden=false;
if(!reduce){sec.classList.remove('din');void sec.offsetWidth;sec.classList.add('din');}
$('dh-title').textContent=TITLES[v][0];$('dh-sub').textContent=TITLES[v][1];
$('g-bar').hidden=!GBAR_VIEWS[v]||!DATA;
if(!$('g-bar').hidden)renderGlobalChips();
if(v==='home')renderHome();
if(v==='students')renderStudents();
if(v==='modules')loadModuleInsights();
if(v==='cohorts')renderCohorts();
if(v==='reflections')loadReflections();
if(v==='analytics'){renderAnalytics();loadStalls();}
if(v==='evidence')loadEvidence();
/* After the current tick, so a profile view has overwritten the
 * heading with the learner's name before it is announced. Not on the
 * first render - nobody has asked to go anywhere yet. */
if(userActed)setTimeout(function(){var t=$('dh-title');if(!t)return;
if(t.getAttribute('tabindex')===null)t.setAttribute('tabindex','-1');
try{t.focus()}catch(e){}},0);}
document.querySelectorAll('[data-view]').forEach(function(b){b.addEventListener('click',function(){go(b.dataset.view)})});
var profFrom='students';
$('prof-back').addEventListener('click',function(){go(profFrom)});
/* ---------- charts (inline SVG) ---------- */
function hbar(rows,max){var out="<div class='hbars'>";
rows.forEach(function(r){var pct=max?Math.round(r.v*100/max):0;
out+="<div class='hb'><span class='hb-l' title='"+esc2(r.l)+"'>"+esc2(r.l)+"</span>"+
"<div class='hb-t' role='img' aria-label='"+esc2(r.l)+": "+esc2(r.r!==undefined?r.r:r.v)+"'><i style='width:"+pct+"%;background:"+(r.c||'#13507F')+"'></i></div>"+
"<span class='hb-v' aria-hidden='true'>"+esc2(r.r!==undefined?r.r:r.v)+"</span></div>";});
return out+"</div>";}
/* A label must FIT its bar slot - two long cohort names side by side
 * drew on top of each other and read as soup (founder screenshot,
 * 2026-10-26). Too-long labels abbreviate their leading words to
 * initials, keeping the distinguishing tail ("Swift Learners (09/26)"
 * becomes "SL (09/26)"); the full name stays as the hover title. */
function fitLabel(label,maxChars){
if(!label||label.length<=maxChars)return label||'';
var words=String(label).split(' ').filter(function(w){return /[a-z0-9]/i.test(w)});
if(words.length>1){
var abbrev=words.slice(0,-1).map(function(w){return (w[0]||'').toUpperCase()}).join('')+' '+words[words.length-1];
if(abbrev.length<=maxChars)return abbrev;
label=abbrev;}
return label.slice(0,Math.max(2,maxChars-1))+'…';}
function colChart(vals,labels,color){var n=vals.length;if(!n)return '';
var W=Math.max(300,n*34),H=140,base=112,maxH=92;var max=Math.max.apply(null,vals.concat([1]));
var slotChars=Math.max(5,Math.floor((W/n)/5.4));
var desc=labels.map(function(l,i){return l+': '+vals[i]}).join(', ');
var s="<svg viewBox='0 0 "+W+" "+H+"' class='colchart' role='img' aria-label='"+esc2(desc)+"'>";
s+="<line x1='0' y1='"+base+"' x2='"+W+"' y2='"+base+"' stroke='#E3DDDA' stroke-width='2'/>";
vals.forEach(function(v,i){var bw=20;var x=i*(W/n)+(W/n-bw)/2;
var c=Array.isArray(color)?(color[i]||'#13507F'):(color||'#13507F');
/* zero draws no bar - a phantom sliver implies data that is not there */
if(v>0){var h=Math.max(3,(v/max)*maxH);var y=base-h;
s+="<rect x='"+x+"' y='"+y+"' width='"+bw+"' height='"+h+"' rx='4' fill='"+c+"'/>";
s+="<text x='"+(x+bw/2)+"' y='"+(y-5)+"' text-anchor='middle' font-size='10' font-weight='700' fill='#68788A'>"+v+"</text>";}
else{s+="<text x='"+(x+bw/2)+"' y='"+(base-6)+"' text-anchor='middle' font-size='10' fill='#7C7573'>0</text>";}
s+="<text x='"+(x+bw/2)+"' y='"+(base+16)+"' text-anchor='middle' font-size='9' fill='#6D777F'>"+
"<title>"+esc2(labels[i]||'')+"</title>"+esc2(fitLabel(labels[i]||'',slotChars))+"</text>";});
return s+"</svg>";}
/* ---------- renders ---------- */
function scoped(withSearch){var rows=DATA.learners;
if(cohortFilter)rows=rows.filter(function(r){return r.tags.indexOf(cohortFilter)>-1});
if(withSearch&&search){var q=search.toLowerCase();
rows=rows.filter(function(r){return (r.name+' '+r.email).toLowerCase().indexOf(q)>-1});}
return rows;}
/* Same maths the server uses for the whole scope, over any cohort. */
function funnelFor(rows){return [
{stage:'In your scope',n:rows.length},
{stage:'Logged in to Fledglings',n:rows.filter(function(r){return r.engagement.daysSinceLogin!==null}).length},
{stage:'Learning modules',n:rows.filter(function(r){return r.learning.completed+r.learning.inProgress>0}).length},
{stage:'Completed a module',n:rows.filter(function(r){return r.learning.completed>0}).length}];}
function issueOf(r){var en=r.engagement;
if(en.tier==='high')return en.daysSinceLogin===null?'Never logged in':en.daysSinceLogin+' days since login';
if(en.tier==='medium')return en.daysSinceLogin===null?'Cooling off':'Cooling off - '+en.daysSinceLogin+' days quiet';
if(isInactive(r))return 'Inactive - no learning progress';
return null;}
var REFLECT_COUNT=null;
function renderHome(){var rows=scoped(false);
countUp($('k-learners'),rows.length);$('k-learners-bar').parentElement.style.display='none';
var enrolled=rows.reduce(function(s,r){return s+r.learning.enrolled},0);
var modsDone=rows.reduce(function(s,r){return s+r.learning.completed},0);
countUp($('k-modules'),modsDone);
$('k-modules-bar').style.width=(enrolled?Math.round(modsDone*100/enrolled):0)+'%';
$('k-modules-bar').style.background='#1A7649';
var activeWk=rows.filter(function(r){
return r.engagement.daysSinceLogin!==null&&r.engagement.daysSinceLogin<=7}).length;
countUp($('k-active'),activeWk);
$('k-active-bar').style.width=(rows.length?Math.round(activeWk*100/rows.length):0)+'%';
/* Reflection answers: one lazy KV read fills the whole-scope count - * the sub-label says so honestly when a cohort is selected. */
$('k-reflect-bar').parentElement.style.display='none';
var reflectSub=$('k-reflect').parentElement.querySelector('.kpi-s');
if(reflectSub)reflectSub.textContent=cohortFilter?'in their own words · whole scope':'in their own words';
function fillReflect(){if(REFLECT_COUNT!==null)countUp($('k-reflect'),REFLECT_COUNT);}
if(REFLECT_COUNT!==null)fillReflect();
else fetch('/portal/reflections').then(function(x){return x.json()}).then(function(d){
if(d&&typeof d.rawCount==='number'){REFLECT_COUNT=d.rawCount;fillReflect();}
else $('k-reflect').textContent=' - ';})
.catch(function(){$('k-reflect').textContent=' - ';});
/* The pipeline: both systems, one picture. Width = share of scope. */
var fu=funnelFor(rows);var scopeN=(fu[0]&&fu[0].n)||1;
$('funnel').innerHTML=fu.map(function(st,i){
var pct=Math.round(st.n*100/Math.max(1,scopeN));
var c=i===0?'#05253C':i<4?'#13507F':i===4?'#ED9249':'#1A7649';
return "<div class='fu-row'><span class='fu-l'>"+esc2(st.stage)+"</span>"+
"<div class='fu-t' role='img' aria-label='"+esc2(st.stage)+": "+st.n+" learners ("+pct+"%)'><i style='width:"+pct+"%;background:"+c+"'></i></div>"+
"<span class='fu-v' aria-hidden='true'>"+st.n+"<i>"+pct+"%</i></span></div>";}).join('');
/* Attention follows the cohort too - same flags the server raises,
 * computed over the selected rows. */
var att=rows.filter(function(r){return issueOf(r)!==null})
.sort(function(a,b){var da=a.engagement.daysSinceLogin,db=b.engagement.daysSinceLogin;
return (db===null?Infinity:db)-(da===null?Infinity:da)}).slice(0,8);
$('att-count').textContent=att.length+' flagged';
$('att-empty').hidden=att.length>0;
$('att-body').innerHTML=att.map(function(r){
var lg=r.learning,en=r.engagement;
var lastIn=en.daysSinceLogin===null?'Never logged in':
en.daysSinceLogin===0?'Today':en.daysSinceLogin+'d ago';
return "<tr><td><b>"+esc2(r.name)+"</b><br><span class='dmut'>"+esc2(r.email)+"</span></td>"+
"<td><span class='dtag warn'>"+esc2(issueOf(r)||'')+"</span></td>"+
"<td>"+lg.completed+"/"+lg.enrolled+"</td>"+
"<td class='dmut'>"+esc2(lastIn)+"</td>"+
"<td><button type='button' class='dlink' data-drill='"+esc2(r.email)+"'>View →</button></td></tr>";}).join('');
wireDrills();}
/* UI.md law 2, Hick's: a wall of fourteen cohort chips is fourteen
 * simultaneous choices. The bar shows the biggest cohorts and folds
 * the rest behind "+N more" (expanded sticks until the next page
 * load; a hidden chip that is the ACTIVE filter always shows). */
var chipsExpanded=false;var CHIPS_SHOWN=7;
function chips(el,onPick){
/* The scope's own tag is every learner - "All in scope" already says
 * that, so it never appears as a cohort chip. */
var tags=(DATA.tags||[]).filter(function(t){return t.tag!==DATA.scopedTag});
var shown=tags,folded=0;
if(!chipsExpanded&&tags.length>CHIPS_SHOWN+1){
shown=tags.slice(0,CHIPS_SHOWN);
if(cohortFilter&&!shown.some(function(t){return t.tag===cohortFilter})){
var active=tags.filter(function(t){return t.tag===cohortFilter});
shown=shown.concat(active);}
folded=tags.length-shown.length;}
el.innerHTML="<button type='button' class='chip"+(cohortFilter?'':' on')+"' aria-pressed='"+(cohortFilter?'false':'true')+"' data-chip=''>All in scope</button>"+
shown.map(function(t){return "<button type='button' class='chip"+(cohortFilter===t.tag?' on':'')+"' aria-pressed='"+(cohortFilter===t.tag?'true':'false')+"' data-chip='"+esc2(t.tag)+"'>"+esc2(t.tag)+" <i>"+t.count+"</i></button>"}).join('')+
(folded>0?"<button type='button' class='chip' data-chipmore='1'>+"+folded+" more</button>":'')+
(chipsExpanded&&tags.length>CHIPS_SHOWN+1?"<button type='button' class='chip' data-chipmore='0'>Show fewer</button>":'');
el.querySelectorAll('[data-chip]').forEach(function(b){b.onclick=function(){
cohortFilter=b.dataset.chip||null;onPick();};});
el.querySelectorAll('[data-chipmore]').forEach(function(b){b.onclick=function(){
chipsExpanded=b.dataset.chipmore==='1';onPick();};});}
function tierChipFor(en){if(!en||!en.tier)return "<span class='dmut'> - </span>";
var lbl={high:'Needs a nudge',medium:'Cooling off',watch:'Watch',ok:'Engaged',new:'New starter'}[en.tier]||en.tier;
return "<span class='dtag"+(en.tier==='high'?' warn':'')+"'>"+esc2(lbl)+"</span>";}
/* Zero learning progress = inactive, per the founder - nothing
 * completed and nothing under way. New starters get grace. */
function isInactive(r){return r.learning.completed===0&&r.learning.inProgress===0&&r.engagement.tier!=='new'}
function statusChipFor(r){
if(r.engagement&&r.engagement.tier==='high')return tierChipFor(r.engagement);
if(isInactive(r))return "<span class='dtag warn'>Inactive</span>";
return tierChipFor(r.engagement);}
function lastInFor(en){if(!en||en.daysSinceLogin===null)return 'Never logged in';
return en.daysSinceLogin===0?'Today':en.daysSinceLogin+'d ago';}
/* Long lists open on their top slice with a Show-more control - a
 * register, not a wall (founder, 2026-10-28). Each list keeps its own
 * shown-count, reset whenever its filters change so a new filter
 * always starts from the top. */
function renderMore(id,total,shown,step,bump){var el=$(id);if(!el)return;
if(total<=shown){el.innerHTML=total>step?"<span class='dmut'>Showing all "+total+"</span>":'';return;}
el.innerHTML="<button type='button' class='dbtn ghost sm' data-m='step'>Show "+Math.min(step,total-shown)+" more</button>"+
"<button type='button' class='dbtn ghost sm' data-m='all'>Show all "+total+"</button>"+
"<span class='dmut'>showing "+shown+" of "+total+"</span>";
el.querySelectorAll('button').forEach(function(b){b.onclick=function(){bump(b.dataset.m==='all')}});}

/* Status filter over the student list: engaged / watch / inactive.
 * Each chip mirrors the Status column exactly - a filtered list must
 * never show a status that contradicts the chip (watch covers every
 * attention tier: Watch, Cooling off and Needs a nudge; new starters
 * appear under All only). The stat strip stays whole-scope so the
 * counts remain the truth about everyone. */
var stuFilter='all';
var stuShown=25,stuSig='';
function stuRows(rows){
if(stuFilter==='engaged')return rows.filter(function(r){return r.engagement.tier==='ok'&&!isInactive(r)});
if(stuFilter==='watch')return rows.filter(function(r){
if(r.engagement.tier==='high')return true;
return (r.engagement.tier==='watch'||r.engagement.tier==='medium')&&!isInactive(r);});
if(stuFilter==='inactive')return rows.filter(function(r){return isInactive(r)&&r.engagement.tier!=='high'});
return rows;}
function renderStudents(){
var allRows=scoped(true);
var activeWk=allRows.filter(function(r){return r.engagement.daysSinceLogin!==null&&r.engagement.daysSinceLogin<=7}).length;
var inactive=allRows.filter(isInactive).length;
var modsDone=allRows.reduce(function(s,r){return s+r.learning.completed},0);
$('s-stats').innerHTML="<span>👥 Students <b>"+allRows.length+"</b></span>"+
"<span>🎓 Modules completed <b>"+modsDone+"</b></span>"+
"<span>⚡ Active this week <b>"+activeWk+"</b></span>"+
"<span>😴 Inactive - no progress <b>"+inactive+"</b></span>";
var rows=stuRows(allRows);
$('s-empty').hidden=rows.length>0;
document.querySelectorAll('#s-chips .chip').forEach(function(ch){
ch.classList.toggle('on',ch.dataset.stu===stuFilter);
ch.setAttribute('aria-pressed',ch.dataset.stu===stuFilter?'true':'false');});
var stuSigNow=stuFilter+'|'+search+'|'+(cohortFilter||'');
if(stuSigNow!==stuSig){stuSig=stuSigNow;stuShown=25;}
var stuTotal=rows.length;
var visible=rows.slice(0,stuShown);
renderMore('s-more',stuTotal,visible.length,25,function(all){stuShown=all?stuTotal:stuShown+25;renderStudents();});
rows=visible;
$('s-body').innerHTML=rows.map(function(r){var lg=r.learning,en=r.engagement;
var modPct=lg.enrolled?Math.round(lg.completed*100/lg.enrolled):0;
return "<tr data-drill='"+esc2(r.email)+"' class='rowlink'><td><b>"+esc2(r.name)+"</b><br><span class='dmut'>"+esc2(r.email)+"</span></td>"+
"<td>"+r.tags.slice(0,2).map(function(t){return "<span class='dtag'>"+esc2(t)+"</span>"}).join(' ')+"</td>"+
"<td><span class='ms'>"+lg.completed+"/"+lg.enrolled+"</span><i class='msb'><b style='width:"+modPct+"%;background:#1A7649'></b></i></td>"+
"<td>"+(lg.minutes?fmtMins(lg.minutes):' - ')+"</td>"+
"<td class='dmut'>"+esc2(lastInFor(en))+"</td>"+
"<td>"+statusChipFor(r)+"</td></tr>";}).join('');
/* The whole card is the control, so the tap target is the card rather
 * than a 16px link inside it. Its text is left to be read out: a
 * screen reader gets the same facts a sighted provider sees. */
$('s-cards').innerHTML=rows.map(function(r){var lg=r.learning,en=r.engagement;
var modPct=lg.enrolled?Math.round(lg.completed*100/lg.enrolled):0;
return "<button type='button' class='scard' data-drill='"+esc2(r.email)+"'>"+
"<span class='sc-top'><span class='sc-id'><b>"+esc2(r.name)+"</b>"+
"<span class='sc-mail'>"+esc2(r.email)+"</span></span>"+statusChipFor(r)+"</span>"+
(r.tags.length?"<span class='sc-tags'>"+r.tags.slice(0,2).map(function(t){
return "<span class='dtag'>"+esc2(t)+"</span>"}).join('')+"</span>":'')+
"<span class='sc-line'><span class='sc-k'>Modules</span><span class='sc-v'>"+lg.completed+"/"+lg.enrolled+"</span>"+
"<i class='msb'><b style='width:"+modPct+"%;background:#1A7649'></b></i></span>"+
"<span class='sc-line'><span class='sc-k'>Study time</span><span class='sc-v'>"+(lg.minutes?fmtMins(lg.minutes):' - ')+"</span></span>"+
"<span class='sc-line'><span class='sc-k'>Last active</span><span class='sc-v'>"+esc2(lastInFor(en))+"</span></span>"+
"<span class='sr-only'>Open profile</span></button>";}).join('');
wireDrills();}
/* A learner's words, in quotation marks - or, where the read flagged
 * an answer but its wording could not be matched to what the learner
 * typed, a plain statement that no quote is shown. Never the model's
 * own wording dressed as theirs. */
function quoteLine(q){return q?"<div class='ins-q'>“"+esc2(q)+"”</div>"
:"<div class='ins-q unq'>No quote shown: the wording could not be matched to their exact words. Read their answers before acting.</div>";}
function wireDrills(){document.querySelectorAll('[data-drill]').forEach(function(el){
el.onclick=function(){var r=DATA.learners.find(function(x){return x.email===el.dataset.drill});
if(!r)return;showProfile(r);};});}
function fmtMins(m){return m>=60?Math.floor(m/60)+'h '+(m%60)+'m':m+'m';}
/* ---------- module insights ---------- */
/* Who has finished what, learner by learner. The main payload carries
 * at most twelve modules a learner, so this view reads its own full
 * record. Enrolled-but-unfinished modules are the flag; weakest first
 * so the opening slice is the chase list. */
var MI=null,miStale=true,miLoading=false,miFilter='all',miModule='',miShown=25,miSig='',miOpen={},miFocus=null;
var miMode='list',trkShown=40,trkSig='';
function miStats(l){var done=0,going=0,todo=0;
l.m.forEach(function(c){if(c[1]>=100)done++;else if(c[1]>0)going++;else todo++;});
return {done:done,going:going,todo:todo,enrolled:l.m.length,out:going+todo};}
function miCell(l,idx){for(var i=0;i<l.m.length;i++){if(l.m[i][0]===idx)return l.m[i];}return null;}
/* under way first (closest to done leading), then untouched, then finished */
function miRank(p){return p>=100?2:p>0?0:1;}
function loadModuleInsights(){
if(MI)renderModuleInsights();
if(!miStale||miLoading)return;
miLoading=true;
fetch('/dashboard/module-insights').then(function(r){return r.json()}).then(function(d){
miLoading=false;
if(!d||d.error||!d.learners){
if(!MI)$('mi-read').textContent='Could not load the module records - press Refresh data, or reload the page.';return;}
MI=d;miStale=false;if(view==='modules')renderModuleInsights();})
.catch(function(){miLoading=false;
if(!MI)$('mi-read').textContent='Could not reach the module records - check your connection and reload the page.';});}
function miDetail(l){
var cells=l.m.slice().sort(function(a,b){return miRank(a[1])-miRank(b[1])||b[1]-a[1]||a[0]-b[0];});
var out=cells.filter(function(c){return c[1]<100}),done=cells.filter(function(c){return c[1]>=100});
var h="<tr class='mi-detail'><td colspan='6'>";
if(out.length)h+="<div class='mi-gh'>⚑ Enrolled, not finished ("+out.length+")</div><div class='mi-mods'>"+out.map(function(c){
return "<span class='mi-m "+(c[1]>0?'going':'todo')+"'>"+esc2(MI.modules[c[0]])+" <b>"+(c[1]>0?c[1]+'%':'Not started')+"</b></span>";}).join('')+"</div>";
if(done.length)h+="<div class='mi-gh ok'>✓ Completed ("+done.length+")</div><div class='mi-mods'>"+done.map(function(c){
return "<span class='mi-m done'>"+esc2(MI.modules[c[0]])+"</span>";}).join('')+"</div>";
if(!cells.length)h+="<div class='dempty'>Not enrolled on any module yet - enrolments appear here after the next refresh.</div>";
return h+"<button type='button' class='dlink' data-drill='"+esc2(l.email)+"'>Open full profile →</button></td></tr>";}
function renderModuleInsights(){
var learners=MI.learners;
if(cohortFilter)learners=learners.filter(function(l){return l.tags.indexOf(cohortFilter)>-1});
/* The picker lists only modules these learners are enrolled on. */
var enr={},unf={};
learners.forEach(function(l){l.m.forEach(function(c){enr[c[0]]=(enr[c[0]]||0)+1;if(c[1]<100)unf[c[0]]=(unf[c[0]]||0)+1;});});
var modIdx=miModule?MI.modules.indexOf(miModule):-1;
if(modIdx<0||!enr[modIdx]){miModule='';modIdx=-1;}
$('mi-module').innerHTML="<option value=''>All modules</option>"+MI.modules.map(function(t,i){
if(!enr[i])return '';
return "<option value='"+esc2(t)+"'"+(i===modIdx?' selected':'')+">"+esc2(t)+" ("+(unf[i]||0)+" not finished)</option>";}).join('');
var one=modIdx>=0&&miMode!=='grid';
var rows=[];
learners.forEach(function(l){
if(one){var c=miCell(l,modIdx);if(c)rows.push({l:l,c:c,out:c[1]<100,fin:c[1]>=100});}
else{var s=miStats(l);rows.push({l:l,s:s,out:s.out>0,fin:s.enrolled>0&&s.out===0});}});
var nAll=rows.length,nOut=rows.filter(function(x){return x.out}).length,nFin=rows.filter(function(x){return x.fin}).length;
var read;
if(one){var g1=rows.filter(function(x){return x.out&&x.c[1]>0}).length;
read='“'+miModule+'”: '+nAll+' enrolled - '+nFin+' finished ('+(nAll?Math.round(nFin*100/nAll):0)+'%), '+g1+' under way and '+(nOut-g1)+' not started.';}
else if(!nAll){read='No learners in this cohort yet - they appear here once they are added and enrolled.';}
else{var E=0,D=0,G=0;rows.forEach(function(x){E+=x.s.enrolled;D+=x.s.done;G+=x.s.going;});
read=nOut+' of these '+nAll+' learners have at least one enrolled module still to finish. '+fmtN(D)+' of '+fmtN(E)+' enrolled modules are complete ('+(E?Math.round(D*100/E):0)+'%); '+fmtN(G)+' are under way and '+fmtN(E-D-G)+' have not been started. Press a learner to see which.';}
$('mi-read').textContent=read;
var grid=miMode==='grid';
$('mi-list').hidden=grid;$('mi-grid').hidden=!grid;$('mi-csv').hidden=grid;$('trk-csv').hidden=!grid;
$('mi-module').hidden=grid;
document.querySelectorAll('#mi-mode .chip').forEach(function(ch){var on=ch.dataset.mm===miMode;
ch.classList.toggle('on',on);ch.setAttribute('aria-pressed',on?'true':'false');});
var counts={all:nAll,out:nOut,done:nFin};
document.querySelectorAll('#mi-chips .chip').forEach(function(ch){var k=ch.dataset.mi;
ch.classList.toggle('on',k===miFilter);ch.setAttribute('aria-pressed',k===miFilter?'true':'false');
ch.innerHTML=esc2({all:'All learners',out:'Not finished',done:'Finished'}[k])+' <i>'+counts[k]+'</i>';});
if(miFilter==='out')rows=rows.filter(function(x){return x.out});
if(miFilter==='done')rows=rows.filter(function(x){return x.fin});
rows.sort(function(a,b){
if(one)return miRank(a.c[1])-miRank(b.c[1])||b.c[1]-a.c[1]||a.l.name.localeCompare(b.l.name);
return b.s.out-a.s.out||b.s.going-a.s.going||a.l.name.localeCompare(b.l.name);});
if(grid){renderTracker(rows.map(function(x){return x.l}),nAll);return;}
var sig=miFilter+'|'+miModule+'|'+(cohortFilter||'');
if(sig!==miSig){miSig=sig;miShown=25;}
var total=rows.length;var visible=rows.slice(0,miShown);
renderMore('mi-more',total,visible.length,25,function(all){miShown=all?total:miShown+25;renderModuleInsights();});
$('mi-empty').hidden=total>0;
$('mi-head').parentElement.hidden=total===0;
if(!total)$('mi-empty').textContent=!nAll?'No learners here yet - they appear once they are added and enrolled on a module.':
miFilter==='out'?'Nobody in this filter has an unfinished module - every enrolled module is complete.':
miFilter==='done'?'Nobody in this filter has finished everything yet - pick Not finished to see what is left.':
'No learners match - pick a different filter.';
$('mi-head').innerHTML=one?
"<tr><th scope='col'>Learner</th><th scope='col'>Cohort</th><th scope='col'>Status</th><th scope='col'>Time on module</th><th scope='col'><span class='sr-only'>Open profile</span></th></tr>":
"<tr><th scope='col'>Learner</th><th scope='col'>Cohort</th><th scope='col'>Completed</th><th scope='col'>In progress</th><th scope='col'>Not started</th><th scope='col'>Flag</th></tr>";
$('mi-body').innerHTML=visible.map(function(x){var l=x.l;
/* The scope's own tag is on every learner here, so it says nothing -
 * leaving it out gives the two slots to their actual cohorts. */
var tags=l.tags.filter(function(t){return t!==DATA.scopedTag}).slice(0,2).map(function(t){return "<span class='dtag'>"+esc2(t)+"</span>"}).join(' ');
var who="<span><b>"+esc2(l.name)+"</b><br><span class='dmut'>"+esc2(l.email)+"</span></span>";
if(one){var p=x.c[1];
var st=p>=100?"<span class='dtag mi-done'>✓ Completed</span>":
p>0?"<span class='dtag mi-going'>⚑ In progress · "+p+"%</span>":"<span class='dtag warn'>⚑ Not started</span>";
return "<tr class='rowlink' data-drill='"+esc2(l.email)+"'><td data-k='Learner'>"+who+"</td><td data-k='Cohort'>"+tags+"</td>"+
"<td data-k='Status'>"+st+"</td><td data-k='Time on module'>"+(x.c[2]?fmtMins(x.c[2]):' - ')+"</td>"+
"<td class='mi-act'><button type='button' class='dlink'>View →</button></td></tr>";}
var s=x.s,open=!!miOpen[l.email],pct=s.enrolled?Math.round(s.done*100/s.enrolled):0;
var row="<tr class='rowlink mi-row"+(open?' open':'')+"' data-mi-row='"+esc2(l.email)+"'>"+
"<td data-k='Learner'><button type='button' class='mi-tog' aria-expanded='"+(open?'true':'false')+"'>"+
"<span class='mi-chev' aria-hidden='true'>"+(open?'▾':'▸')+"</span>"+who+"</button></td>"+
"<td data-k='Cohort'>"+tags+"</td>"+
"<td data-k='Completed'><span class='ms'>"+s.done+"/"+s.enrolled+"</span><i class='msb'><b style='width:"+pct+"%;background:#1A7649'></b></i></td>"+
"<td data-k='In progress'>"+(s.going?"<span class='dtag mi-going'>"+s.going+"</span>":"<span class='dmut'>0</span>")+"</td>"+
"<td data-k='Not started'>"+(s.todo?"<span class='dtag warn'>"+s.todo+"</span>":"<span class='dmut'>0</span>")+"</td>"+
"<td data-k='Flag'>"+(s.out?"<span class='dtag warn'>⚑ "+s.out+" to finish</span>":
s.enrolled?"<span class='dtag mi-done'>✓ All finished</span>":"<span class='dmut'>Not enrolled yet</span>")+"</td></tr>";
return open?row+miDetail(l):row;}).join('');
document.querySelectorAll('#mi-body [data-mi-row]').forEach(function(tr){
tr.onclick=function(){var e=tr.dataset.miRow;miOpen[e]=!miOpen[e];miFocus=e;renderModuleInsights();};
/* a re-render replaces the row: hand keyboard focus back to it */
if(miFocus===tr.dataset.miRow){miFocus=null;var b=tr.querySelector('.mi-tog');if(b){try{b.focus()}catch(e){}}}});
wireDrills();}
document.querySelectorAll('#mi-chips .chip').forEach(function(ch){
ch.addEventListener('click',function(){miFilter=ch.dataset.mi;if(MI)renderModuleInsights();});});
$('mi-module').addEventListener('change',function(){miModule=this.value;miOpen={};if(MI)renderModuleInsights();});
document.querySelectorAll('#mi-mode .chip').forEach(function(ch){
ch.addEventListener('click',function(){miMode=ch.dataset.mm;if(MI)renderModuleInsights();});});
/* Tracker: columns in programme order. Titles that start "Day 3",
 * "Week 2" or "Month 4" run in that order (days, then weeks, then
 * months); any other module follows, most finished first (ties A to Z).
 * Mirrors trackerOrder in lib/module-insights.ts. */
function trkStep(t){var m=/^\s*(day|week|month)\s*(\d+)/i.exec(t);if(!m)return null;
var u=m[1].toLowerCase();return [u==='day'?0:u==='week'?1:2,Number(m[2])];}
function trkOrder(learners){var en={},dn={};
learners.forEach(function(l){l.m.forEach(function(c){en[c[0]]=(en[c[0]]||0)+1;if(c[1]>=100)dn[c[0]]=(dn[c[0]]||0)+1;});});
return Object.keys(en).map(Number).sort(function(a,b){var ta=MI.modules[a],tb=MI.modules[b],sa=trkStep(ta),sb=trkStep(tb);
var az=ta.localeCompare(tb,'en-GB',{numeric:true,sensitivity:'base'});
if(sa&&sb)return sa[0]-sb[0]||sa[1]-sb[1]||az;if(sa||sb)return sa?-1:1;
return (dn[b]||0)-(dn[a]||0)||az;});}
/* a learner's cohort for sorting and the Cohort column: their tags
 * minus the scope's own tag, which every learner here carries */
function trkCohort(l){return l.tags.filter(function(t){return t!==DATA.scopedTag}).join(', ');}
function renderTracker(learners,nAll){
var order=trkOrder(learners);
var q=cohortFilter?'?cohort='+encodeURIComponent(cohortFilter):'';
$('trk-csv').setAttribute('href','/dashboard/tracker.xlsx'+q);
learners=learners.slice().sort(function(a,b){var ca=trkCohort(a),cb=trkCohort(b);
return ca.localeCompare(cb,'en-GB',{numeric:true})||a.name.localeCompare(b.name);});
var sig=miFilter+'|'+(cohortFilter||'');
if(sig!==trkSig){trkSig=sig;trkShown=40;}
var total=learners.length,visible=learners.slice(0,trkShown);
renderMore('trk-more',total,visible.length,40,function(all){trkShown=all?total:trkShown+40;renderModuleInsights();});
$('trk-empty').hidden=total>0&&order.length>0;
$('trk').hidden=!(total>0&&order.length>0);
if(!total||!order.length){$('trk-empty').textContent=!nAll?'No learners here yet - they appear once they are added and enrolled on a module.':
!order.length?'Nobody here is enrolled on a module yet - enrolments appear after the next refresh.':
'No learners match - pick a different filter.';$('trk').innerHTML='';return;}
var head="<thead><tr><th scope='col' class='trk-who'>Learner</th><th scope='col' class='trk-co'>Cohort</th>"+
order.map(function(i){var t=MI.modules[i];return "<th scope='col' class='trk-mh' title='"+esc2(t)+"'><span>"+esc2(t)+"</span></th>";}).join('')+"</tr></thead>";
var body="<tbody>"+visible.map(function(l){var by={};l.m.forEach(function(c){by[c[0]]=c;});
return "<tr><th scope='row' class='trk-who'><button type='button' class='trk-name' data-drill='"+esc2(l.email)+"'>"+
"<b>"+esc2(l.name)+"</b><span class='dmut'>"+esc2(l.email)+"</span></button></th>"+
"<td class='trk-co'>"+esc2(trkCohort(l))+"</td>"+
order.map(function(i){var c=by[i],t=esc2(MI.modules[i]);
if(!c)return "<td class='trk-c none' title='"+t+": not enrolled'><span class='sr-only'>Not enrolled</span></td>";
if(c[1]>=100)return "<td class='trk-c done' title='"+t+": completed'>✓<span class='sr-only'> Completed</span></td>";
if(c[1]>0)return "<td class='trk-c going' title='"+t+": in progress, "+c[1]+"%'>"+c[1]+"%<span class='sr-only'> in progress</span></td>";
return "<td class='trk-c todo' title='"+t+": not started'>Not started</td>";}).join('')+"</tr>";}).join('')+"</tbody>";
$('trk').innerHTML=head+body;
wireDrills();}
/* ---------- learner profile: central record + analysis ---------- */
function showProfile(r){
/* Back returns to where the provider came from - a profile opened
 * from Module insights must not drop them in the Students list. */
var BACK={home:'← Back to home',modules:'← Back to module insights',reflections:'← Back to reflections',students:'← Back to students'};
if(view!=='profile')profFrom=BACK[view]?view:'students';
$('prof-back').textContent=BACK[profFrom];
go('profile');
document.querySelectorAll('.dn[data-view]').forEach(function(b){b.classList.toggle('on',b.dataset.view===profFrom)});
$('dh-title').textContent=r.name;$('dh-sub').textContent=r.email;
var lg=r.learning,en=r.engagement;
var modPct=lg.enrolled?Math.round(lg.completed*100/lg.enrolled):0;
var tierChip=en.tier?("<span class='dtag "+(en.tier==='high'?'warn':'')+"'>"+
({high:'Needs a nudge',medium:'Cooling off',watch:'Watch',ok:'Engaged',new:'New starter'}[en.tier]||en.tier)+"</span>"):'';
var loginNote=en.daysSinceLogin===null?(en.tier?'Never logged in':' - '):
en.daysSinceLogin===0?'Active today':en.daysSinceLogin+' day'+(en.daysSinceLogin===1?'':'s')+' ago';
var mailHref="mailto:"+encodeURIComponent(r.email)+"?subject="+encodeURIComponent('Your Fledglings journey')+
(en.nudge?"&body="+encodeURIComponent(en.nudge):"");
function statCard(v,l,s,barPct,barCol){return "<div class='kpi'><div class='kpi-n'>"+v+"</div>"+
"<div class='kpi-l'>"+esc2(l)+"</div><div class='kpi-s'>"+esc2(s)+"</div>"+
(barPct!==null?"<div class='kpi-bar'><i style='width:"+barPct+"%;background:"+(barCol||'#13507F')+"'></i></div>":'')+"</div>";}
/* Their most specific cohort (fewest members) is the honest peer
 * group; a learner with no shared tag compares to the whole scope. */
var cohortTag=null,cohortN=Infinity;
(r.tags||[]).forEach(function(t){
var m=DATA.learners.filter(function(x){return x.tags.indexOf(t)>-1}).length;
if(m>1&&m<cohortN){cohortN=m;cohortTag=t;}});
var peers=cohortTag?DATA.learners.filter(function(x){return x.tags.indexOf(cohortTag)>-1}):DATA.learners;
var avgMods=peers.length?Math.round(peers.reduce(function(s,x){return s+x.learning.completed},0)*10/peers.length)/10:0;
var avgMins=peers.length?Math.round(peers.reduce(function(s,x){return s+x.learning.minutes},0)/peers.length):0;
function vsRow(label,mine,avg,fmtF){var mx=Math.max(mine,avg,1);
return "<div class='vs-row'><span class='vs-l'>"+esc2(label)+"</span>"+
"<div class='vs-b'><i style='width:"+Math.round(mine*100/mx)+"%;background:#13507F'></i></div><span class='vs-v'>"+esc2(fmtF(mine))+" <i>them</i></span>"+
"<div class='vs-b'><i style='width:"+Math.round(avg*100/mx)+"%;background:#C9C2BE'></i></div><span class='vs-v'>"+esc2(fmtF(avg))+" <i>"+(cohortTag?'cohort':'scope')+" avg</i></span></div>";}
$('prof-body').innerHTML=
"<div class='dcard dr-head'><div><b style='font-size:19px'>"+esc2(r.name)+"</b><br><span class='dmut'>"+esc2(r.email)+"</span> "+
"<span id='prof-tags'>"+r.tags.map(function(t){return "<span class='dtag'>"+esc2(t)+"</span>"}).join(' ')+"</span> "+tierChip+"</div></div>"+
"<div class='dcard' id='prof-group' hidden></div>"+
"<div class='kpigrid'>"+
statCard(lg.completed+"<small style='font-size:16px;color:#6D777F'>/"+lg.enrolled+"</small>",'Modules completed',lg.inProgress+' in progress · '+(cohortTag?'cohort':'scope')+' avg '+avgMods,modPct,'#1A7649')+
statCard(lg.minutes?fmtMins(lg.minutes):' - ','Time on the platform',(cohortTag?'cohort':'scope')+' avg '+fmtMins(avgMins),null)+
statCard("<span id='prof-rf-n'>…</span>",'Reflection answers','in their own words',null)+
statCard(esc2(loginNote),'Last active','on the platform',null)+
"</div>"+
"<div class='dcard'><h2>Against their cohort <span class='dtag'>"+esc2(cohortTag||'whole scope')+"</span>"+
"<span class='dmut' style='font-weight:500'> "+peers.length+" learners in the comparison</span></h2>"+
vsRow('Modules completed',lg.completed,avgMods,function(x){return String(x)})+
vsRow('Time on the platform',lg.minutes,avgMins,fmtMins)+
"</div>"+
"<div id='prof-flags'></div>"+
"<div class='dcard'><h2>Their modules</h2>"+
((lg.modules&&lg.modules.length)?"<div class='dr-mods' style='grid-template-columns:1fr'>"+lg.modules.map(function(m){
return "<div class='dr-mod'><span class='dr-mt"+(m.done?' done':'')+"' title='"+esc2(m.t)+"'>"+
(m.done?'✓ ':'')+esc2(m.t)+"</span>"+
"<i class='msb'><b style='width:"+m.p+"%;background:"+(m.done?'#1A7649':m.p>0?'#13507F':'#D8D2CE')+"'></b></i>"+
"<span class='dr-mp'>"+(m.mins?m.mins+'m':m.p+'%')+"</span></div>";}).join('')+"</div>"
:"<div class='dempty'>No module data yet - it lands with the morning refresh, or press Refresh data now.</div>")+"</div>"+
"<div class='dcard'><h2>What their reflections say <span class='dtag' id='prof-rf-count'></span></h2>"+
"<div id='prof-insight' aria-live='polite'><span class='dmut'>Reading their answers…</span></div></div>"+
"<div class='dr-acts'>"+
"<a class='dbtn ghost sm' href='"+mailHref+"'>✉ Email"+(en.nudge?' (nudge prefilled)':'')+"</a>"+
"<a class='dbtn ghost sm' href='/dashboard/reflections.csv'>⬇ All reflections (CSV)</a>"+
"</div>";
window.scrollTo({top:0,behavior:'smooth'});
renderGroupCard(r);
/* Deterministic crisis flags lead (duty of care, rule-based); the
 * count fills the stat card. */
fetch('/dashboard/learner-reflections?email='+encodeURIComponent(r.email))
.then(function(x){return x.json()}).then(function(rf){
if(!rf||!rf.ok){$('prof-rf-n').textContent=' - ';return;}
$('prof-rf-n').textContent=rf.count;$('prof-rf-count').textContent=rf.count+' answers';
if((rf.flags||[]).length){$('prof-flags').innerHTML=
"<div class='dcard dr-flagbox' style='margin-bottom:16px'><b>⚠ "+rf.flags.length+" answer"+(rf.flags.length===1?'':'s')+" worth a check-in</b>"+
rf.flags.map(function(f){return "<div class='dr-flag'><span class='dmut'>"+esc2(f.courseTitle)+" · "+esc2(cleanQ(f.question))+"</span>"+
"<div class='dr-fa'>“"+esc2(f.answer)+"”</div></div>";}).join('')+"</div>";}
else{$('prof-flags').innerHTML='';}})
.catch(function(){$('prof-rf-n').textContent=' - ';});
/* The AI read: a short summary plus only the answers that genuinely
 * stand out - bright spots and worries, five at most. */
fetch('/dashboard/learner-insight?email='+encodeURIComponent(r.email))
.then(function(x){return x.json()}).then(function(ins){
var el=$('prof-insight');if(!el)return;
if(!ins||!ins.ok||ins.status==='unavailable'){
el.innerHTML="<span class='dmut'>The read of their answers is unavailable just now - every answer is in the CSV below.</span>";return;}
if(ins.status==='too_few'){
el.innerHTML="<span class='dmut'>"+(ins.count===0?'No reflections submitted yet.':
'Only '+ins.count+' answer'+(ins.count===1?'':'s')+' so far - too few to read a pattern. They are in the CSV below.')+"</span>";return;}
var out='';
if(ins.summary)out+="<p class='ins-sum'>"+esc2(ins.summary)+"</p>";
var hls=ins.highlights||[];
if(hls.length){out+="<div class='ins-list'>"+hls.map(function(h){
var pos=h.kind==='positive';
return "<div class='ins-hl "+(pos?'pos':'con')+"'><span class='ins-k'>"+(pos?'✨ Bright spot':'⚠ Worth a word')+
(h.module?" <i>· "+esc2(h.module)+"</i>":'')+"</span>"+
quoteLine(h.quote)+
(h.note?"<div class='ins-n'>"+esc2(h.note)+"</div>":'')+"</div>";}).join('')+"</div>";}
/* An empty list says only that no answer is quoted here. The line
 * that used to sit here went on to describe how the learner was doing,
 * which an empty list cannot support. */
else{out+="<p class='dmut'>No single answer is picked out here. All "+ins.count+" are in the CSV below.</p>";}
el.innerHTML=out;})
.catch(function(){var el=$('prof-insight');
if(el)el.innerHTML="<span class='dmut'>Could not read their answers just now - the CSV below has all of them.</span>";});}

/* ---------- cohort groups: move a learner between the provider's own groups ---------- */
var GR=null,grLoading=null;
function loadGroups(){if(GR)return Promise.resolve(GR);if(grLoading)return grLoading;
grLoading=fetch('/dashboard/groups').then(function(x){return x.json()}).then(function(d){grLoading=null;
GR=(d&&d.groups)?d:{groups:[],canMove:false};return GR;}).catch(function(){grLoading=null;return {groups:[],canMove:false};});
return grLoading;}
function renderGroupCard(r){var card=$('prof-group');if(!card)return;
loadGroups().then(function(g){if(!$('prof-group')||$('prof-group')!==card)return;
if(!g.canMove||g.groups.length<2){card.hidden=true;return;}
var now=g.groups.filter(function(x){return r.tags.indexOf(x.title)>-1});
var others=g.groups.filter(function(x){return r.tags.indexOf(x.title)<0});
card.hidden=false;
card.innerHTML="<h2>Cohort group</h2>"+
"<div class='grp-now'><span class='dmut'>In:</span> "+(now.length?now.map(function(x){return "<span class='dtag'>"+esc2(x.title)+"</span>"}).join(' '):
"<span class='dmut'>none of your groups</span>")+"</div>"+
"<div class='grp-row'><label class='sr-only' for='grp-to'>Move to group</label>"+
"<select id='grp-to' class='dselect'><option value=''>Move to another group…</option>"+
others.map(function(x){return "<option value='"+esc2(x.id)+"'>"+esc2(x.title)+" ("+x.count+" learner"+(x.count===1?'':'s')+")</option>"}).join('')+"</select>"+
"<button type='button' class='dbtn ghost' id='grp-go' disabled>Move</button></div>"+
"<div id='grp-msg' aria-live='polite'></div>";
var sel=$('grp-to'),go=$('grp-go'),msg=$('grp-msg');
sel.onchange=function(){go.disabled=!sel.value;msg.innerHTML='';};
go.onclick=function(){var to=g.groups.find(function(x){return x.id===sel.value});if(!to)return;
var from=now.map(function(x){return x.title}).join(', ');
msg.innerHTML="<div class='grp-confirm'>Move <b>"+esc2(r.name)+"</b>"+(from?" from <b>"+esc2(from)+"</b>":'')+" to <b>"+esc2(to.title)+"</b>? "+
"This changes their group on the platform straight away. Their progress and answers stay as they are."+
"<div class='grp-row'><button type='button' class='dbtn navy' id='grp-yes'>Yes, move them</button>"+
"<button type='button' class='dbtn ghost' id='grp-no'>Cancel</button></div></div>";
$('grp-no').onclick=function(){msg.innerHTML='';sel.focus();};
var yes=$('grp-yes');yes.focus();
yes.onclick=function(){yes.disabled=true;yes.textContent='Moving…';$('grp-no').disabled=true;
fetch('/dashboard/groups/move',{method:'POST',headers:{'Content-Type':'application/json'},
body:JSON.stringify({email:r.email,groupId:to.id})}).then(function(x){return x.json().then(function(d){return {s:x.status,d:d}})})
.then(function(res){var d=res.d||{};
if(!d.ok){var why={already_there:'They are already in that group.',not_your_learner:'This learner is not in your cohort, so they cannot be moved from here.',
not_your_group:'That group belongs to another provider, so it cannot be used from here.',daily_limit:'You have reached today\'s limit for group moves - try again tomorrow, or email us the list.',
moves_off:'Group moves are switched off just now - email us the list and we will do it.',platform_add_failed:'The platform did not accept the move, so nothing has changed. Try again in a minute.'}[d.error]||
'The move did not go through, so nothing has changed. Try again in a minute.';
msg.innerHTML="<div class='grp-err'>"+esc2(why)+"</div>";return;}
r.tags=d.tags;var row=(DATA.learners||[]).find(function(x){return x.email===r.email});if(row)row.tags=d.tags;
var pt=$('prof-tags');if(pt)pt.innerHTML=d.tags.map(function(t){return "<span class='dtag'>"+esc2(t)+"</span>"}).join(' ');
if(MI){var ml=MI.learners.find(function(x){return x.email===r.email});if(ml)ml.tags=d.tags;}
miStale=true;
GR.groups.forEach(function(x){if(x.title===d.joined)x.count++;if((d.left||[]).indexOf(x.title)>-1)x.count=Math.max(0,x.count-1);});
renderGroupCard(r);
setTimeout(function(){var m=$('grp-msg');if(m)m.innerHTML="<div class='grp-done'>✓ Moved to "+esc2(d.joined)+
((d.stuck||[]).length?". They are still listed in "+esc2(d.stuck.join(', '))+" on the platform - we will tidy that up.":'')+"</div>";},0);})
.catch(function(){msg.innerHTML="<div class='grp-err'>Could not reach the server, so nothing has changed. Check your connection and try again.</div>";});};};});}

function renderCohorts(){var tags=DATA.tags||[];
$('co-empty').hidden=tags.length>0;
/* Side-by-side averages - the comparison the founder asked for. One
 * shared row order across all three charts so a tap always means the
 * same cohort. */
var stats=tags.map(function(t){
var m=DATA.learners.filter(function(r){return r.tags.indexOf(t.tag)>-1});
var n=m.length||1;
return {tag:t.tag,n:m.length,
avgMods:Math.round(m.reduce(function(s,r){return s+r.learning.completed},0)*10/n)/10,
avgMins:Math.round(m.reduce(function(s,r){return s+r.learning.minutes},0)/n),
activeN:m.filter(function(r){return r.engagement.daysSinceLogin!==null&&r.engagement.daysSinceLogin<=7}).length};});
$('co-compare').hidden=stats.length<2;
if(stats.length>=2){
var maxMods=Math.max.apply(null,stats.map(function(s){return s.avgMods}).concat([1]));
var maxMins=Math.max.apply(null,stats.map(function(s){return s.avgMins}).concat([1]));
$('cmp-mods').innerHTML=hbar(stats.map(function(s){return {l:s.tag,v:s.avgMods,r:s.avgMods+' per learner',c:'#1A7649'};}),maxMods);
$('cmp-time').innerHTML=hbar(stats.map(function(s){return {l:s.tag,v:s.avgMins,r:fmtMins(s.avgMins)+' per learner',c:'#13507F'};}),maxMins);
$('cmp-active').innerHTML=hbar(stats.map(function(s){return {l:s.tag,v:s.n?Math.round(s.activeN*100/s.n):0,r:s.activeN+' of '+s.n,c:'#ED9249'};}),100);
['cmp-mods','cmp-time','cmp-active'].forEach(function(id){
$(id).querySelectorAll('.hb').forEach(function(el,i){
el.style.cursor='pointer';el.setAttribute('role','button');el.setAttribute('tabindex','0');
function open(){cohortFilter=stats[i].tag;go('students');}
el.onclick=open;el.onkeydown=function(ev){if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();open();}};});});}
$('co-grid').innerHTML=tags.map(function(t){
var members=DATA.learners.filter(function(r){return r.tags.indexOf(t.tag)>-1});
var activeWk=members.filter(function(r){return r.engagement.daysSinceLogin!==null&&r.engagement.daysSinceLogin<=7}).length;
var neverIn=members.filter(function(r){return r.engagement.daysSinceLogin===null}).length;
var coInactive=members.filter(isInactive).length;
var mc=members.reduce(function(s,r){return s+r.learning.completed},0);
var me=members.reduce(function(s,r){return s+r.learning.enrolled},0);
var mp=me?Math.round(mc*100/me):0;
return "<div class='dcard cocard'><div class='co-t'>"+esc2(t.tag)+"</div>"+
"<div class='co-n'>"+members.length+"</div><div class='kpi-s'>learners</div>"+
"<div class='co-row'><span>Modules completed</span><b>"+mc+"/"+me+"</b></div>"+
"<i class='msb wide'><b style='width:"+mp+"%;background:#1A7649'></b></i>"+
"<div class='co-row'><span>Active this week</span><b>"+activeWk+"</b></div>"+
"<div class='co-row'><span>Never logged in</span><b"+(neverIn?" style='color:#B93A22'":"")+">"+neverIn+"</b></div>"+
"<div class='co-row'><span>Inactive - no progress</span><b"+(coInactive?" style='color:#B93A22'":"")+">"+coInactive+"</b></div>"+
"<button type='button' class='dbtn ghost co-view' data-cohort='"+esc2(t.tag)+"'>View students →</button></div>";}).join('');
document.querySelectorAll('[data-cohort]').forEach(function(b){b.onclick=function(){
cohortFilter=b.dataset.cohort;go('students');};});}
/* ---------- reflections (lazy) ---------- */
var REF=null,refLoading=false;
/* The AI read of written answers: check-ins, adjustments, wins. */
var SCAN=null,scanLoading=false;
function loadScan(){if(SCAN){renderScan();return;}
if(scanLoading)return;scanLoading=true;
fetch('/portal/reflection-scan').then(function(r){return r.json()}).then(function(d){
scanLoading=false;SCAN=d&&d.ok?d:{status:'unavailable'};renderScan();})
.catch(function(){scanLoading=false;SCAN={status:'unavailable'};renderScan();});}
function renderScan(){var el=$('rf-scan');if(!el||!SCAN)return;
var d=SCAN;
if(d.status==='too_few'){el.innerHTML="<p class='dmut' style='margin-top:12px'>Only "+fmtN(d.scanned||0)+" written answers so far - the deeper read starts once learners write more.</p>";return;}
if(d.status!=='ready'){el.innerHTML="<p class='dmut' style='margin-top:12px'>The written-answer read is unavailable just now - leave this tab and come back to retry.</p>";return;}
function inCoh(em){if(!cohortFilter)return true;
var r=DATA&&DATA.learners.find(function(x){return x.email.toLowerCase()===String(em).toLowerCase()});
return !!(r&&r.tags.indexOf(cohortFilter)>-1);}
function block(title,cls,items,empty){
var list=(items||[]).filter(function(h){return inCoh(h.email)});
return "<h3 class='scan-h'>"+title+"</h3>"+(list.length?"<div class='ins-list'>"+list.map(function(h){
var inRows=DATA&&DATA.learners.some(function(r){return r.email.toLowerCase()===h.email.toLowerCase()});
var sev=h.severity==='concern'?"<span class='dtag warn'>follow up today</span> ":h.severity==='monitor'?"<span class='dtag'>check in</span> ":'';
return "<div class='ins-hl "+cls+"'><span class='ins-k'>"+sev+esc2(h.email)+(h.module?" <i>· "+esc2(h.module)+"</i>":'')+"</span>"+
quoteLine(h.quote)+
(h.why?"<div class='ins-n'>"+esc2(h.why)+"</div>":'')+
(inRows?"<div class='rf-acts'><button type='button' class='dlink' data-drill='"+esc2(h.email)+"'>View student →</button></div>":'')+
"</div>";}).join('')+"</div>":"<p class='dmut'>"+empty+"</p>");}
el.innerHTML=
"<p class='dmut' style='margin-top:12px;font-size:12.5px'>Every one of the "+fmtN(d.scanned)+" written answers was read against KCSIE-aligned safeguarding indicators, Equality Act reasonable-adjustment duties and strengths-based feedback practice"+(d.batches>1?' ('+d.batches+' reads)':'')+
(d.ranAt?". Last deep read "+new Date(d.ranAt).toLocaleDateString('en-GB',{day:'numeric',month:'short'})+" - it refreshes every Monday morning; crisis patterns still run on every data sweep.":".")+"</p>"+
/* "Nothing met the rubric" is only said of a read made with the
 * word-level quote check (reader 2). An earlier read dropped any entry
 * whose quote differed by a character, so an empty list from one of
 * those is not an all-clear and is not described as one. */
block('⚠ Worth a check-in','con',d.safeguarding,d.reader>=2
?'Nothing met the safeguarding rubric across the '+fmtN(d.scanned)+' written answers read.'
:'This read has no safeguarding quotes to show. The read on Monday checks every answer again.')+
block('🛟 Reasonable adjustments to consider','adj',d.adjustments,'No support needs surfaced in the written answers.')+
block('✨ Positive reinforcement to pass on','pos',d.positives,'No standout answers yet.');
/* The header chip is set from the crisis-pattern layer alone, so an
 * "all clear" there would sit beside AI-read cards that say "follow
 * up today" - escalate the chip once the deeper read lands (never
 * downgrade an open crisis count). */
var chip=$('rf-flags-count');
if(chip&&chip.textContent==='all clear'){
var sg=(d.safeguarding||[]).filter(function(h){return inCoh(h.email)});
if(sg.length){var con=sg.filter(function(h){return h.severity==='concern'}).length;
chip.className='dtag warn';
chip.textContent=con?con+' to follow up today':sg.length+' to check in';}}
wireDrills();}
function loadReflections(){if(REF){renderReflections();return;}
if(refLoading)return;refLoading=true;
fetch('/portal/reflections').then(function(r){return r.json()}).then(function(d){
refLoading=false;if(d&&!d.error){REF=d;renderReflections();
/* the sweep builds incrementally - poll while building */
if(d.status==='building'&&d.responsesEnabled!==false){setTimeout(function(){REF=null;loadReflections()},4000);}}
else{$('rf-loading').innerHTML="<div class='dempty'>Could not load reflections - refresh to retry.</div>";}})
.catch(function(){refLoading=false;
$('rf-loading').innerHTML="<div class='dempty'>Could not reach the reflections service.</div>";});}
/* ---------- reflections by learner ---------- */
/* Pick a learner, read only their answers. The list is built from the
 * counts shipped with the reflections payload; one learner's answers
 * are fetched when they are opened and kept for the session. */
var rflEmail=null,rflFilter='with',rflSearch='',rflShown=25,rflSig='',rflOpenMod=null,RFL_CACHE={},rflLoading=null;
/* this year's dates drop the year - shorter, and it fits a phone column */
function rflDate(secs){if(!secs)return ' - ';var dt=new Date(secs*1000);
var o={day:'numeric',month:'short'};if(dt.getFullYear()!==new Date().getFullYear())o.year='numeric';
return dt.toLocaleDateString('en-GB',o);}
/* A question title as a provider should read it. The form builder
 * labels some titles with its own field type - plumbing, not part of
 * what the learner was asked - and the questions are our own copy, so
 * the house rule on long dashes applies (lib/safety.ts plainDashes).
 * Learners' answers never pass through here: their words stay theirs. */
var LONG_DASH=String.fromCharCode(8212);
function cleanQ(q){return String(q||'').replace(/\s*\(Embed\)\s*$/i,'')
.split(LONG_DASH).map(function(part){return part.trim()}).join(' - ');}
function rflPeople(){
var by={};(REF.byLearner||[]).forEach(function(b){by[b[0]]={n:b[1],last:b[2]}});
var seen={},out=[];
DATA.learners.forEach(function(r){var k=r.email.toLowerCase();seen[k]=1;var b=by[k]||{n:0,last:null};
out.push({email:r.email,name:r.name,tags:r.tags,n:b.n,last:b.last});});
/* answers written by someone since removed from the roster are still
 * part of the record */
Object.keys(by).forEach(function(k){if(!seen[k])out.push({email:k,name:k,tags:[],n:by[k].n,last:by[k].last});});
return out;}
function renderRfLearners(){
if(!REF||!DATA)return;
if(rflEmail){$('rfl-list').hidden=true;$('rfl-one').hidden=false;
/* fresh data dropped this learner's cached answers: read them again */
if(!RFL_CACHE[rflEmail]&&rflLoading!==rflEmail)renderRfOne();
return;}
$('rfl-list').hidden=false;$('rfl-one').hidden=true;
var people=rflPeople();
if(cohortFilter)people=people.filter(function(p){return p.tags.indexOf(cohortFilter)>-1});
var nWith=people.filter(function(p){return p.n>0}).length;
$('rfl-count').textContent=nWith+' of '+people.length+' have written answers';
var q=rflSearch.trim().toLowerCase();
var counts={'with':nWith,'none':people.length-nWith};
document.querySelectorAll('#rfl-chips .chip').forEach(function(ch){var k=ch.dataset.rflf;
var on=!q&&k===rflFilter;
ch.classList.toggle('on',on);ch.setAttribute('aria-pressed',on?'true':'false');
ch.innerHTML=esc2(k==='with'?'With answers':'No answers yet')+' <i>'+counts[k]+'</i>';});
/* a search looks across everyone - the tutor is after a person, not
 * a filter */
var rows=q?people.filter(function(p){return (p.name+' '+p.email).toLowerCase().indexOf(q)>-1})
:people.filter(function(p){return rflFilter==='with'?p.n>0:p.n===0});
rows.sort(function(a,b){return (b.last||0)-(a.last||0)||a.name.localeCompare(b.name)});
var sig=rflFilter+'|'+q+'|'+(cohortFilter||'');
if(sig!==rflSig){rflSig=sig;rflShown=25;}
var total=rows.length,visible=rows.slice(0,rflShown);
renderMore('rfl-more',total,visible.length,25,function(all){rflShown=all?total:rflShown+25;renderRfLearners();});
$('rfl-empty').hidden=total>0;$('rfl-table').hidden=total===0;
if(!total)$('rfl-empty').textContent=q?'No learner matches that search - check the spelling or clear it.':
rflFilter==='with'?'No written answers yet - learners appear here once they finish their first reflection.':
'Every learner here has written at least one answer.';
$('rfl-body').innerHTML=visible.map(function(p){
var tags=p.tags.filter(function(t){return t!==DATA.scopedTag}).slice(0,2).map(function(t){return "<span class='dtag'>"+esc2(t)+"</span>"}).join(' ');
var who="<span><b>"+esc2(p.name)+"</b>"+(p.name!==p.email?"<br><span class='dmut'>"+esc2(p.email)+"</span>":'')+"</span>";
if(!p.n)return "<tr><td data-k='Learner'>"+who+"</td><td data-k='Cohort'>"+tags+"</td>"+
"<td data-k='Answers'><span class='dmut'>0</span></td><td data-k='Last answered'><span class='dmut'>Nothing yet</span></td><td></td></tr>";
return "<tr class='rowlink' data-rflopen='"+esc2(p.email)+"'><td data-k='Learner'>"+who+"</td><td data-k='Cohort'>"+tags+"</td>"+
"<td data-k='Answers'><span class='ms'>"+p.n+"</span></td><td data-k='Last answered'>"+esc2(rflDate(p.last))+"</td>"+
"<td class='mi-act'><button type='button' class='dlink'>Read →</button></td></tr>";}).join('');
document.querySelectorAll('#rfl-body [data-rflopen]').forEach(function(tr){
tr.onclick=function(){rflEmail=tr.dataset.rflopen;rflOpenMod=null;renderRfOne();};});}
function renderRfOne(){
var email=rflEmail;$('rfl-list').hidden=true;var el=$('rfl-one');el.hidden=false;
var person=DATA.learners.find(function(x){return x.email.toLowerCase()===email.toLowerCase()});
var name=person?person.name:email;
function frame(inner,count){
el.innerHTML="<button type='button' class='dlink' id='rfl-back'>← All learners</button>"+
"<div class='cardhead' style='margin-top:6px'><h2>"+esc2(name)+
(count!==null?" <span class='dtag'>"+count+" answer"+(count===1?'':'s')+"</span>":'')+"</h2>"+
(person?"<button type='button' class='dbtn ghost sm' data-drill='"+esc2(person.email)+"'>Open full profile →</button>":'')+"</div>"+
(name!==email?"<div class='dmut' style='margin-bottom:12px'>"+esc2(email)+"</div>":'')+inner;
$('rfl-back').onclick=function(){rflEmail=null;renderRfLearners();};
wireDrills();}
function paint(rf){
var rows=rf.rows||[];
/* one block per module, most recently answered first */
var mods={},order=[];
rows.forEach(function(r){var t=r.courseTitle||'Other';
if(!mods[t]){mods[t]={t:t,rows:[],last:0};order.push(mods[t]);}
mods[t].rows.push(r);if((r.submittedAt||0)>mods[t].last)mods[t].last=r.submittedAt||0;});
order.sort(function(a,b){return b.last-a.last||a.t.localeCompare(b.t)});
if(rflOpenMod===null&&order.length)rflOpenMod=order[0].t;
var KIND={pre:0,post:1};
function kindRank(k){return KIND[k]===undefined?2:KIND[k];}
var h='';
if((rf.flags||[]).length)h+="<div class='dr-flagbox'><b>⚠ "+rf.flags.length+" answer"+(rf.flags.length===1?'':'s')+" worth a check-in</b>"+
rf.flags.map(function(f){return "<div class='dr-flag'><span class='dmut'>"+esc2(f.courseTitle)+" · "+esc2(cleanQ(f.question))+"</span>"+
"<div class='dr-fa'>“"+esc2(f.answer)+"”</div></div>";}).join('')+"</div>";
h+=order.map(function(m,i){var open=m.t===rflOpenMod;
/* before, then after, then anything else - each in the order written */
var items=m.rows.slice().sort(function(a,b){return kindRank(a.kind)-kindRank(b.kind)||(a.submittedAt||0)-(b.submittedAt||0)});
return "<div class='rfl-mod"+(open?' open':'')+"'><button type='button' class='rfl-modh' data-rflmod='"+i+"' aria-expanded='"+(open?'true':'false')+"'>"+
"<span class='mi-chev' aria-hidden='true'>"+(open?'▾':'▸')+"</span><b>"+esc2(m.t)+"</b>"+
"<span class='dmut'>"+m.rows.length+" answer"+(m.rows.length===1?'':'s')+(m.last?' · '+esc2(rflDate(m.last)):'')+"</span></button>"+
(open?"<div class='rfl-qa'>"+items.map(function(r){
var k=r.kind==='pre'?'Before the module':r.kind==='post'?'After the module':(r.unitTitle||'During the module');
return "<div class='rfl-item'><div class='rfl-k'><span class='dtag'>"+esc2(k)+"</span>"+
(r.submittedAt?"<span class='dmut'>"+esc2(rflDate(r.submittedAt))+"</span>":'')+"</div>"+
"<div class='rf-q'>"+esc2(cleanQ(r.question))+"</div><div class='rf-a'>"+esc2(r.answer)+"</div></div>";}).join('')+"</div>":'')+"</div>";}).join('');
if(!rows.length)h+="<div class='dempty'>No written answers on record for this learner yet - they appear after their first reflection.</div>";
if(rf.count>rows.length)h+="<p class='dmut' style='margin-top:10px'>Showing the newest "+rows.length+" of "+rf.count+" answers - the Excel download has every one.</p>";
frame(h,rf.count);
el.querySelectorAll('[data-rflmod]').forEach(function(b){b.onclick=function(){
var idx=Number(b.dataset.rflmod),t=order[idx].t;rflOpenMod=rflOpenMod===t?'':t;paint(rf);
/* the re-render replaced the button: hand keyboard focus back */
var again=el.querySelectorAll('[data-rflmod]')[idx];if(again){try{again.focus()}catch(e){}}};});}
if(RFL_CACHE[email]){paint(RFL_CACHE[email]);return;}
frame("<div class='dempty'>Reading their answers…</div>",null);
rflLoading=email;
fetch('/dashboard/learner-reflections?all=1&email='+encodeURIComponent(email))
.then(function(x){return x.json()}).then(function(rf){
if(rflLoading===email)rflLoading=null;
if(rflEmail!==email)return;
if(!rf||!rf.ok){frame("<div class='dempty'>Could not load their answers - go back and try again, or reload the page.</div>",null);return;}
RFL_CACHE[email]=rf;paint(rf);})
.catch(function(){if(rflLoading===email)rflLoading=null;
if(rflEmail===email)frame("<div class='dempty'>Could not reach the reflections service - check your connection and try again.</div>",null);});}
$('rfl-search').addEventListener('input',function(){rflSearch=this.value;renderRfLearners();});
document.querySelectorAll('#rfl-chips .chip').forEach(function(ch){ch.addEventListener('click',function(){
/* picking a group ends a search - the two would otherwise disagree */
rflFilter=ch.dataset.rflf;rflSearch='';$('rfl-search').value='';renderRfLearners();});});
var scoreUnitFilter=null;
var scoreShown=12,scoreSig='';
var rfDeckIdx=null;
function renderReflections(){var d=REF;if(!d)return;
$('rf-loading').hidden=true;
var gated=d.responsesEnabled===false;
$('rf-gate').hidden=!gated;
$('rf-building').hidden=gated||d.status!=='building';
$('rf-ready').hidden=gated||d.status==='building';
if(gated){var hq=d.scoped===null;
$('rf-gate-hq').hidden=!hq;
if(hq){$('rf-gate-title').textContent='One switch left to flip';
$('rf-gate-body').textContent='Every module already collects a written self-reflection before and after. Reading the answers needs one switch at the platform supplier - send them the message below and this page fills itself in, nothing to rebuild.';
$('rf-ask').value=d.reason||'';
$('rf-copy').onclick=function(){var ta=$('rf-ask');ta.select();
try{navigator.clipboard.writeText(ta.value);}catch(e){document.execCommand('copy');}
$('rf-copy').textContent='Copied ✓';setTimeout(function(){$('rf-copy').textContent='Copy message for platform support'},1600);};}
var cov=(d.coverage||[]).filter(function(cv){return cv.preTitle||cv.postTitle}).length;
$('rf-coverage-note').textContent=cov?cov+' modules already have their reflection questions matched and waiting.':'';
return;}
if(d.status==='building'){var p=d.progress||{done:0,total:1};
$('rf-progress').textContent='Swept '+p.done+' of '+p.total+' modules so far - this page updates itself.';
$('rf-progress-bar').style.width=Math.round(p.done*100/Math.max(1,p.total))+'%';return;}
/* Bars only where a real ratio exists - a full bar under a raw count
 * fakes a target. */
countUp($('rf-pre'),d.preCount||0);$('rf-pre-bar').parentElement.style.display='none';
countUp($('rf-post'),d.postCount||0);
$('rf-post-bar').style.width=(d.preCount?Math.round((d.postCount||0)*100/d.preCount):0)+'%';
countUp($('rf-raw'),d.rawCount||0);$('rf-raw-bar').parentElement.style.display='none';
/* voice of the learner - words, ratings and asks */
var ins=d.insights||{descriptors:[],experience:[],requests:[]};
var words=ins.descriptors||[],exper=ins.experience||[],asks=ins.requests||[];
$('rf-voice-card').hidden=!(words.length||exper.length);
if(words.length){var topN=words[0].count;
$('rf-words').innerHTML=hbar(words.map(function(w){
return {l:w.word,v:w.count,r:w.count+(w.forms.length>1?' · '+w.forms.slice(1).join(', '):''),
c:'#13507F'};}),topN);}
else{$('rf-words').innerHTML="<div class='dempty'>No written answers yet - this fills as learners reflect in their own words.</div>";}
if(exper.length){$('rf-experience').innerHTML=hbar(exper.map(function(e){
return {l:e.label,v:e.pct,r:e.pct+'% · '+e.responses+' rating'+(e.responses===1?'':'s'),c:band(e.pct)};}),100);}
else{$('rf-experience').innerHTML="<div class='dempty'>No experience ratings yet - they appear with the first post-module reflections.</div>";}
$('rf-asks-card').hidden=asks.length===0;
var asksTotal=ins.requestsTotal||asks.length;
$('rf-asks-count').textContent=asks.length?(asksTotal>asks.length?'showing '+asks.length+' of '+asksTotal:asks.length+' asks'):'';
$('rf-asks').innerHTML=asks.map(function(a){
return "<div class='rf-ask-item'><div class='rf-a'>“"+esc2(a.text)+"”</div>"+
"<div class='dmut'>"+esc2(a.courseTitle)+(a.submittedAt?' · '+new Date(a.submittedAt*1000).toLocaleDateString('en-GB',{day:'numeric',month:'short'}):'')+"</div></div>";}).join('');
$('rf-asks-more').hidden=asksTotal<=asks.length;
$('rf-asks-more').textContent='Newest '+asks.length+' shown here - all '+asksTotal+' are in the CSV.';
/* The cohort filter follows here too: flags and the answer sample are
 * per-learner (filterable); the counters and charts are scope-wide
 * aggregates, and the note says so instead of pretending. */
function inCohortEmail(em){if(!cohortFilter)return true;
var r=DATA&&DATA.learners.find(function(x){return x.email.toLowerCase()===String(em).toLowerCase()});
return !!(r&&r.tags.indexOf(cohortFilter)>-1);}
$('rf-cohort-note').hidden=!cohortFilter;
if(cohortFilter)$('rf-cohort-note').textContent='Cohort “'+cohortFilter+'” - wellbeing flags and the answer sample below are filtered to this cohort; the three counters and the charts cover your whole scope.';
var flags=(d.flags||[]).filter(function(f){return inCohortEmail(f.email)}).sort(function(a,b){return (a.acked?1:0)-(b.acked?1:0)});
var open=flags.filter(function(f){return !f.acked}).length;
/* Worry leads unconditionally: the card is always in the deck and
 * always opens first - an all-clear is information too. */
$('rf-flags-empty').hidden=flags.length>0;
$('rf-flags-count').className='dtag'+(open?' warn':'');
$('rf-flags-count').textContent=flags.length===0?'all clear':open?open+' to review':'all checked in';
$('rf-flags').innerHTML=flags.map(function(f,i){
var inRows=DATA&&DATA.learners.some(function(r){return r.email===f.email});
return "<div class='rf-flag"+(f.acked?' acked':'')+"' id='rff-"+i+"'><b>"+esc2(f.email)+"</b> · "+esc2(f.courseTitle)+
"<div class='rf-q'>"+esc2(cleanQ(f.question))+"</div><div class='rf-a'>“"+esc2(f.answer)+"”</div>"+
"<div class='rf-acts'>"+
(inRows?"<button type='button' class='dlink' data-drill='"+esc2(f.email)+"'>View student →</button>":
"<a class='dlink' href='mailto:"+encodeURIComponent(f.email)+"'>Email student</a>")+
(f.acked?"<span class='rf-done'>✓ Checked in</span>":
"<button type='button' class='dlink' data-ack='"+esc2(f.key||'')+"' data-i='"+i+"'>Mark checked-in</button>")+
"</div></div>";}).join('');
document.querySelectorAll('[data-ack]').forEach(function(b){b.onclick=function(){
b.disabled=true;
fetch('/portal/reflections/ack',{method:'POST',headers:{'Content-Type':'application/json'},
body:JSON.stringify({key:b.dataset.ack})}).then(function(r){return r.json()}).then(function(res){
if(res&&res.ok){var f=(REF.flags||[]).filter(function(x){return x.key===b.dataset.ack})[0];
if(f)f.acked=true;renderReflections();}else{b.disabled=false;}})
.catch(function(){b.disabled=false;});};});
wireDrills();
var shifts=(d.shifts||[]).filter(function(s){return s.preAvgPct!==null||s.postAvgPct!==null});
$('rf-shifts').innerHTML=shifts.length?shifts.map(function(s){
var pre=s.preAvgPct===null?0:s.preAvgPct,post=s.postAvgPct===null?0:s.postAvgPct;
var up=s.shift!==null&&s.shift>=0;
return "<div class='sh-row'><span class='sh-l' title='"+esc2(s.courseTitle)+"'>"+esc2(s.courseTitle)+"</span>"+
"<div class='sh-t'><i class='sh-pre' style='width:"+pre+"%'></i>"+
"<i class='sh-post' style='width:"+post+"%"+(s.shift!==null&&s.shift<0?";background:#9A5812":"")+"'></i>"+
(s.preAvgPct===null?'':"<b class='sh-mark' style='left:"+pre+"%'></b>")+"</div>"+
"<span class='sh-v'>"+(s.preAvgPct===null?' - ':s.preAvgPct+'%')+" → "+(s.postAvgPct===null?' - ':s.postAvgPct+'%')+
(s.shift===null?'':" <b class='"+(up?'up':'down')+"'>"+(up?'+':'')+s.shift+"</b>")+"</span>"+
"<span class='dmut'>"+s.preCount+" before · "+s.postCount+" after</span></div>";}).join('')
:"<div class='dempty'>No before-and-after ratings yet - the chart appears once learners rate themselves in a module.</div>";
/* ---------- knowledge-check scores: chips + one dense table, not a
 * wall of cards (founder, 2026-10-28) ---------- */
var az=d.assessments||{flagged:[],units:[],thresholdPct:60};
var azAll=(az.flagged||[]).filter(function(r){return inCohortEmail(r.email)});
$('rf-scores-card').hidden=false;
$('rf-scores-count').className='dtag'+(azAll.length?' warn':'');
$('rf-scores-count').textContent=azAll.length?azAll.length+' under '+az.thresholdPct+'%':'all clear';
$('rf-scores-note').textContent=(az.units&&az.units.length)
?'A learner is listed when their latest attempt scores under '+az.thresholdPct+'% - resits replace earlier scores. Pick a check to narrow the list.'
:'Scores appear here once learners take the knowledge checks inside the modules.';
var azByUnit={};azAll.forEach(function(r){azByUnit[r.unitTitle]=(azByUnit[r.unitTitle]||0)+1});
var azUnits=Object.keys(azByUnit).sort(function(a,b){return azByUnit[b]-azByUnit[a]});
if(scoreUnitFilter&&!azByUnit[scoreUnitFilter])scoreUnitFilter=null;
$('rf-score-chips').innerHTML=azUnits.length<2?'':[
"<button type='button' class='chip"+(scoreUnitFilter?'':' on')+"' data-su=''>All ("+azAll.length+")</button>"
].concat(azUnits.map(function(u){
return "<button type='button' class='chip"+(scoreUnitFilter===u?' on':'')+"' data-su='"+esc2(u)+"'>"+esc2(u)+" ("+azByUnit[u]+")</button>";})).join('');
document.querySelectorAll('#rf-score-chips .chip').forEach(function(ch){
ch.setAttribute('aria-pressed',ch.classList.contains('on')?'true':'false');
ch.onclick=function(){scoreUnitFilter=ch.dataset.su||null;renderReflections();};});
var azShown=scoreUnitFilter?azAll.filter(function(r){return r.unitTitle===scoreUnitFilter}):azAll;
var scoreSigNow=(scoreUnitFilter||'')+'|'+(cohortFilter||'');
if(scoreSigNow!==scoreSig){scoreSig=scoreSigNow;scoreShown=12;}
var azTotal=azShown.length;
renderMore('rf-scores-more',azTotal,Math.min(scoreShown,azTotal),12,function(all){scoreShown=all?azTotal:scoreShown+12;renderReflections();});
azShown=azShown.slice(0,scoreShown);
$('rf-scores').innerHTML=azShown.map(function(r){
var inRows=DATA&&DATA.learners.some(function(x){return x.email===r.email});
var col=r.pct<40?'#B93A22':'#9A5812';
return "<tr"+(inRows?" data-drill='"+esc2(r.email)+"' class='rowlink'":'')+">"+
"<td><b>"+esc2(r.email)+"</b></td>"+
"<td><span class='dmut'>"+esc2(r.courseTitle)+"</span><br>"+esc2(r.unitTitle)+"</td>"+
"<td><span class='ms' style='color:"+col+";font-weight:800'>"+r.pct+"%</span> <span class='dmut'>"+r.got+"/"+r.max+"</span></td>"+
"<td>"+r.attempts+"</td>"+
"<td class='dmut'>"+(r.submittedAt?new Date(r.submittedAt*1000).toLocaleDateString('en-GB',{day:'numeric',month:'short'}):' - ')+"</td>"+
"<td>"+(inRows?"<button type='button' class='dlink' data-drill='"+esc2(r.email)+"'>View →</button>":'')+"</td></tr>";}).join('');
$('rf-scores-empty').hidden=azShown.length>0;
$('rf-scores-empty').textContent=(az.units&&az.units.length)?"✅ Nobody's latest attempt is under "+az.thresholdPct+"% - nothing to flag.":"No knowledge-check attempts on record yet.";
$('rf-score-units').innerHTML=(az.units&&az.units.length)?hbar(az.units.slice(0,12).map(function(u){
return {l:u.courseTitle+' - '+u.unitTitle,v:u.avgPct,r:u.avgPct+'% ('+u.learners+')',c:u.avgPct<60?'#B93A22':u.avgPct<75?'#ED9249':'#1A7649'};}),100)
:"<div class='dempty'>Averages appear with the first attempts.</div>";
wireDrills();
/* A sample only - the full record is the Excel download, per the
 * founder: browse a taste here, download everything. */
var recent=(d.recent||[]).filter(function(rr){return inCohortEmail(rr.email)}).slice(0,10);
$('rf-recent-empty').hidden=recent.length>0;
$('rf-recent-note').textContent=recent.length?('the newest '+recent.length+' of '+fmtN(d.rawCount||recent.length)+' - the Excel download has every answer'):'';
$('rf-recent').innerHTML=recent.map(function(r){
return "<tr><td class='dmut'>"+esc2(r.email)+"</td><td>"+esc2(r.courseTitle)+"</td>"+
"<td class='dmut'>"+(r.submittedAt?new Date(r.submittedAt*1000).toLocaleDateString('en-GB',{day:'numeric',month:'short'}):' - ')+"</td>"+
"<td class='rf-q'>"+esc2(cleanQ(r.question))+"</td><td class='rf-a'>"+esc2(r.answer)+"</td></tr>";}).join('');
renderRfLearners();
/* flickable sections - wellbeing is always first and always opens
 * first, flags or no flags */
var rfSecs=Array.prototype.slice.call(document.querySelectorAll('.rf-sec'));
function rfShow(i){rfDeckIdx=i;rfSecs.forEach(function(c,j){c.hidden=j!==i});
document.querySelectorAll('#rf-deck-chips .chip').forEach(function(ch,j){ch.classList.toggle('on',j===i);
ch.setAttribute('aria-pressed',j===i?'true':'false');});}
$('rf-deck-chips').innerHTML=rfSecs.map(function(s){
var lbl=s.dataset.rfl;if(s.id==='rf-flags-card'&&flags.length)lbl+=' ('+flags.length+')';
return "<button type='button' class='chip' aria-pressed='false'>"+esc2(lbl)+"</button>"}).join('');
document.querySelectorAll('#rf-deck-chips .chip').forEach(function(ch,i){ch.onclick=function(){rfShow(i)}});
/* Re-renders (a filter chip, an ack) keep the section the tutor is
 * in - only a fresh visit opens on Wellbeing. */
rfShow(rfDeckIdx===null?rfSecs.indexOf($('rf-flags-card')):rfDeckIdx);
loadScan();}
/* ---------- richer instruments: radar, donut, recency area ---------- */
var RADAR_PALETTE=['#13507F','#D9452B','#1B7A4B','#ED9249','#7C5CBF'];
var radarHidden={};
/* A chart is drawn to a fixed size and scaled to fit, lettering and
 * all. Drawn 680 wide and shown on a phone, its ten-pixel axis labels
 * come out under five. So on a phone the charts are DRAWN narrow, and
 * the lettering stays the size it was written. */
function narrow(){return window.innerWidth<560}
function cohortMeasures(members){var n=members.length||1;
var avgMins=members.reduce(function(s,r){return s+r.learning.minutes},0)/n;
var avgMods=Math.round(members.reduce(function(s,r){return s+r.learning.completed},0)*10/n)/10;
var enr=members.reduce(function(s,r){return s+r.learning.enrolled},0);
var dne=members.reduce(function(s,r){return s+r.learning.completed},0);
return {avgMods:avgMods,
complRate:enr?Math.round(dne*100/enr):0,
loggedIn:Math.round(members.filter(function(r){return r.engagement.daysSinceLogin!==null}).length*100/n),
active:Math.round(members.filter(function(r){return r.engagement.daysSinceLogin!==null&&r.engagement.daysSinceLogin<=7}).length*100/n),
started:Math.round(members.filter(function(r){return r.learning.completed+r.learning.inProgress>0}).length*100/n),
completed:Math.round(members.filter(function(r){return r.learning.completed>0}).length*100/n),
avgMins:avgMins};}
function renderRadar(){
var AXES=[['Logged in','loggedIn'],['Active this week','active'],['Started learning','started'],['Completed a module','completed'],['Study time','study']];
var tags=(DATA.tags||[]).filter(function(t){return t.tag!==DATA.scopedTag})
/* Offering-style tags cover nearly everyone - they are the scope,
 * not a cohort, so they never earn a polygon. */
.filter(function(t){return t.count<DATA.learners.length*0.9}).slice(0,5);
if(tags.length<2){$('ch-radar').innerHTML="<div class='dempty'>The spider view appears once two or more cohorts have learners.</div>";$('radar-legend').innerHTML='';return [];}
var series=tags.map(function(t,i){
var members=DATA.learners.filter(function(r){return r.tags.indexOf(t.tag)>-1});
return {tag:t.tag,n:members.length,c:RADAR_PALETTE[i%RADAR_PALETTE.length],m:cohortMeasures(members)};});
var maxMins=Math.max.apply(null,series.map(function(s){return s.m.avgMins}).concat([1]));
series.forEach(function(s){s.m.study=Math.round(s.m.avgMins*100/maxMins)});
/* Each label sits beyond its corner and is anchored on the side away
 * from the chart. Centred on the corner, a cohort at 100% drew its line
 * straight through the word. On a phone the words would shrink with the
 * chart to about six pixels, so the corners are numbered there and the
 * key is printed underneath at a size that can be read. */
var small=narrow();
var W=small?400:560,H=small?330:380,cx=W/2,cy=H/2+6,R=small?120:132;
function pt(axis,val){var ang=-Math.PI/2+axis*2*Math.PI/AXES.length;
var r=R*Math.max(0,Math.min(100,val))/100;
return (cx+r*Math.cos(ang)).toFixed(1)+','+(cy+r*Math.sin(ang)).toFixed(1);}
var s="<svg viewBox='0 0 "+W+" "+H+"' class='radar' role='img' aria-label='Cohort comparison across "+AXES.length+" measures'>";
[20,40,60,80,100].forEach(function(ring){
s+="<polygon points='"+AXES.map(function(_,i){return pt(i,ring)}).join(' ')+"' fill='none' stroke='#E3DDDA' stroke-width='1'/>";});
AXES.forEach(function(ax,i){var edge=pt(i,100).split(',');
s+="<line x1='"+cx+"' y1='"+cy+"' x2='"+edge[0]+"' y2='"+edge[1]+"' stroke='#E3DDDA' stroke-width='1'/>";
/* worked out here rather than with pt(): pt() stops at 100, which is
 * what put the old labels on the corners in the first place */
var ang=-Math.PI/2+i*2*Math.PI/AXES.length;
var lx=Math.round(cx+R*1.1*Math.cos(ang)),ly=Math.round(cy+R*1.1*Math.sin(ang));
var anchor=lx>cx+12?'start':lx<cx-12?'end':'middle';
var dy=ly>cy+12?13:ly<cy-12?-3:4;
s+="<text x='"+lx+"' y='"+(ly+dy)+"' text-anchor='"+anchor+"' font-size='"+(small?17:12)+"' font-weight='"+(small?800:600)+"' fill='#6A7A88'>"+(small?(i+1):esc2(ax[0]))+"</text>";});
series.forEach(function(sr){if(radarHidden[sr.tag])return;
var pts=AXES.map(function(ax,i){return pt(i,sr.m[ax[1]])}).join(' ');
s+="<polygon points='"+pts+"' fill='"+sr.c+"22' stroke='"+sr.c+"' stroke-width='2.2' stroke-linejoin='round'/>";
AXES.forEach(function(ax,i){var p=pt(i,sr.m[ax[1]]).split(',');
s+="<circle cx='"+p[0]+"' cy='"+p[1]+"' r='3' fill='"+sr.c+"'/>";});});
$('ch-radar').innerHTML=s+"</svg>"+(small?"<div class='radar-key'>"+AXES.map(function(ax,i){
return "<span><b>"+(i+1)+"</b> "+esc2(ax[0])+"</span>"}).join('')+"</div>":'');
$('radar-legend').innerHTML=series.map(function(sr){
return "<button type='button' class='chip"+(radarHidden[sr.tag]?'':' on')+"' data-radar='"+esc2(sr.tag)+"' aria-pressed='"+(radarHidden[sr.tag]?'false':'true')+"'>"+
"<i class='dotc' style='background:"+sr.c+"'></i>"+esc2(sr.tag)+" <i>"+sr.n+"</i></button>";}).join('');
document.querySelectorAll('[data-radar]').forEach(function(b){b.onclick=function(){
radarHidden[b.dataset.radar]=!radarHidden[b.dataset.radar];renderRadar();};});
return series;}
/* Heat matrix: the same cohort measures as the radar, as numbers with
 * colour weight - the precise dissection next to the shape. */
function heatTable(series){
if(!series||series.length<2)return "<div class='dempty'>Appears once two or more cohorts have learners.</div>";
var COLS=[['Learners','n'],['Logged in','loggedIn'],['Active 7d','active'],['Avg modules','avgMods'],['Completion','complRate'],['Avg time','avgMins']];
var maxMins=Math.max.apply(null,series.map(function(s){return s.m.avgMins}).concat([1]));
var maxMods=Math.max.apply(null,series.map(function(s){return s.m.avgMods}).concat([0.1]));
var out="<table class='heat'><thead><tr><th></th>"+COLS.map(function(cl){return "<th>"+esc2(cl[0])+"</th>"}).join('')+"</tr></thead><tbody>";
series.forEach(function(sr){
out+="<tr><th><i class='dotc' style='background:"+sr.c+"'></i>"+esc2(sr.tag)+"</th>";
COLS.forEach(function(cl){
var raw=cl[1]==='n'?sr.n:sr.m[cl[1]];
var alpha=cl[1]==='n'?0:cl[1]==='avgMins'?(raw/maxMins)*0.5:cl[1]==='avgMods'?(raw/maxMods)*0.5:(raw/100)*0.5;
var label=cl[1]==='n'?String(raw):cl[1]==='avgMins'?fmtMins(Math.round(raw)):cl[1]==='avgMods'?String(raw):raw+'%';
out+="<td style='background:rgba(27,122,73,"+alpha.toFixed(2)+")'>"+label+"</td>";});
out+="</tr>";});
return out+"</tbody></table>";}
/* Effort-vs-outcome scatter: one dot per learner, coloured by cohort
 * - the off-crowd dots are the conversation starters. */
function scatterChart(rows,series){
if(!rows.length)return "<div class='dempty'>No learners in this filter right now - that is usually good news.</div>";
var colour={};(series||[]).forEach(function(sr){colour[sr.tag]=sr.c});
var maxX=Math.max.apply(null,rows.map(function(r){return r.learning.minutes}).concat([10]));
/* A floor on the y-range keeps early data proportionate, and a
 * square-root x-scale stops one marathon learner squashing the crowd
 * against the left edge. */
var maxY=Math.max.apply(null,rows.map(function(r){return r.learning.completed}).concat([3]));
var small=narrow();
var W=small?340:680,H=small?250:280,L=small?34:52,Rt=small?22:16,T=14,B=42;
var px=function(v){return L+(W-L-Rt)*Math.sqrt(Math.max(0,v)/maxX)},py=function(v){return T+(H-T-B)*(1-v/maxY)};
var s="<svg viewBox='0 0 "+W+" "+H+"' class='scatter' role='img' aria-label='Study time against modules completed for every learner'>";
for(var gy=0;gy<=maxY;gy++){s+="<line x1='"+L+"' y1='"+py(gy)+"' x2='"+(W-Rt)+"' y2='"+py(gy)+"' stroke='#F0EBE9' stroke-width='1'/>";
s+="<text x='"+(L-8)+"' y='"+(py(gy)+4)+"' text-anchor='end' font-size='10.5' fill='#6A7A88'>"+gy+"</text>";}
[0,0.25,0.5,0.75,1].forEach(function(f){var mins=Math.round(maxX*f*f);
s+="<text x='"+px(mins)+"' y='"+(H-B+18)+"' text-anchor='middle' font-size='10.5' fill='#6A7A88'>"+esc2(fmtMins(mins))+"</text>";});
s+="<line x1='"+L+"' y1='"+py(0)+"' x2='"+(W-Rt)+"' y2='"+py(0)+"' stroke='#E3DDDA' stroke-width='2'/>";
s+="<text x='"+((L+W-Rt)/2)+"' y='"+(H-6)+"' text-anchor='middle' font-size='10.5' font-weight='600' fill='#6A7A88'>time on the platform →</text>";
s+="<text x='14' y='"+((T+H-B)/2)+"' text-anchor='middle' font-size='10.5' font-weight='600' fill='#6A7A88' transform='rotate(-90 14 "+((T+H-B)/2)+")'>modules finished →</text>";
rows.forEach(function(r,i){
var tag=(r.tags||[]).filter(function(t){return colour[t]})[0];
var c=tag?colour[tag]:'#B9AFAB';
var jx=((i*7)%9)-4,jy=((i*11)%9)-4;
s+="<circle cx='"+(px(r.learning.minutes)+jx).toFixed(1)+"' cy='"+(py(r.learning.completed)+jy).toFixed(1)+"' r='3.4' fill='"+c+"' fill-opacity='0.72'><title>"+esc2(r.name)+" - "+esc2(fmtMins(r.learning.minutes))+", "+r.learning.completed+" finished</title></circle>";});
return s+"</svg>";}
/* Module composition: for each live module, who has finished, who is
 * part-way and who has not started - the dissection behind a plain
 * completion percentage. */
/* Composition derives entirely from the shown learners' own module
 * lists, so the engagement filter recuts it honestly. */
function stackedModules(rows){
var byMod={};
rows.forEach(function(r){(r.learning.modules||[]).forEach(function(m){
var e=byMod[m.t]=byMod[m.t]||{done:0,going:0,idle:0};
if(m.done)e.done++;else if(m.p>0)e.going++;else e.idle++;});});
var keys=Object.keys(byMod).sort(function(a,b){
var A=byMod[a],B=byMod[b];return (B.done+B.going+B.idle)-(A.done+A.going+A.idle)});
if(!keys.length)return "<div class='dempty'>No module enrolments in this group yet - they appear once the cohort is enrolled.</div>";
return keys.map(function(t){var e=byMod[t];
var total=Math.max(1,e.done+e.going+e.idle);
var p=function(v){return (v*100/total).toFixed(1)};
return "<div class='stk'><span class='stk-l' title='"+esc2(t)+"'>"+esc2(t)+"</span>"+
"<div class='stk-t' role='img' aria-label='"+esc2(t)+": "+e.done+" finished, "+e.going+" part-way, "+e.idle+" not started'>"+
(e.done?"<i style='width:"+p(e.done)+"%;background:#1B7A4B'></i>":'')+
(e.going?"<i style='width:"+p(e.going)+"%;background:#13507F'></i>":'')+
(e.idle?"<i style='width:"+p(e.idle)+"%;background:#E3DDDA'></i>":'')+"</div>"+
"<span class='stk-v'><b style='color:#1B7A4B'>"+e.done+"</b> done · <b style='color:#13507F'>"+e.going+"</b> part-way · "+e.idle+" not started</span></div>";}).join('')+
"<div class='dmut' style='margin-top:8px;font-size:12px'><i class='dotc' style='background:#1B7A4B'></i>finished <i class='dotc' style='background:#13507F;margin-left:10px'></i>part-way <i class='dotc' style='background:#E3DDDA;margin-left:10px'></i>not started</div>";}
/* Engagement filter for module tracking: active / watch / disengaged. */
var lrnFilter='all';
function lrnRows(){var rows=scoped(false);
if(lrnFilter==='active')return rows.filter(function(r){return r.engagement.daysSinceLogin!==null&&r.engagement.daysSinceLogin<=7});
if(lrnFilter==='watch')return rows.filter(function(r){return r.engagement.tier==='watch'||r.engagement.tier==='medium'});
if(lrnFilter==='disengaged')return rows.filter(function(r){return r.engagement.tier==='high'});
return rows;}
function renderModComposition(){
$('ch-courses').innerHTML=stackedModules(lrnRows());
document.querySelectorAll('#lrn-chips .chip').forEach(function(ch){
ch.classList.toggle('on',ch.dataset.lrn===lrnFilter);
ch.setAttribute('aria-pressed',ch.dataset.lrn===lrnFilter?'true':'false');});}
document.querySelectorAll('#lrn-chips .chip').forEach(function(ch){
ch.addEventListener('click',function(){lrnFilter=ch.dataset.lrn;renderModComposition();});});
/* ---------- plain-English readings under each chart ---------- */
function interpCohorts(series){
if(!series||series.length<2)return 'Cohort comparisons appear here once two or more cohorts have learners.';
var byActive=series.slice().sort(function(a,b){return b.m.active-a.m.active})[0];
var byTime=series.slice().sort(function(a,b){return b.m.avgMins-a.m.avgMins})[0];
var laggard=series.slice().sort(function(a,b){return a.m.started-b.m.started})[0];
var s='Strongest right now: '+byActive.tag+' - '+byActive.m.active+'% of them were in this week'+
(byTime.tag===byActive.tag?', and they lead on study time too':'; '+byTime.tag+' puts in the most study time')+'. ';
if(laggard.m.started<50)s+=laggard.tag+' needs a push - only '+laggard.m.started+'% have started learning yet.';
else s+='Every cohort has most of its learners started - a solid spread.';
return s;}
function interpEngage(rows){var n=rows.length;
if(!n)return 'No learners in this filter right now - that is usually good news.';
var active=rows.filter(function(r){return r.engagement.daysSinceLogin!==null&&r.engagement.daysSinceLogin<=7}).length;
var never=rows.filter(function(r){return r.engagement.daysSinceLogin===null}).length;
var s=active+' of '+n+' learners ('+Math.round(active*100/n)+'%) visited in the last 7 days. ';
if(never>0)s+=never+' have not logged in at all yet - they show as Inactive in Students, worth a welcome nudge. ';
var newN=rows.filter(function(r){return r.engagement.tier==='new'}).length;
if(newN>n/2)s+='Most are brand-new starters, so expect this mix to spread out as the programme opens up.';
return s;}
function interpLearn(rows){var courses=(DATA.analytics&&DATA.analytics.courses)||[];
if(!courses.length)return 'No module enrolments in this scope yet.';
if(courses.length===1){var c1=courses[0];
var going1=rows.filter(function(r){return (r.learning.modules||[]).some(function(m){return m.t===c1.title&&!m.done&&m.p>0})}).length;
return 'One module is live so far: '+c1.title+' - '+c1.completed+' of '+c1.enrolled+' learners have finished it ('+c1.pct+'%)'+
(going1?' and '+going1+' more are part-way through':'')+'. More modules appear here as the programme opens up.';}
var best=courses.slice().sort(function(a,b){return b.pct-a.pct})[0];
var worst=courses.filter(function(cs){return cs.enrolled>=5}).sort(function(a,b){return a.pct-b.pct})[0];
return courses.length+' modules have enrolments. Best completion: '+best.title+' ('+best.pct+'%)'+
(worst&&worst.title!==best.title?'; slowest: '+worst.title+' ('+worst.pct+'%) - worth checking what is holding learners there.':'.');}
/* ---------- analytics section deck ---------- */
var aSecIdx=0;
function aShow(i){aSecIdx=i;
document.querySelectorAll('.a-sec').forEach(function(sc,j){sc.hidden=j!==i});
document.querySelectorAll('#a-secs .chip').forEach(function(ch,j){ch.classList.toggle('on',j===i);
ch.setAttribute('aria-pressed',j===i?'true':'false')});}
function donut(segments,total,centreLabel){
var W=390,H=232,cx=110,cy=H/2,r=78,thick=30;
var sum=segments.reduce(function(s,x){return s+x.v},0)||1;
var a0=-Math.PI/2,s="<svg viewBox='0 0 "+W+" "+H+"' class='donut' role='img' aria-label='"+esc2(centreLabel)+": "+segments.map(function(x){return x.l+' '+x.v}).join(', ')+"'>";
segments.forEach(function(seg){var frac=seg.v/sum;var a1=a0+frac*2*Math.PI-0.02;
var large=frac>0.5?1:0;
var x0=cx+r*Math.cos(a0),y0=cy+r*Math.sin(a0),x1=cx+r*Math.cos(a1),y1=cy+r*Math.sin(a1);
s+="<path d='M "+x0.toFixed(1)+" "+y0.toFixed(1)+" A "+r+" "+r+" 0 "+large+" 1 "+x1.toFixed(1)+" "+y1.toFixed(1)+"' fill='none' stroke='"+seg.c+"' stroke-width='"+thick+"' stroke-linecap='butt'/>";
a0=a1+0.02;});
s+="<text x='"+cx+"' y='"+(cy-4)+"' text-anchor='middle' font-size='30' font-weight='800' fill='#05253C'>"+total+"</text>";
s+="<text x='"+cx+"' y='"+(cy+16)+"' text-anchor='middle' font-size='11' fill='#6A7A88'>"+esc2(centreLabel)+"</text>";
segments.forEach(function(seg,i){var y=28+i*24;
s+="<rect x='228' y='"+(y-9)+"' width='11' height='11' rx='3' fill='"+seg.c+"'/>";
s+="<text x='245' y='"+(y+1)+"' font-size='12' fill='#25394B'>"+esc2(seg.l)+" · "+seg.v+"</text>";});
return s+"</svg>";}
function recencyArea(rows){
var BUCKETS=[['Today',function(d2){return d2===0}],['This week',function(d2){return d2!==null&&d2>=1&&d2<=7}],['2 weeks',function(d2){return d2!==null&&d2>7&&d2<=14}],['A month',function(d2){return d2!==null&&d2>14&&d2<=30}],['Older',function(d2){return d2!==null&&d2>30}],['Never',function(d2){return d2===null}]];
var vals=BUCKETS.map(function(b){return rows.filter(function(r){return b[1](r.engagement.daysSinceLogin)}).length});
var small=narrow();
var W=small?340:680,H=190,base=150,left=small?24:20,step=(W-2*left)/(BUCKETS.length-1),max=Math.max.apply(null,vals.concat([1]));
function py(v){return (base-v*(base-28)/max).toFixed(1)}
var pts=vals.map(function(v,i){return (left+i*step).toFixed(1)+','+py(v)});
var s="<svg viewBox='0 0 "+W+" "+H+"' class='areachart' role='img' aria-label='Learners by last visit: "+BUCKETS.map(function(b,i){return b[0]+' '+vals[i]}).join(', ')+"'>";
s+="<defs><linearGradient id='ag' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#13507F' stop-opacity='0.35'/><stop offset='1' stop-color='#13507F' stop-opacity='0.03'/></linearGradient></defs>";
s+="<line x1='"+left+"' y1='"+base+"' x2='"+(W-left)+"' y2='"+base+"' stroke='#E3DDDA' stroke-width='2'/>";
s+="<polygon points='"+left+","+base+" "+pts.join(' ')+" "+(W-left)+","+base+"' fill='url(#ag)'/>";
s+="<polyline points='"+pts.join(' ')+"' fill='none' stroke='#13507F' stroke-width='2.5' stroke-linejoin='round'/>";
vals.forEach(function(v,i){var x=left+i*step;
s+="<circle cx='"+x+"' cy='"+py(v)+"' r='4' fill='#13507F'/>";
s+="<text x='"+x+"' y='"+(py(v)-10)+"' text-anchor='middle' font-size='12' font-weight='700' fill='#25394B'>"+v+"</text>";
s+="<text x='"+x+"' y='"+(base+18)+"' text-anchor='middle' font-size='10.5' fill='#6A7A88'>"+esc2(BUCKETS[i][0])+"</text>";});
return s+"</svg>";}
function renderAnalytics(){
var rows=scoped(false);
/* Section chips - one story at a time. */
$('a-secs').innerHTML=Array.prototype.map.call(document.querySelectorAll('.a-sec'),function(sc){
return "<button type='button' class='chip' aria-pressed='false'>"+sc.dataset.al+"</button>"}).join('');
document.querySelectorAll('#a-secs .chip').forEach(function(ch,i){ch.onclick=function(){aShow(i)}});
aShow(aSecIdx);
var series=renderRadar();
$('ch-heat').innerHTML=heatTable(series);
$('ch-cohtime').innerHTML=(series&&series.length>=2)?colChart(series.map(function(sr){return Math.round(sr.m.avgMins)}),series.map(function(sr){return sr.tag}),series.map(function(sr){return sr.c})):"<div class='dempty'>Appears once two or more cohorts have learners.</div>";
$('ch-scatter').innerHTML=scatterChart(rows,series);
/* Study-time histogram: learners bucketed by total time invested. */
var HB=[['None',function(m){return m===0}],['<15m',function(m){return m>0&&m<15}],['15–30m',function(m){return m>=15&&m<30}],['30–45m',function(m){return m>=30&&m<45}],['45–60m',function(m){return m>=45&&m<60}],['1h+',function(m){return m>=60}]];
$('ch-hist').innerHTML=rows.length?colChart(HB.map(function(b){return rows.filter(function(r){return b[1](r.learning.minutes)}).length}),HB.map(function(b){return b[0]}),'#13507F')
:"<div class='dempty'>No learners in this filter right now - that is usually good news.</div>";
$('ai-cohorts').textContent=interpCohorts(series);
$('ai-engage').textContent=interpEngage(rows);
$('ai-learn').textContent=interpLearn(rows);
var TIER_ORDER=[['ok','Engaged','#1A7649'],['new','New starters','#13507F'],['watch','Watch list','#ED9249'],['medium','Cooling off','#9A5812'],['high','Needs contact','#B93A22']];
var tiers=TIER_ORDER.map(function(t){
return {l:t[1],v:rows.filter(function(r){return r.engagement.tier===t[0]}).length,c:t[2]};})
.filter(function(x){return x.v>0});
var untiered=rows.filter(function(r){return !r.engagement.tier}).length;
if(untiered)tiers.push({l:'Not assessed',v:untiered,c:'#7C7573'});
$('ch-tiers').innerHTML=tiers.length?donut(tiers,rows.length,'learners'):"<div class='dempty'>No learners in this filter right now - that is usually good news.</div>";
$('ch-recency').innerHTML=rows.length?recencyArea(rows):"<div class='dempty'>No learners in this filter right now - that is usually good news.</div>";
/* Learning charts come from the server rollup over the whole scope - * flag that honestly when a cohort chip narrows the other charts. */
$('lc-note').hidden=!cohortFilter;$('cu-note').hidden=!cohortFilter;
renderModComposition();
var cur=(DATA.analytics&&DATA.analytics.curriculum)||[];
$('ch-curriculum').innerHTML=cur.length?hbar(cur.map(function(a){
return {l:a.area,v:a.pct,r:a.pct+'%',c:'#13507F'};}),100)
:"<div class='dempty'>No curriculum data yet - the areas fill in as learners complete their first modules.</div>";
/* Whole-school stall analysis stays HQ-only. */
$('stalls-card').hidden=!!DATA.scopedTag;
}
$('s-search').addEventListener('input',function(){search=this.value;renderStudents();});
document.querySelectorAll('#s-chips .chip').forEach(function(ch){
ch.addEventListener('click',function(){stuFilter=ch.dataset.stu;renderStudents();});});
/* ---------- live feed (Home) + module health (Analytics), lazily ---------- */
var feedTimer=null;
function loadFeed(){fetch('/portal/feed').then(function(r){return r.json()}).then(function(d){
var el=$('feed-list');if(!el)return;
var feed=(d&&d.feed)||[];
if(!feed.length){el.innerHTML="<div class='dempty'>Quiet right now - completions and new joiners appear here live.</div>";return;}
el.innerHTML=feed.slice(0,8).map(function(f){
var ico=f.kind==='completion'?'🎓':f.kind==='joined'?'👋':'★';
var what=f.kind==='completion'?('completed <b>'+esc2(f.detail)+'</b>'):f.kind==='joined'?'joined the platform':'new enquiry';
return "<div class='feedrow'><span>"+ico+"</span><div><b>"+esc2(f.name||f.email)+"</b> "+what+
"<div class='dmut'>"+new Date(f.at*1000).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+"</div></div></div>";}).join('');})
.catch(function(){});}
var stallsLoaded=false;
function loadStalls(){
/* School-wide stall data never loads for a scoped provider. */
if(stallsLoaded||(DATA&&DATA.scopedTag))return;stallsLoaded=true;
fetch('/portal/module-health').then(function(r){return r.json()}).then(function(d){
var el=$('ch-stalls');if(!el)return;
var reps=(d&&d.reports)||[];
if(!reps.length){el.innerHTML="<div class='dempty'>"+(d&&d.status==='building'?'Still measuring - check back shortly.':'No stall data yet - it appears after the next morning refresh.')+"</div>";return;}
el.innerHTML=hbar(reps.slice(0,8).map(function(rep){
return {l:rep.title,v:rep.retention,r:rep.retention+'% finish'+(rep.stallUnit?' · stalls at “'+rep.stallUnit+'”':''),c:rep.retention>=60?'#1A7649':rep.retention>=35?'#ED9249':'#B93A22'};}),100);})
.catch(function(){var el=$('ch-stalls');if(el)el.innerHTML='';});}
/* ---------- evidence: narrative + inspector link ---------- */
var evidenceLoaded=false;
function loadEvidence(){if(evidenceLoaded)return;evidenceLoaded=true;
fetch('/portal/narrative').then(function(r){return r.json()}).then(function(d){
var text=(d&&d.narrative)||'Narrative unavailable just now - refresh to retry.';
$('ev-narr').innerHTML=text.split(/\n{2,}|\n/).filter(function(p){return p.trim()})
.map(function(p){return '<p>'+esc2(p)+'</p>'}).join('');
$('ev-copy').hidden=false;
$('ev-copy').onclick=function(){
try{navigator.clipboard.writeText(text);}catch(e){}
$('ev-copied').hidden=false;setTimeout(function(){$('ev-copied').hidden=true},1600);};})
.catch(function(){evidenceLoaded=false;
$('ev-narr').innerHTML="<div class='dempty'>Could not draft the narrative - leave this view and come back to retry.</div>";});}
$('ev-link-make').onclick=function(){
$('ev-link-make').disabled=true;
fetch('/portal/inspect-link',{method:'POST'}).then(function(r){return r.json()}).then(function(d){
$('ev-link-make').disabled=false;
if(!d||!d.url)return;
var abs=location.origin+d.url;
$('ev-link-out').hidden=false;$('ev-link-url').value=abs;$('ev-link-open').href=abs;})
.catch(function(){$('ev-link-make').disabled=false;});};
$('ev-link-copy').onclick=function(){var inp=$('ev-link-url');inp.select();
try{navigator.clipboard.writeText(inp.value);}catch(e){document.execCommand('copy');}
$('ev-link-copied').hidden=false;setTimeout(function(){$('ev-link-copied').hidden=true},1600);};
/* ---------- boot ---------- */
function applyData(d){
d.attention=d.attention||[];DATA=d;
/* fresh numbers landed: the module records are re-read on next view */
miStale=true;
$('dscope').textContent=d.scopedTag?('Scope: '+d.scopedTag):'Whole school';
$('dsample').textContent=(d.scopedTag?
'your '+d.sampleSize+' learners covered':
(d.totalUsers!==null&&d.sampleSize>=d.totalUsers)?'all '+d.totalUsers+' accounts covered':
d.sampleSize+' of '+(d.totalUsers===null?'all':d.totalUsers)+' accounts sampled')+
', refreshed automatically every morning - the Refresh button pulls the latest any time';
$('dperiod').textContent=(d.scopedTag?d.scopedTag+' · ':'')+d.sampleSize+' learners';
$('g-bar').hidden=!GBAR_VIEWS[view];renderGlobalChips();
refresh();if(view!=='home')renderHome();}
fetch('/dashboard/data').then(function(r){
if(r.status===401){document.querySelectorAll('.dview').forEach(function(s){s.hidden=true});
/* Signed out, the page is only the way in. The workbench links used to
 * stay live with no data behind them: pressing one hid the sign-in
 * form and left an empty page until a reload. */
document.body.classList.add('signed-out');
$('v-login').hidden=false;$('dh-title').textContent='Sign in';$('dh-sub').textContent='Provider access';
if(location.search.indexOf('login=failed')>-1)$('login-err').hidden=false;
return null;}
return r.json();}).then(function(d){
if(!d)return;
if(d.error){$('dh-sub').textContent='Could not load data - '+d.error;return;}
applyData(d);
loadFeed();if(!feedTimer)feedTimer=setInterval(loadFeed,30000);})
.catch(function(){$('dh-sub').textContent='Could not reach the dashboard service - refresh to retry.';});
/* ---------- the provider's own Refresh button ---------- */
/* UI.md law 5, instant feedback: the press answers at once, the wait
 * reports REAL progress (records up to date, not a guessed clock),
 * and the finish is a visible tick. The browser drives the walk one
 * slice per request - charts repaint after every slice, so the page
 * visibly fills in module by module instead of jumping at the end. */
function refreshSay(t){var b=$('dh-refresh');if(b.disabled)b.textContent=t;}
function refreshDone(ok){var b=$('dh-refresh');b.disabled=false;
b.textContent=ok?'✓ Updated just now':'↻ Refresh data';
if(ok)setTimeout(function(){if(!b.disabled)b.textContent='↻ Refresh data';},6000);}
function refetchFresh(final){fetch('/dashboard/data?fresh=1').then(function(r){return r.json()}).then(function(d){
/* A finished refresh rebuilt the reflections too - drop what this
 * page read earlier so the Reflections view shows today's answers
 * without a reload. */
if(final){REF=null;RFL_CACHE={};REFLECT_COUNT=null;}
if(d&&!d.error)applyData(d);
if(final)refreshDone(true);})
.catch(function(){if(final)refreshDone(false);});}
function refreshPaused(){var b=$('dh-refresh');b.disabled=false;
b.textContent='⚠ Paused partway - press to continue';}
function refreshStep(i,tries){
fetch('/dashboard/refresh/step',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({step:i})})
.then(function(r){return r.json()}).then(function(s){
if(!s||s.error){refreshPaused();return;}
if(s.phase==='reflections')refreshSay('Refreshing - records done, reading the latest reflections… ('+(i+1)+')');
else if(s.fresh!==undefined)refreshSay('Refreshing - '+s.fresh+' of '+s.total+' learner records up to date…');
if(s.ok===false){
/* A slice tripped the platform's rate ceiling - breathe, retry the
 * same step; the stale learners kept their place in line. */
if((tries||0)>=2){refreshPaused();return;}
setTimeout(function(){refreshStep(i,(tries||0)+1)},8000);return;}
/* repaint per roster slice; reflection sweeps swap in whole at the
 * end, so mid-phase refetches would just repeat the same numbers */
if(s.phase!=='reflections')refetchFresh(!!s.done);
else if(s.done)refetchFresh(true);
if(!s.done)setTimeout(function(){refreshStep(i+1,0)},2000);})
.catch(function(){if((tries||0)>=2){refreshPaused();return;}
setTimeout(function(){refreshStep(i,(tries||0)+1)},8000);});}
$('dh-refresh').addEventListener('click',function(){
var b=$('dh-refresh');if(b.disabled)return;
b.disabled=true;b.textContent='Refreshing - reaching the platform…';
fetch('/dashboard/refresh',{method:'POST'}).then(function(r){return r.json()}).then(function(d){
if(d&&d.capped){refreshSay('Daily refresh limit reached - the morning update covers the rest.');
setTimeout(function(){refreshDone(false)},6000);return;}
/* cooling = a walk started in the last few minutes (maybe a paused
 * one) - stepping resumes it; a finished walk short-circuits. */
refreshStep(0,0);})
.catch(function(){refreshDone(false);});});
})();`;

const DASH_CSS = `
:root{--navy:#05253C;--orange:#D9452B;--mango:#ED9249;--blue:#13507F;--off:#ECE7E6;--canvas:#F4F1EF;
/* Brand orange carrying WHITE text only. #D9452B is 4.34:1 against
 * white, just under WCAG AA's 4.5 - this shade is 4.59 and reads as
 * the same orange. The brand colour itself is untouched: as text on a
 * pale tint, and in the logo, it is unchanged. */
--orange-btn:#D2432A;
/* Brand orange as TEXT on the pale tint. #D9452B reads 3.72:1 there,
 * and no amount of lightening the tint can fix it - the ceiling is
 * white at 4.34, still under AA. So the text darkens instead, to the
 * shade the palette already uses for the button's hover state. */
--orange-deep:#B93A22;
  --ink:#25394B;--mut:#5C6A76;--line:#E3DDDA;--ok:#1A7649;}
[hidden]{display:none!important;}
*{box-sizing:border-box;margin:0;padding:0;font-family:'Outfit',Arial,sans-serif;}
body{background:var(--canvas);color:var(--navy);min-height:100vh;display:flex;}
.dside{width:230px;flex:none;background:#fff;border-right:1px solid var(--line);padding:20px 12px;
  display:flex;flex-direction:column;gap:2px;position:sticky;top:0;height:100vh;}
.dlogo svg{height:28px;width:auto;display:block;margin:0 10px 18px;}
.dsec{font-size:10.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--mut);
  padding:12px 10px 6px;}
.dn{display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:11px;border:none;background:none;
  font-family:inherit;font-size:14px;font-weight:500;color:var(--ink);cursor:pointer;text-decoration:none;text-align:left;}
.dn svg{width:19px;height:19px;color:var(--mut);flex:none;}
.dn:hover{background:var(--off);}
.dn.on{background:#FBEAE6;color:var(--orange-deep);font-weight:700;}
.dn.on svg{color:var(--orange-deep);}
.dfoot{margin-top:auto;border-top:1px solid var(--line);padding-top:12px;display:flex;flex-direction:column;gap:6px;}
.dscope{font-size:12px;font-weight:700;color:var(--blue);padding:0 10px;}
.dout{font-size:12px;color:var(--mut);text-decoration:underline;padding:0 10px;}
.dmain{flex:1;min-width:0;padding:26px 30px 60px;max-width:1180px;}
.dskip{position:absolute;left:-9999px;top:0;z-index:100;background:#05253C;color:#fff;padding:10px 16px;border-radius:0 0 10px 0;font-weight:600;}
.dskip:focus{left:0;}
.dmain:focus{outline:none;}
#dh-title:focus{outline:none;}
.dhead{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:22px;flex-wrap:wrap;}
.dhead h1{font-size:24px;letter-spacing:-.01em;}
.dhead p{font-size:13.5px;color:var(--mut);margin-top:3px;}
.dperiod{background:#fff;border:1px solid var(--line);border-radius:999px;padding:8px 16px;font-size:12.5px;
  font-weight:700;color:var(--blue);}
.dheadr{display:flex;gap:10px;align-items:center;flex-wrap:wrap;}
.dheadr .dbtn svg{width:17px;height:17px;}
.dbarlabel{font-size:11px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--mut);}
@keyframes din{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.din{animation:din .3s cubic-bezier(.2,.7,.3,1) both;}
.dcard{background:#fff;border:1px solid var(--line);border-radius:16px;padding:20px;margin-bottom:16px;
  box-shadow:0 1px 3px rgba(5,37,60,.05);}
.dcard h2{font-size:15px;margin-bottom:12px;}
.kpigrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:16px;}
.kpi{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px;position:relative;
  box-shadow:0 1px 3px rgba(5,37,60,.05);}
.kpi-ico{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;
  border-radius:11px;background:#FBEAE6;font-size:18px;}
.kpi-n{font-size:32px;font-weight:800;font-variant-numeric:tabular-nums;margin-top:6px;line-height:1;}
.kpi-l{font-size:13.5px;font-weight:700;margin-top:6px;}
.kpi-s{font-size:11.5px;color:var(--mut);}
.kpi-bar{height:6px;border-radius:999px;background:var(--off);overflow:hidden;margin-top:10px;}
.kpi-bar i{display:block;height:100%;border-radius:999px;background:var(--blue);width:0;transition:width .7s cubic-bezier(.2,.7,.3,1);}
.dsplit{display:grid;grid-template-columns:280px 1fr;gap:16px;align-items:start;}
.dsplit.even{grid-template-columns:1fr 1fr;}
@media(max-width:900px){.dsplit,.dsplit.even{grid-template-columns:1fr;}}
#ch-courses .hb-l,#ch-curriculum .hb-l{width:200px;}
@media(max-width:700px){#ch-courses .hb-l,#ch-curriculum .hb-l{width:120px;}}
.qacts{display:flex;flex-direction:column;gap:9px;}
.dbtn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--orange-btn);color:#fff;
  border:none;border-radius:11px;padding:11px 18px;font-family:inherit;font-size:14px;font-weight:700;cursor:pointer;
  text-decoration:none;}
.dbtn:hover{background:var(--orange-deep);}
.dbtn.ghost{background:#fff;color:var(--navy);border:1.5px solid var(--line);}
.dbtn.ghost:hover{border-color:#B93A22;color:#B93A22;}
.dtablewrap{overflow-x:auto;}
.dtable{width:100%;border-collapse:collapse;font-size:13px;}
.dtable th{text-align:left;padding:9px 10px;border-bottom:2px solid var(--off);font-size:11px;color:var(--mut);
  letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;}
.dtable td{padding:11px 10px;border-bottom:1px solid var(--off);vertical-align:middle;}
.rowlink{cursor:pointer;}
.rowlink:hover td{background:#FBFAF9;}
.dmut{color:var(--mut);font-size:11.5px;}
.dtag{display:inline-block;background:var(--off);color:var(--blue);border-radius:999px;padding:2px 9px;
  font-size:10.5px;font-weight:700;}
.dtag.warn{background:#FBEAE6;color:var(--orange-deep);white-space:nowrap;}
.dlink{border:none;background:none;color:var(--blue);font-family:inherit;font-size:12.5px;font-weight:700;
  cursor:pointer;text-decoration:underline;padding:5px 2px;min-height:24px;}
.dmore{display:flex;align-items:center;gap:12px;justify-content:center;margin-top:14px;font-size:12.5px;}
.dempty{color:var(--mut);font-size:13.5px;padding:16px 4px;overflow-wrap:anywhere;}
.cardhead{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;}
.modscroll{max-height:330px;overflow-y:auto;padding-right:6px;}
.fu-row{display:grid;grid-template-columns:200px 1fr 92px;gap:12px;align-items:center;padding:7px 0;}
.fu-l{font-size:12.5px;font-weight:600;}
.fu-t{height:16px;border-radius:999px;background:var(--off);overflow:hidden;}
.fu-t i{display:block;height:100%;border-radius:999px;transition:width .7s cubic-bezier(.2,.7,.3,1);}
.fu-v{font-size:13px;font-weight:800;text-align:right;font-variant-numeric:tabular-nums;}
.fu-v i{font-style:normal;color:var(--mut);font-weight:600;font-size:11px;margin-left:5px;}
@media(max-width:760px){.fu-row{grid-template-columns:1fr 80px;}
.fu-t{grid-column:1/-1;}}
.dstats{display:flex;gap:22px;flex-wrap:wrap;font-size:12.5px;color:var(--mut);margin-bottom:14px;
  padding-bottom:12px;border-bottom:1px solid var(--line);}
.dstats b{color:var(--navy);font-weight:800;font-variant-numeric:tabular-nums;}
.dbar{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-bottom:14px;}
.dbar input{flex:1;min-width:200px;border:1.5px solid var(--line);border-radius:11px;padding:10px 14px;
  font-family:inherit;font-size:13.5px;background:#fff;}
.dbar input:focus{outline:none;border-color:var(--mango);}
.chips{display:flex;gap:7px;flex-wrap:wrap;}
.chip{border:1.5px solid var(--line);background:#fff;border-radius:999px;padding:7px 13px;font-family:inherit;
  font-size:12px;font-weight:700;color:var(--ink);cursor:pointer;}
.chip i{font-style:normal;color:var(--mut);font-weight:600;}
.chip.on{background:var(--navy);border-color:var(--navy);color:#fff;}
.chip.on i{color:#CFE0EE;}
.ms{font-weight:800;font-variant-numeric:tabular-nums;}
.ms.none{color:#7C7573;}
.msb{display:block;width:56px;height:5px;border-radius:999px;background:var(--off);overflow:hidden;margin-top:3px;}
.msb.wide{width:100%;margin-top:6px;}
.msb b{display:block;height:100%;border-radius:999px;}
.cogrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;}
.cocard{margin-bottom:0;}
.co-t{font-size:13px;font-weight:800;color:var(--blue);}
.co-n{font-size:30px;font-weight:800;margin-top:4px;}
.co-row{display:flex;justify-content:space-between;font-size:12.5px;color:var(--mut);margin-top:8px;}
.co-view{width:100%;margin-top:12px;padding:9px;font-size:12.5px;}
.hbars{display:flex;flex-direction:column;gap:9px;}
.hb{display:flex;align-items:center;gap:10px;}
.hb-l{width:130px;font-size:12px;font-weight:600;color:var(--ink);flex:none;white-space:nowrap;
  overflow:hidden;text-overflow:ellipsis;}
.hb-t{flex:1;height:12px;border-radius:999px;background:var(--off);overflow:hidden;}
.hb-t i{display:block;height:100%;border-radius:999px;transition:width .7s cubic-bezier(.2,.7,.3,1);}
.hb-v{min-width:44px;font-size:12px;font-weight:800;text-align:right;font-variant-numeric:tabular-nums;flex:none;}
.colchart{width:100%;max-width:560px;display:block;}
.dr-head{display:flex;gap:14px;align-items:flex-start;}
.dr-head>div:first-child{flex:1;}
.dr-learn{border:1.5px solid #CBE3D4;background:#F3FAF6;border-radius:12px;padding:12px;margin-top:14px;}
.dr-learn .dmut{display:block;margin-top:5px;}
.livedot{display:inline-block;width:9px;height:9px;border-radius:50%;background:#1A7649;margin-left:6px;
  animation:pulse 2s ease-in-out infinite;vertical-align:1px;}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}
@media(prefers-reduced-motion:reduce){.livedot{animation:none;}}
.feedrow{display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--off);font-size:13px;}
.feedrow:last-child{border-bottom:none;}
.feedrow>span{font-size:15px;flex:none;}
.dr-reflect{margin-top:14px;}
.dr-flagbox{border:1.5px solid #F3C9C0;background:#FDF6F4;border-radius:12px;padding:12px;margin-bottom:12px;}
.dr-flagbox>b{color:#B93A22;font-size:13px;}
.dr-flag{margin-top:8px;font-size:12.5px;}
.dr-fa{margin-top:3px;line-height:1.5;}
.dr-rflist{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:10px;margin-top:8px;}
.dr-rf{border:1.5px solid var(--line);border-radius:11px;padding:10px 12px;font-size:12.5px;}
.dr-rq{font-weight:600;color:var(--ink);margin-top:4px;}
.dr-ra{margin-top:3px;line-height:1.5;}
.dr-mods{margin-top:12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:7px 18px;}
.dr-mod{display:grid;grid-template-columns:1fr 56px 34px;gap:8px;align-items:center;}
.dr-mt{font-size:11.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.dr-mt.done{color:#1A7649;}
.dr-mp{font-size:11px;font-weight:700;color:var(--mut);text-align:right;font-variant-numeric:tabular-nums;}
.dr-acts{display:flex;gap:9px;flex-wrap:wrap;margin-top:14px;}
.dbtn.sm{padding:8px 13px;font-size:12.5px;}
.dr-l{display:block;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--blue);margin-bottom:6px;}
.rf-gate{max-width:560px;border-left:4px solid var(--mango);}
.rf-p{font-size:13.5px;color:var(--ink);line-height:1.55;margin-bottom:12px;}
.rf-ask{width:100%;border:1.5px solid var(--line);border-radius:11px;padding:12px;font-family:inherit;
  font-size:12.5px;color:var(--ink);background:#FBFAF9;resize:vertical;margin-bottom:10px;}
.rf-flags{border-left:4px solid var(--orange);}
.rf-flag{border:1.5px solid #F3C9C0;background:#FDF6F4;border-radius:12px;padding:12px;margin-bottom:9px;font-size:13px;}
/* An ask is a suggestion, not a concern - neutral card, no alarm colour. */
.rf-ask-item{border:1px solid #E7EAF0;background:#FBFCFD;border-radius:12px;padding:11px 13px;margin-bottom:8px;font-size:13px;}
.rf-ask-item .rf-a{margin-bottom:5px;}
.rf-flag.acked{border-color:var(--line);background:#FBFAF9;opacity:.75;}
.rf-acts{display:flex;gap:16px;align-items:center;margin-top:9px;}
.rf-done{font-size:12px;font-weight:700;color:var(--ok);}
.rf-q{font-size:12px;color:var(--mut);margin-top:5px;}
.rf-a{font-size:13px;margin-top:3px;line-height:1.5;}
.sh-row{display:grid;grid-template-columns:170px 1fr 150px 110px;gap:12px;align-items:center;padding:8px 0;
  border-bottom:1px solid var(--off);}
.sh-row:last-child{border-bottom:none;}
.sh-l{font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.sh-t{position:relative;height:14px;border-radius:999px;background:var(--off);overflow:hidden;}
.sh-t i{position:absolute;left:0;top:0;height:100%;border-radius:999px;display:block;transition:width .7s cubic-bezier(.2,.7,.3,1);}
.sh-pre{background:#B9C8D6;}
.sh-post{background:#1A7649;opacity:.85;}
.sh-mark{position:absolute;top:-2px;bottom:-2px;width:3px;margin-left:-1px;border-radius:2px;
  background:var(--navy);display:block;}
.sh-v{font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;}
.sh-v b.up{color:#1A7649;}
.sh-v b.down{color:#B93A22;}
@media(max-width:760px){.sh-row{grid-template-columns:1fr 90px;grid-auto-flow:dense;}
.sh-t{grid-column:1/-1;}
/* On a phone the answers ARE the content - stack each response as a
 * card instead of pushing Question/Answer off-screen. */
#v-reflections thead{display:none;}
#rf-recent tr{display:block;border-bottom:1px solid var(--off);padding:10px 0;}
#rf-recent td{display:block;padding:2px 0;border:none;}
#rf-recent td.rf-q{margin-top:4px;}
/* Attention table stacks as cards too - five columns cannot share
 * 390px without crushing the issue chips. */
#att-table thead{display:none;}
#att-body tr{display:block;border-bottom:1px solid var(--off);padding:10px 0;}
#att-body td{display:block;padding:2px 0;border:none;}}
.dlogin{max-width:420px;}
.dlogin p{font-size:13.5px;color:var(--mut);margin:6px 0 14px;}
.derr{color:#B93A22!important;font-weight:700;}
.dlogin input{width:100%;border:1.5px solid var(--line);border-radius:11px;padding:12px 14px;font-family:inherit;
  font-size:14px;margin-bottom:12px;}
.dnote{font-size:11.5px;color:var(--mut);margin-top:6px;line-height:1.5;}
.radar,.donut,.areachart{width:100%;height:auto;display:block;}
.interp{background:#FAF8F7;border:1px solid var(--line);border-left:3px solid var(--orange);
  border-radius:12px;padding:12px 16px;margin-bottom:14px;font-size:14px;line-height:1.6;color:var(--ink);}
.dcard .interp{margin-top:2px;}
.heat{width:100%;border-collapse:collapse;font-size:12.5px;}
.heat th{text-align:left;color:var(--mut);font-size:10.5px;letter-spacing:.04em;text-transform:uppercase;
  padding:6px 8px 6px 0;font-weight:700;}
.heat tbody th{font-size:12.5px;text-transform:none;letter-spacing:0;color:var(--ink);white-space:nowrap;}
.heat td{padding:8px;text-align:center;font-weight:700;color:var(--ink);border-radius:6px;}
.scatter{width:100%;height:auto;display:block;}
.stk{display:grid;grid-template-columns:150px 1fr 205px;gap:10px;align-items:center;margin-bottom:10px;}
.stk-l{font-size:13px;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
.stk-t{display:flex;height:16px;border-radius:999px;overflow:hidden;background:var(--off);}
.stk-t i{display:block;height:100%;}
.stk-v{font-size:12px;color:var(--mut);white-space:nowrap;}
@media(max-width:760px){.stk{grid-template-columns:1fr;gap:4px;}.heat{font-size:11px;}.heat td{padding:6px 4px;}}
.dotc{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px;}
.chips .chip .dotc{margin-right:6px;}
.co-h{margin:16px 0 8px;font-size:13px;font-weight:700;color:var(--mut);letter-spacing:.02em;text-transform:uppercase;}
.vs-row{display:grid;grid-template-columns:150px 1fr 128px;gap:6px 12px;align-items:center;margin-bottom:12px;}
.vs-l{font-size:13.5px;font-weight:600;color:var(--ink);grid-row:span 2;}
.vs-b{height:12px;background:var(--off);border-radius:999px;overflow:hidden;}
.vs-b i{display:block;height:100%;border-radius:999px;}
.vs-v{font-size:12.5px;font-weight:700;color:var(--ink);white-space:nowrap;}
.vs-v i{font-style:normal;font-weight:500;color:var(--mut);}
@media(max-width:760px){.vs-row{grid-template-columns:1fr 110px;}.vs-l{grid-row:auto;grid-column:1/-1;}}
.ins-sum{font-size:14.5px;line-height:1.6;color:var(--ink);margin-bottom:12px;}
.ins-list{display:grid;gap:10px;}
.ins-hl{background:#FAF8F7;border:1px solid var(--line);border-radius:12px;padding:12px 14px;}
.ins-hl.pos{border-left:3px solid var(--ok);}
.ins-hl.con{border-left:3px solid #9A5812;}
.ins-hl.adj{border-left:3px solid var(--blue);}
.ins-hl.adj .ins-k{color:var(--blue);}
.scan-h{margin:18px 0 8px;font-size:14px;font-weight:700;color:var(--navy);}
.ins-k{font-size:12px;font-weight:700;letter-spacing:.02em;}
.ins-hl.pos .ins-k{color:var(--ok);}
.ins-hl.con .ins-k{color:#9A5812;}
.ins-k i{font-style:normal;font-weight:500;color:var(--mut);}
.ins-q{font-size:14px;line-height:1.55;color:var(--ink);margin-top:5px;}
.ins-n{font-size:12.5px;color:var(--mut);margin-top:5px;}
.evnarr{background:#FAF8F7;border:1px solid var(--line);border-left:3px solid var(--orange);
  border-radius:12px;padding:16px 18px;margin-top:12px;}
.evnarr p{font-size:14px;line-height:1.65;color:var(--ink);}
.evnarr p+p{margin-top:10px;}
@media(max-width:820px){.dside{width:74px;padding:16px 8px;}
.dn span,.dsec,.dscope,.dout,.dlogo{display:none;}
.dn{justify-content:center;}
.dmain{padding:18px 14px 50px;}}
/* Last in the sheet so it beats the base 13.5px/14px sizing: a field
 * under 16px makes iOS zoom the page the moment it is focused. */
@media (max-width:768px){
.dbar input,.dlogin input,input[type=text],input[type=password],select,textarea{font-size:16px;}
}
/* Grid items default to min-width:auto, so a card could not shrink
 * below its own content and the single-column layout still pushed the
 * page sideways on a 320px screen. The bar labels are the widest
 * thing in there, so they give way first. */
.dsplit>*{min-width:0;}
@media(max-width:420px){
.hb-l{width:96px;white-space:normal;}
.hb-v{min-width:38px;}
#ch-courses .hb-l,#ch-curriculum .hb-l{width:96px;}
}
/* Students on a phone. The nine-column table stays for wide screens;
 * below 560px it is replaced by one card per learner, so a provider
 * triaging on a handset reads down instead of sideways. Only one of
 * the two is ever displayed, which also keeps the hidden one out of
 * the accessibility tree. */
.scards{display:none;}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;}
@media(max-width:560px){
#v-students .dtable{display:none;}
.scards{display:grid;gap:10px;}
}
.scard{width:100%;text-align:left;font-family:inherit;color:var(--ink);cursor:pointer;
  background:#fff;border:1px solid var(--line);border-radius:14px;padding:13px 14px;
  display:grid;gap:9px;}
.scard:hover{border-color:var(--mango);}
.scard:focus-visible{outline:2px solid var(--blue);outline-offset:2px;}
.sc-top{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;}
.sc-id{display:flex;flex-direction:column;min-width:0;gap:2px;}
.sc-id b{font-size:15.5px;color:var(--navy);line-height:1.25;}
.sc-mail{font-size:12px;color:var(--mut);overflow-wrap:anywhere;}
.sc-jr{flex:none;display:flex;flex-direction:column;align-items:flex-end;font-size:23px;font-weight:800;line-height:1;}
.sc-jr i{font-style:normal;font-size:9.5px;font-weight:700;color:var(--mut);letter-spacing:.05em;text-transform:uppercase;margin-top:3px;}
.sc-tags{display:flex;flex-wrap:wrap;gap:5px;}
.sc-line{display:grid;grid-template-columns:62px auto 1fr;align-items:center;gap:9px;font-size:12.5px;}
.sc-k{color:var(--mut);font-weight:600;}
.sc-v{font-weight:800;font-variant-numeric:tabular-nums;color:var(--navy);}
.sc-tools{display:flex;flex-wrap:wrap;gap:6px;}
.sc-tool{font-size:11.5px;font-weight:600;color:var(--mut);background:var(--canvas);border-radius:999px;padding:4px 10px;}
.sc-tool b{font-weight:800;}
/* Phone layout for the shell. The 74px icon rail was taking almost a
 * quarter of a 320px screen and still only showed icons. Below 560px
 * it becomes a horizontal strip across the top - the same shape the
 * learner pages already use - so the content gets the full width and
 * the labels come back. It stays pinned while the page scrolls, and
 * nothing is dropped: the scope and sign-out ride along at the end of
 * the strip rather than being hidden. Must sit after the 820px rule,
 * which switches those labels off for the rail. */
@media(max-width:560px){
body{display:block;}
.dside{width:100%;height:auto;flex-direction:row;align-items:center;gap:6px;
  overflow-x:auto;-webkit-overflow-scrolling:touch;
  position:sticky;top:0;z-index:30;background:#fff;
  border-right:none;border-bottom:1px solid var(--line);padding:9px 12px;}
.dlogo,.dsec{display:none;}
.dn{flex:none;justify-content:flex-start;white-space:nowrap;padding:9px 12px;font-size:13.5px;}
.dn span{display:inline;}
.dfoot{margin-top:0;border-top:none;padding-top:0;flex:none;
  flex-direction:row;align-items:center;gap:12px;}
.dscope,.dout{display:inline-flex;align-items:center;min-height:24px;white-space:nowrap;padding:0;}
.dmain{padding:16px 14px 50px;max-width:none;}
#dh-title,.dhead{scroll-margin-top:68px;}
.dview{scroll-margin-top:68px;}
}
/* A row's label is what the row IS. These were cut off with an
 * ellipsis at a fixed width - "Budgeting That Actuall...", "Felt
 * practical and rel..." - on screens with room to spare, so a provider
 * had to hover to learn which module or question a bar was about, and a
 * phone has no hover. They wrap instead. */
.hb-l,.sh-l,.stk-l,.dr-mt{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere;line-height:1.3;}
@media(min-width:761px){
.sh-row{grid-template-columns:230px 1fr 150px 110px;}
.stk{grid-template-columns:170px 1fr 205px;}
}
/* These two charts are labelled with whole sentences and module
 * titles. Beside the bar where there is room; above it on a phone,
 * where a 96px column would stand each label five lines tall. */
@media(min-width:701px){#rf-experience .hb-l,#ch-stalls .hb-l{width:250px;}}
@media(max-width:700px){
#rf-experience .hb,#ch-stalls .hb{flex-wrap:wrap;gap:4px 10px;}
#rf-experience .hb-l,#ch-stalls .hb-l{width:100%;}
#ch-stalls .hb-v{width:100%;text-align:left;}
}
/* one learner's modules: the bar stays within reach of its title */
#prof-body .dr-mods{max-width:700px;}
/* a flagged answer shown without a quote (see quoteLine) */
.ins-q.unq{font-size:13px;font-style:italic;color:var(--mut);}
/* The cohort numbers table has seven columns. On a phone it pushed the
 * whole page sideways; it scrolls inside its own card instead. */
#ch-heat{overflow-x:auto;-webkit-overflow-scrolling:touch;}
/* the numbered corners of the cohort chart, spelt out (phones only) */
.radar-key{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:8px;font-size:12px;color:var(--mut);}
.radar-key b{color:var(--navy);}
@media(max-width:760px){
/* Label and figure share the first line and the bar takes the second.
 * Without dense packing the figure dropped to a third line of its own,
 * adrift under the bar. */
.fu-row{grid-auto-flow:dense;}
}
@media(max-width:560px){
/* Four full-width tiles were a screen and a half of scrolling before
 * anything else; two across. */
.kpigrid{grid-template-columns:1fr 1fr;gap:10px;}
.kpi{padding:14px;}
.kpi-n{font-size:26px;}
}
/* Touch targets. A provider triaging on a handset was pressing links
 * 24 to 37px tall; a thumb needs 44. Phone and tablet widths only. */
@media(max-width:820px){
.dn,.chip,.dbtn,.dlink,.dout{min-height:44px;}
.chip{padding:9px 14px;}
.dlink{display:inline-flex;align-items:center;padding:8px 4px;}
#cmp-mods .hb,#cmp-time .hb,#cmp-active .hb{min-height:44px;}
#ev-link-url{min-height:44px;}
}
/* The engagement key: each tier's rule beside the chart that counts
 * it, in the chart's own colours. */
.tierkey{margin-top:14px;padding-top:12px;border-top:1px solid var(--off);display:grid;gap:6px;}
.tk-h{font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--mut);margin-bottom:2px;}
.tk{display:grid;grid-template-columns:10px 104px 1fr;align-items:baseline;gap:8px;font-size:12.5px;color:var(--ink);}
.tk i{width:10px;height:10px;border-radius:50%;align-self:center;}
.tk b{font-weight:700;color:var(--navy);}
.tk span{color:var(--mut);}
.tk-n{font-size:11.5px;color:var(--mut);margin-top:4px;}
/* Module insights. */
.dselect{flex:1;min-width:200px;max-width:560px;min-height:44px;border:1.5px solid var(--line);border-radius:11px;
  padding:10px 14px;font-family:inherit;font-size:13.5px;font-weight:600;background:#fff;color:var(--ink);}
.dselect:focus{outline:none;border-color:var(--mango);}
.dtag.mi-going{background:#FBF1E4;color:#7A4A10;white-space:nowrap;}
.dtag.mi-done{background:#E6F2EB;color:#1A7649;white-space:nowrap;}
.mi-tog{display:flex;align-items:center;gap:9px;width:100%;min-height:44px;border:none;background:none;padding:0;
  font-family:inherit;font-size:13px;color:var(--ink);text-align:left;cursor:pointer;}
.mi-tog:focus-visible{outline:2px solid var(--blue);outline-offset:2px;border-radius:8px;}
.mi-chev{flex:none;width:18px;color:var(--blue);font-size:17px;line-height:1;text-align:center;}
.mi-row.open td{background:#FBFAF9;border-bottom-color:transparent;}
.mi-detail td{background:#FBFAF9;padding:4px 14px 16px 33px;}
.mi-gh{font-size:11.5px;font-weight:800;color:var(--orange-deep);margin:10px 0 7px;}
.mi-gh.ok{color:#1A7649;}
.mi-mods{display:flex;flex-wrap:wrap;gap:6px;}
.mi-m{display:inline-flex;align-items:baseline;gap:7px;border-radius:9px;padding:6px 10px;font-size:12.5px;font-weight:600;line-height:1.3;}
.mi-m b{font-weight:800;font-size:11.5px;white-space:nowrap;}
.mi-m.going{background:#FBF1E4;color:#7A4A10;}
.mi-m.todo{background:#FBEAE6;color:var(--orange-deep);}
.mi-m.done{background:#E6F2EB;color:#1A7649;}
.mi-detail .dlink{margin-top:10px;}
/* Module tracker grid. */
.trk-key{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;font-size:12px;font-weight:600;color:var(--ink);margin-bottom:12px;}
.trk-key span{display:inline-flex;align-items:center;gap:6px;}
.trk-sw{width:14px;height:14px;border-radius:4px;display:inline-block;}
.trk-sw.done,.trk-c.done{background:#DCEFE3;color:#1A7649;}
.trk-sw.going,.trk-c.going{background:#FBEBD3;color:#7A4A10;}
.trk-sw.todo,.trk-c.todo{background:#F9DDD6;color:var(--orange-deep);}
.trk-sw.none,.trk-c.none{background:#EEEAE8;}
/* position:relative makes this box the positioning parent of the
 * cells' screen-reader labels. Without it those labels (absolutely
 * positioned) escape the scroll box and stretch the whole page
 * sideways by the grid's full width. */
.trk-wrap{position:relative;overflow:auto;max-height:70vh;border:1px solid var(--line);border-radius:12px;}
.trk-wrap:focus-visible{outline:2px solid var(--blue);outline-offset:2px;}
.trk{border-collapse:separate;border-spacing:0;font-size:12px;min-width:100%;}
.trk th,.trk td{border-bottom:1px solid #fff;border-right:1px solid #fff;}
.trk thead th{position:sticky;top:0;z-index:2;background:var(--navy);color:#fff;font-weight:600;text-align:center;
  vertical-align:bottom;padding:10px 8px;}
.trk-mh{min-width:104px;max-width:104px;}
.trk-mh span{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden;line-height:1.25;font-size:11.5px;}
.trk .trk-who{position:sticky;left:0;z-index:1;background:#fff;text-align:left;min-width:190px;max-width:220px;
  border-right:2px solid var(--line);}
.trk thead .trk-who{z-index:3;background:var(--navy);}
.trk .trk-co{background:#FBFAF9;color:var(--blue);font-weight:600;min-width:90px;max-width:140px;padding:0 10px;font-size:11.5px;}
.trk thead .trk-co{background:var(--navy);color:#fff;}
.trk-name{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;min-height:44px;border:none;background:none;
  padding:6px 10px;font-family:inherit;font-size:12.5px;color:var(--ink);text-align:left;cursor:pointer;}
.trk-name b{font-weight:700;color:var(--navy);}
.trk-name .dmut{font-size:11px;overflow:hidden;text-overflow:ellipsis;max-width:190px;white-space:nowrap;}
.trk-name:hover b{text-decoration:underline;}
.trk-name:focus-visible{outline:2px solid var(--blue);outline-offset:-2px;border-radius:8px;}
.trk-c{text-align:center;font-weight:700;height:44px;padding:0 6px;white-space:nowrap;}
.trk tbody tr:hover .trk-who{background:#FBFAF9;}
@media(max-width:560px){
.trk .trk-who{min-width:118px;max-width:132px;}
.trk-name{padding:6px 8px;}
.trk-name .dmut{display:none;}
.trk .trk-co{min-width:64px;max-width:90px;padding:0 6px;}
.trk-mh{min-width:84px;max-width:84px;}
.trk-c{font-size:11px;}
}
/* Cohort group card on a learner's profile. */
.grp-now{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:12px;font-size:13px;}
.grp-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;}
.grp-row .dselect{flex:1 1 220px;}
.grp-confirm{margin-top:12px;padding:12px 14px;border-radius:12px;background:#FBF1E4;color:#5C3A0E;font-size:13.5px;}
.grp-confirm .grp-row{margin-top:10px;}
.dbtn.navy{background:var(--navy);}
.dbtn.navy:hover{background:#0A3554;}
.grp-done{margin-top:12px;padding:10px 14px;border-radius:12px;background:#E6F2EB;color:#1A7649;font-weight:600;font-size:13.5px;}
.grp-err{margin-top:12px;padding:10px 14px;border-radius:12px;background:#FBEAE6;color:var(--orange-deep);font-weight:600;font-size:13.5px;}
/* Reflections by learner: one block per module, pressed open to read. */
.rfl-mod{border:1px solid var(--line);border-radius:12px;margin-top:8px;background:#fff;overflow:hidden;}
.rfl-mod.open{border-color:#D9D2CE;}
.rfl-modh{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;border:none;background:none;
  padding:10px 14px;font-family:inherit;font-size:13.5px;color:var(--ink);text-align:left;cursor:pointer;}
.rfl-modh:hover{background:#FBFAF9;}
.rfl-modh:focus-visible{outline:2px solid var(--blue);outline-offset:-2px;border-radius:12px;}
.rfl-modh b{flex:1;font-weight:700;color:var(--navy);overflow-wrap:anywhere;}
.rfl-modh .dmut{flex:none;white-space:nowrap;}
.rfl-qa{padding:2px 14px 14px 42px;border-top:1px solid var(--off);background:#FBFAF9;}
.rfl-item{padding:12px 0;border-bottom:1px solid var(--off);}
.rfl-item:last-child{border-bottom:none;padding-bottom:2px;}
.rfl-k{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.rfl-item .rf-q{font-size:12.5px;font-weight:600;color:var(--mut);margin-top:7px;}
.rfl-item .rf-a{font-size:14px;color:var(--ink);overflow-wrap:anywhere;white-space:pre-line;}
@media(max-width:560px){
.rfl-qa{padding-left:14px;}
.rfl-modh{flex-wrap:wrap;gap:4px 10px;}
.rfl-modh b{flex:1 1 70%;}
.rfl-modh .dmut{margin-left:28px;}
}
/* On a phone each learner reads as a card: the name leads, then each
 * figure on its own labelled line - no sideways scrolling. */
@media(max-width:560px){
.mi-table thead{display:none;}
.mi-table,.mi-table tbody{display:block;}
.mi-table tr{display:grid;grid-template-columns:1fr 1fr;gap:6px 12px;padding:12px 0;border-bottom:1px solid var(--off);}
.mi-table td{border:none;padding:0;display:flex;align-items:center;gap:8px;font-size:12.5px;}
.mi-table td[data-k]::before{content:attr(data-k);color:var(--mut);font-weight:600;flex:none;}
.mi-table td[data-k='Learner'],.mi-table td[data-k='Cohort'],.mi-table td[data-k='Flag'],.mi-table td[data-k='Status']{grid-column:1/-1;}
.mi-table td[data-k='Learner']::before,.mi-table td[data-k='Cohort']::before{content:none;}
.mi-table td[data-k='Cohort']{flex-wrap:wrap;}
.mi-table td[data-k='Cohort']:empty{display:none;}
.mi-table td .msb{margin-top:0;}
.mi-table tr.mi-detail{display:block;padding:0 0 12px;}
.mi-table tr.mi-detail td{display:block;padding:2px 10px 12px 12px;border-radius:12px;}
.mi-table .mi-act{grid-column:1/-1;}
.mi-row.open{border-bottom-color:transparent;}
.mi-row.open td{background:none;}
.dselect{max-width:none;width:100%;}
}
/* Signed out: nothing but the way in. */
body.signed-out .dn,body.signed-out .dsec,body.signed-out .dfoot,
body.signed-out .dheadr,body.signed-out .dnote{display:none!important;}
@media(max-width:820px){body.signed-out .dside{display:none;}}
`;
