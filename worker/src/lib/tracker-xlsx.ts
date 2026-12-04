/* The module tracker as an Excel workbook laid out like providers' own
 * hand-kept trackers (feedback 2026-12-01, Swift): a Notes column, the
 * learner's name, cohort and status, then one column per module saying
 * Completed (green), Outstanding (red) or Enrolled, with grey where the
 * learner is not on that module. A second sheet explains the words. */

import {
  type ModuleInsightLearner,
  type ModuleInsights,
  TRACKER_WORDS,
  shownCohort,
  trackerLearnerOrder,
  trackerOrder,
  trackerStatuses,
} from "./module-insights";
import { XS, type XlsxCell, buildXlsx } from "./xlsx";

const STATUS_STYLE = {
  completed: XS.completed,
  outstanding: XS.outstanding,
  enrolled: XS.enrolled,
  none: XS.none,
} as const;

export function trackerWorkbook(
  insights: ModuleInsights,
  learners: ModuleInsightLearner[],
  scopeTag: string | null,
  generatedOn: string,
): Uint8Array {
  const order = trackerOrder(insights, learners);
  const sorted = trackerLearnerOrder(learners, scopeTag);
  /* Cohort comparisons use every learner in scope, so a filtered
   * download marks the same cells Outstanding as the full one. */
  const statuses = trackerStatuses(insights, sorted, order, scopeTag, insights.learners);

  const header: XlsxCell[] = [
    { v: "Notes:", s: XS.header },
    { v: "Name", s: XS.header },
    { v: "Cohort", s: XS.header },
    { v: "Status", s: XS.header },
    ...order.map((i) => ({ v: insights.modules[i]!, s: XS.header })),
  ];
  const rows: XlsxCell[][] = [header];
  let lastCohort: string | null = null;
  for (const l of sorted) {
    const cohort = shownCohort(l, scopeTag);
    /* a blank spacer row between cohorts, as in the provider's sheet */
    if (lastCohort !== null && cohort !== lastCohort) {
      rows.push([
        { v: "", s: XS.who },
        { v: "", s: XS.who },
        { v: "", s: XS.who },
        { v: "", s: XS.who },
        ...order.map(() => ({ v: "", s: XS.plain })),
      ]);
    }
    lastCohort = cohort;
    rows.push([
      { v: "", s: XS.who },
      { v: l.name || l.email, s: XS.who },
      { v: cohort, s: XS.who },
      { v: "Live", s: XS.live },
      ...statuses.get(l.email)!.map((x) => ({ v: TRACKER_WORDS[x.status], s: STATUS_STYLE[x.status] })),
    ]);
  }

  const key: XlsxCell[][] = [
    [{ v: "How to read this tracker", s: XS.keyHead }],
    [{ v: "" }],
    [{ v: "Completed", s: XS.completed }, { v: "The learner has finished this module.", s: XS.keyText }],
    [
      { v: "Outstanding", s: XS.outstanding },
      {
        v:
          "Not finished yet, and the learner should have reached it: they have finished a module that comes after it, " +
          "or at least half of their cohort has finished it.",
        s: XS.keyText,
      },
    ],
    [{ v: "Enrolled", s: XS.enrolled }, { v: "On the module and not yet due.", s: XS.keyText }],
    [{ v: "", s: XS.none }, { v: "Not enrolled on this module.", s: XS.keyText }],
    [{ v: "" }],
    [
      { v: "Module order", s: XS.keyHead },
      { v: "Modules run in programme order: days, then weeks, then months. Any module without a day, week or month in its title comes after, most completed first.", s: XS.keyText },
    ],
    [
      { v: "Filtering", s: XS.keyHead },
      { v: "Every heading on the Tracker sheet has a filter arrow: pick a cohort, or show only the learners marked Outstanding on a module.", s: XS.keyText },
    ],
    [{ v: "Generated", s: XS.keyHead }, { v: generatedOn, s: XS.keyText }],
  ];

  return buildXlsx([
    {
      name: "Tracker",
      rows,
      widths: [14, 24, 12, 10, ...order.map(() => 16)],
      headerHeight: 66,
      freeze: { rows: 1, cols: 4 },
      /* providers filter their own sheet by cohort and by status */
      autoFilter: true,
    },
    { name: "Key", rows: key, widths: [16, 80] },
  ]);
}
