/* Module insights: which enrolled modules each learner has and has
 * not finished. Pure rules, no I/O. */
import { describe, expect, it } from "vitest";

import {
  buildModuleInsights,
  outstandingRows,
  type InsightPerson,
} from "../src/lib/module-insights";

function person(name: string, courses: InsightPerson["courses"], tags: string[] = []): InsightPerson {
  return { name, email: `${name.toLowerCase().replace(/ /g, ".")}@swift.test`, tags, courses };
}

describe("module insights", () => {
  it("lists every enrolled module once, A to Z, and points learners at it by index", () => {
    const insights = buildModuleInsights([
      person("Amy Ash", [
        { title: "Module 10: Payslips", progressRate: 0, completed: false },
        { title: "Module 2: Budgeting", progressRate: 100, completed: true },
      ]),
      person("Ben Bell", [{ title: "Module 2: Budgeting", progressRate: 40, completed: false }]),
    ]);
    /* Numeric-aware: Module 2 sorts before Module 10. */
    expect(insights.modules).toEqual(["Module 2: Budgeting", "Module 10: Payslips"]);
    expect(insights.learners.map((l) => l.name)).toEqual(["Amy Ash", "Ben Bell"]);
    expect(insights.learners[0]!.m).toEqual([
      [0, 100, 0],
      [1, 0, 0],
    ]);
    expect(insights.learners[1]!.m).toEqual([[0, 40, 0]]);
  });

  it("never shows an unfinished module as complete, however far through it is", () => {
    const insights = buildModuleInsights([
      person("Amy Ash", [{ title: "Budgeting", progressRate: 100, completed: false }]),
    ]);
    /* 100 is reserved for genuinely completed modules. */
    expect(insights.learners[0]!.m[0]![1]).toBe(99);
    expect(outstandingRows(insights)).toHaveLength(1);
  });

  it("does not flag a finished module because of a stale duplicate enrolment", () => {
    const insights = buildModuleInsights([
      person("Amy Ash", [
        { title: "Budgeting", progressRate: 20, completed: false, timeSeconds: 600 },
        { title: "Budgeting", progressRate: 100, completed: true, timeSeconds: 1800 },
      ]),
    ]);
    expect(insights.modules).toEqual(["Budgeting"]);
    expect(insights.learners[0]!.m).toEqual([[0, 100, 30]]);
    expect(outstandingRows(insights)).toEqual([]);
  });

  it("leaves out container courses that are not learner modules", () => {
    const insights = buildModuleInsights([
      person("Amy Ash", [
        { title: "Online Safety Games", progressRate: 0, completed: false },
        { title: "Budgeting", progressRate: 0, completed: false },
      ]),
    ]);
    expect(insights.modules).toEqual(["Budgeting"]);
  });

  it("builds the chase list: only unfinished modules, the nearly-done ones first", () => {
    const insights = buildModuleInsights([
      person(
        "Amy Ash",
        [
          { title: "Budgeting", progressRate: 100, completed: true },
          { title: "Payslips", progressRate: 0, completed: false },
          { title: "Interviews", progressRate: 65, completed: false, timeSeconds: 1260 },
        ],
        ["Swift Learners"],
      ),
      person("Cal Cole", [{ title: "Budgeting", progressRate: 100, completed: true }]),
    ]);
    const rows = outstandingRows(insights);
    expect(rows.map((r) => [r.name, r.module, r.status, r.pct, r.minutes])).toEqual([
      ["Amy Ash", "Interviews", "In progress", 65, 21],
      ["Amy Ash", "Payslips", "Not started", 0, 0],
    ]);
    expect(rows[0]!.tags).toEqual(["Swift Learners"]);
  });

  it("keeps a learner with no enrolments in the picture, with nothing outstanding", () => {
    const insights = buildModuleInsights([person("Dee Dunn", [])]);
    expect(insights.learners).toHaveLength(1);
    expect(insights.learners[0]!.m).toEqual([]);
    expect(outstandingRows(insights)).toEqual([]);
  });
});

import { cohortTagsOf, trackerOrder, trackerStatuses, trackerTable, trackerWord } from "../src/lib/module-insights";
import { trackerWorkbook } from "../src/lib/tracker-xlsx";
import { columnName, crc32 } from "../src/lib/xlsx";

