/* Module insights - who has finished what, learner by learner.
 *
 * The main dashboard payload carries at most twelve modules per
 * learner (enough for a profile panel), so it cannot answer "which
 * enrolled modules has each learner NOT finished". This builds the
 * full learner-by-module picture from the roster snapshot, compactly:
 * module titles are listed once and each learner refers to them by
 * index. Pure functions - no I/O - so every rule here is testable. */

import type { LwUserCourse } from "./learnworlds";
import { isModuleTitle } from "./skills-passport";

/** One learner's standing on one module:
 * [module index, percent complete, minutes spent].
 * 100 always and only means completed; an unfinished module never
 * reads above 99 however far through it the learner is. */
export type ModuleCell = [number, number, number];

export interface ModuleInsightLearner {
  name: string;
  email: string;
  tags: string[];
  /** The cohort to show beside their name (see lib/cohort-label.ts).
   * Absent on records built without it; `tags` still drives filters. */
  cohort?: string[];
  m: ModuleCell[];
}

export interface ModuleInsights {
  /** Every module any learner in scope is enrolled on, A to Z. */
  modules: string[];
  learners: ModuleInsightLearner[];
}

export interface InsightPerson {
  name: string;
  email: string;
  tags: string[];
  cohort?: string[];
  courses: LwUserCourse[];
}

export const COMPLETE_PCT = 100;
const MAX_UNFINISHED_PCT = 99;

function percentFor(course: LwUserCourse): number {
  if (course.completed) return COMPLETE_PCT;
  const rate = Math.round(course.progressRate ?? 0);
  return Math.max(0, Math.min(MAX_UNFINISHED_PCT, rate));
}

function compareTitles(a: string, b: string): number {
  return a.localeCompare(b, "en-GB", { numeric: true, sensitivity: "base" });
}

/** A learner enrolled twice on the same title (a re-issued course)
 * keeps their best standing on it, so a finished module is never
 * flagged as outstanding by its stale twin. */
function bestStandingByTitle(courses: LwUserCourse[]): Map<string, { pct: number; minutes: number }> {
  const best = new Map<string, { pct: number; minutes: number }>();
  for (const course of courses) {
    if (!isModuleTitle(course.title)) continue;
    const title = course.title.trim();
    const pct = percentFor(course);
    const minutes = Math.round((course.timeSeconds ?? 0) / 60);
    const previous = best.get(title);
    if (!previous) {
      best.set(title, { pct, minutes });
      continue;
    }
    best.set(title, {
      pct: Math.max(previous.pct, pct),
      minutes: Math.max(previous.minutes, minutes),
    });
  }
  return best;
}

export function buildModuleInsights(people: InsightPerson[]): ModuleInsights {
  const standings = people.map((person) => ({
    person,
    byTitle: bestStandingByTitle(person.courses),
  }));
  const titles = new Set<string>();
  for (const { byTitle } of standings) {
    for (const title of byTitle.keys()) titles.add(title);
  }
  const modules = [...titles].sort(compareTitles);
  const indexOf = new Map(modules.map((title, index) => [title, index]));

  const learners = standings
    .map(({ person, byTitle }) => ({
      name: person.name,
      email: person.email,
      tags: person.tags,
      ...(person.cohort ? { cohort: person.cohort } : {}),
      m: [...byTitle.entries()]
        .map(([title, s]): ModuleCell => [indexOf.get(title)!, s.pct, s.minutes])
        .sort((a, b) => a[0] - b[0]),
    }))
    .sort((a, b) => compareTitles(a.name, b.name));

  return { modules, learners };
}

export interface OutstandingRow {
  name: string;
  email: string;
  tags: string[];
  module: string;
  status: "In progress" | "Not started";
  pct: number;
  minutes: number;
}

/** Every enrolled-but-unfinished module, one row each - the chase
 * list behind the CSV export. Modules under way come before ones not
 * yet opened within each learner (closest to done first). */