describe("tracker grid", () => {
  const insights = {
    modules: ["Day 2 Safeguarding", "Day 1 Pay", "Day 3 Online"],
    learners: [
      { name: "Amy", email: "a@x", tags: ["CW7"], m: [[0, 100, 5], [1, 100, 9], [2, 40, 3]] as [number, number, number][] },
      { name: "Ben", email: "b@x", tags: ["CW7"], m: [[1, 100, 4], [0, 0, 0]] as [number, number, number][] },
      { name: "Cat", email: "c@x", tags: ["CW8"], m: [[1, 60, 2]] as [number, number, number][] },
    ],
  };
  it("orders columns most finished first, as a sequence runs", () => {
    /* Day 1: 2 finished, Day 2: 1, Day 3: 0 */
    expect(trackerOrder(insights)).toEqual([1, 0, 2]);
  });
  it("puts days, weeks and months in programme order even when fewer have finished Day 1", () => {
    const prog = {
      modules: ["Month 3: Pressure", "Day 2: Safe", "Week 1: Intro", "Day 10: Last", "Day 1: Pay", "Careers bonus"],
      learners: [
        { name: "A", email: "a@x", tags: [], m: [[0, 100, 1], [1, 100, 1], [2, 100, 1], [3, 100, 1], [4, 0, 0], [5, 100, 1]] as [number, number, number][] },
      ],
    };
    expect(trackerOrder(prog).map((i) => prog.modules[i])).toEqual([
      "Day 1: Pay", "Day 2: Safe", "Day 10: Last", "Week 1: Intro", "Month 3: Pressure", "Careers bonus",
    ]);
  });
  it("orders by the learners shown, so a cohort filter reorders honestly", () => {
    expect(trackerOrder(insights, [insights.learners[2]!])).toEqual([1]);
  });
  it("writes every cell in words, never a bare number", () => {
    expect(trackerWord(undefined)).toBe("Not enrolled");
    expect(trackerWord([0, 100, 1])).toBe("Completed");
    expect(trackerWord([0, 99, 1])).toBe("In progress (99%)");
    expect(trackerWord([0, 0, 0])).toBe("Not started");
  });
  it("builds the spreadsheet with a column per module in tracker order", () => {
    const t = trackerTable(insights);
    expect(t[0]).toEqual(["Name", "Email", "Cohort", "Day 1 Pay", "Day 2 Safeguarding", "Day 3 Online"]);
    expect(t[2]).toEqual(["Ben", "b@x", "CW7", "Completed", "Outstanding", "Not enrolled"]);
  });
  it("marks a module Outstanding once a later one is finished", () => {
    const solo = {
      modules: ["A", "B", "C"],
      learners: [
        { name: "Dee", email: "d@x", tags: ["Swift", "CW9"], m: [[0, 100, 1], [1, 50, 1], [2, 100, 1]] as [number, number, number][] },
        { name: "Eve", email: "e@x", tags: ["Swift", "CW9"], m: [[0, 100, 1], [1, 100, 1], [2, 0, 0]] as [number, number, number][] },
      ],
    };
    const s = trackerStatuses(solo, solo.learners, [0, 1, 2], "Swift");
    expect(s.get("d@x")!.map((x) => x.status)).toEqual(["completed", "outstanding", "completed"]);
    /* C: one of two finished, so half the cohort is past it */
    expect(s.get("e@x")!.map((x) => x.status)).toEqual(["completed", "completed", "outstanding"]);
  });
  it("leaves a module Enrolled while the cohort has not reached it", () => {
    const early = {
      modules: ["A", "B"],
      learners: [
        { name: "Fay", email: "f@x", tags: ["CW1"], m: [[0, 100, 1], [1, 0, 0]] as [number, number, number][] },
        { name: "Gus", email: "g@x", tags: ["CW1"], m: [[0, 20, 1], [1, 0, 0]] as [number, number, number][] },
        { name: "Hal", email: "h@x", tags: ["CW1"], m: [[0, 0, 0], [1, 0, 0]] as [number, number, number][] },
      ],
    };
    const s = trackerStatuses(early, early.learners, [0, 1], null);
    expect(s.get("g@x")!.map((x) => x.status)).toEqual(["enrolled", "enrolled"]);
    expect(s.get("f@x")!.map((x) => x.status)).toEqual(["completed", "enrolled"]);
  });
  it("never counts the provider's own scope tag as a cohort", () => {
    expect(cohortTagsOf(["Swift", "WL46"], "Swift")).toEqual(["WL46"]);
    expect(cohortTagsOf(["Swift", "WL46"], null)).toEqual(["Swift", "WL46"]);
  });
});

describe("tracker workbook", () => {
  const insights = {
    modules: ["Day 1: Pay & Tax", "Day 2 <Safeguarding>"],
    learners: [
      { name: "=Amy", email: "a@x", tags: ["Swift", "CW7"], m: [[0, 100, 5], [1, 100, 9]] as [number, number, number][] },
      { name: "Ben", email: "b@x", tags: ["Swift", "CW8"], m: [[0, 30, 4]] as [number, number, number][] },
    ],
  };
  const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
  it("is a zip with every part a workbook needs", () => {
    const bytes = trackerWorkbook(insights, insights.learners, "Swift", "4 December 2026");
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04]);
    const t = text(bytes);
    for (const part of ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/styles.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml"]) {
      expect(t).toContain(part);
    }
  });
  it("lays the sheet out like the provider's tracker", () => {
    const t = text(trackerWorkbook(insights, insights.learners, "Swift", "4 December 2026"));
    expect(t).toContain(">Notes:<");
    expect(t).toContain(">Status<");
    expect(t).toContain(">Live<");
    expect(t).toContain(">CW7<");
    expect(t).not.toContain(">Swift<");
    expect(t).toContain(">Completed<");
    expect(t).toContain('state="frozen"');
  });
  it("escapes names and titles and never writes a formula", () => {
    const t = text(trackerWorkbook(insights, insights.learners, "Swift", "x"));
    expect(t).toContain("Day 1: Pay &amp; Tax");
    expect(t).toContain("Day 2 &lt;Safeguarding&gt;");
    expect(t).toContain(">=Amy<");
    expect(t).not.toContain("<f>");
  });
  it("names columns past Z the way Excel does", () => {
    expect(columnName(0)).toBe("A");
    expect(columnName(25)).toBe("Z");
    expect(columnName(26)).toBe("AA");
    expect(columnName(701)).toBe("ZZ");
    expect(columnName(702)).toBe("AAA");
  });
  it("checksums with standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
});