export function outstandingRows(insights: ModuleInsights): OutstandingRow[] {
  const rows: OutstandingRow[] = [];
  for (const learner of insights.learners) {
    const unfinished = learner.m
      .filter((cell) => cell[1] < COMPLETE_PCT)
      .sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    for (const [moduleIndex, pct, minutes] of unfinished) {
      rows.push({
        name: learner.name,
        email: learner.email,
        tags: learner.tags,
        module: insights.modules[moduleIndex]!,
        status: pct > 0 ? "In progress" : "Not started",
        pct,
        minutes,
      });
    }
  }
  return rows;
}

/* ---------------- tracker: the learner-by-module grid ---------------- */

/** Column order for the tracker grid. Providers run modules in a set
 * order (day 1, day 2...) and their own trackers read left to right in
 * that order. The platform does not record it, so it is read from the
 * titles: "Day 3", "Week 2", "Month 4" run in that order, days before
 * weeks before months. Any other module follows, most completed first
 * (in a sequence, earlier modules have more learners finished), ties
 * A to Z. Only modules at least one of these learners is enrolled on
 * appear. */
export function trackerOrder(
  insights: ModuleInsights,
  learners: ModuleInsightLearner[] = insights.learners,
): number[] {
  const enrolled = new Map<number, number>();
  const done = new Map<number, number>();
  for (const learner of learners) {
    for (const [idx, pct] of learner.m) {
      enrolled.set(idx, (enrolled.get(idx) ?? 0) + 1);
      if (pct >= COMPLETE_PCT) done.set(idx, (done.get(idx) ?? 0) + 1);
    }
  }
  return [...enrolled.keys()].sort((a, b) => {
    const sa = programmeStep(insights.modules[a]!);
    const sb = programmeStep(insights.modules[b]!);
    if (sa && sb) return sa[0] - sb[0] || sa[1] - sb[1] || compareTitles(insights.modules[a]!, insights.modules[b]!);
    if (sa || sb) return sa ? -1 : 1;
    const da = done.get(a) ?? 0;
    const db = done.get(b) ?? 0;
    return db - da || compareTitles(insights.modules[a]!, insights.modules[b]!);
  });
}

/** Where a module sits in a programme, read from a title that starts
 * "Day 3", "Week 2" or "Month 4": days come before weeks before months.
 * Null when the title carries no step. */
export function programmeStep(title: string): [number, number] | null {
  const m = /^\s*(day|week|month)\s*(\d+)/i.exec(title);
  if (!m) return null;
  const unit = m[1]!.toLowerCase();
  return [unit === "day" ? 0 : unit === "week" ? 1 : 2, Number(m[2])];
}

export type TrackerStatus = "completed" | "outstanding" | "enrolled" | "none";

/** A learner's cohort tags: every tag except the provider's own scope
 * tag, which every learner in scope carries and so says nothing about
 * which intake they are in. Matches trkCohort on the dashboard. */
export function cohortTagsOf(tags: string[], scopeTag: string | null): string[] {
  return scopeTag ? tags.filter((x) => x !== scopeTag) : tags.slice();
}

/** Each learner's status on each module, in the words providers use
 * in their own trackers:
 *  - Completed: finished.
 *  - Outstanding: not finished, and the learner should have reached it
 *    by now - they have finished a module that comes after it, or at
 *    least half of their cohort (two or more learners) has finished it.
 *  - Enrolled: on the module, not finished, not yet due by either test.
 *  - none: not enrolled (a grey cell).
 * The platform records no due dates, so "due" is read from the
 * learner's own progress and their cohort's. Cohort figures come from
 * every learner in `cohortPool`, so filtering what is shown never
 * changes anybody's status. */
export function trackerStatuses(
  insights: ModuleInsights,
  learners: ModuleInsightLearner[],
  order: number[],
  scopeTag: string | null,
  cohortPool: ModuleInsightLearner[] = insights.learners,
): Map<string, Array<{ status: TrackerStatus; pct: number }>> {
  const enrolled = new Map<string, number>();
  const done = new Map<string, number>();
  for (const l of cohortPool) {
    for (const tag of cohortTagsOf(l.tags, scopeTag)) {
      for (const [idx, pct] of l.m) {
        const key = tag + "\u0000" + idx;
        enrolled.set(key, (enrolled.get(key) ?? 0) + 1);
        if (pct >= COMPLETE_PCT) done.set(key, (done.get(key) ?? 0) + 1);
      }
    }
  }
  const out = new Map<string, Array<{ status: TrackerStatus; pct: number }>>();
  for (const l of learners) {
    const byIdx = new Map(l.m.map((cell) => [cell[0], cell]));
    const tags = cohortTagsOf(l.tags, scopeTag);
    let lastDone = -1;
    order.forEach((idx, pos) => {
      const c = byIdx.get(idx);
      if (c && c[1] >= COMPLETE_PCT) lastDone = pos;
    });
    out.set(
      l.email,
      order.map((idx, pos) => {
        const c = byIdx.get(idx);
        if (!c) return { status: "none" as const, pct: 0 };
        if (c[1] >= COMPLETE_PCT) return { status: "completed" as const, pct: 100 };
        const cohortPast = tags.some((tag) => {
          const key = tag + "\u0000" + idx;
          const e = enrolled.get(key) ?? 0;
          return e >= 2 && (done.get(key) ?? 0) * 2 >= e;
        });
        return { status: pos < lastDone || cohortPast ? ("outstanding" as const) : ("enrolled" as const), pct: c[1] };
      }),
    );
  }
  return out;
}

export const TRACKER_WORDS: Record<TrackerStatus, string> = {
  completed: "Completed",
  outstanding: "Outstanding",
  enrolled: "Enrolled",
  none: "",
};

/** The cohort written beside a learner in the tracker and its
 * downloads: their cohort label where the record carries one, else
 * every tag but the provider's own. The status sums above deliberately
 * keep using every tag - a learner's intake group is a fair pool to
 * compare them against even though it is not what the column shows. */
export function shownCohort(learner: ModuleInsightLearner, scopeTag: string | null): string {
  return (learner.cohort ?? cohortTagsOf(learner.tags, scopeTag)).join(", ");
}

/** Learners in tracker order: grouped by cohort, then by name. */
export function trackerLearnerOrder(
  learners: ModuleInsightLearner[],
  scopeTag: string | null,
): ModuleInsightLearner[] {
  const cohort = (l: ModuleInsightLearner) => shownCohort(l, scopeTag);
  return learners
    .slice()
    .sort((a, b) => compareTitles(cohort(a), cohort(b)) || compareTitles(a.name, b.name));
}

/** The tracker as spreadsheet rows (the CSV): a header, then one row
 * per learner with a column per module in tracker order. */
export function trackerTable(
  insights: ModuleInsights,
  learners: ModuleInsightLearner[] = insights.learners,
  scopeTag: string | null = null,
): string[][] {
  const order = trackerOrder(insights, learners);
  const sorted = trackerLearnerOrder(learners, scopeTag);
  const statuses = trackerStatuses(insights, sorted, order, scopeTag);
  const header = ["Name", "Email", "Cohort", ...order.map((i) => insights.modules[i]!)];
  const rows = sorted.map((learner) => [
    learner.name,
    learner.email,
    shownCohort(learner, scopeTag),
    ...statuses.get(learner.email)!.map((x) => TRACKER_WORDS[x.status] || "Not enrolled"),
  ]);
  return [header, ...rows];
}

/** One tracker cell in words, as the on-screen grid describes it. */
export function trackerWord(cell: ModuleCell | undefined): string {
  if (!cell) return "Not enrolled";
  if (cell[1] >= COMPLETE_PCT) return "Completed";
  if (cell[1] > 0) return `In progress (${cell[1]}%)`;
  return "Not started";
}
