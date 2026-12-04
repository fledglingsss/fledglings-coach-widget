/* Which of a learner's tags a Cohort column shows. */
import { describe, expect, it } from "vitest";

import { cohortLabels } from "../src/lib/cohort-label";
import { buildXlsx, filterRange, type XlsxSheet } from "../src/lib/xlsx";

const GROUPS = new Set(["Swift Learners (09/26)", "Swift Learners (10/26)"]);

describe("cohort label", () => {
  it("shows the cohort code, not the provider tag or the intake group", () => {
    expect(
      cohortLabels(["Swift Learners - Official", "CE13", "Swift Learners (09/26)"], "Swift Learners - Official", GROUPS),
    ).toEqual(["CE13"]);
  });

  it("drops every intake group a learner sits in, not just the first", () => {
    expect(
      cohortLabels(
        ["Swift Learners - Official", "Swift Learners (09/26)", "WL45", "Swift Learners (10/26)"],
        "Swift Learners - Official",
        GROUPS,
      ),
    ).toEqual(["WL45"]);
  });

  it("keeps the intake group for a learner with no cohort code, rather than a blank", () => {
    expect(
      cohortLabels(["Swift Learners - Official", "Swift Learners (09/26)"], "Swift Learners - Official", GROUPS),
    ).toEqual(["Swift Learners (09/26)"]);
  });

  it("still shows a cohort code when the provider names their groups after cohorts", () => {
    expect(cohortLabels(["Swift Learners", "CW7"], "Swift Learners", new Set(["CW7", "CW8"]))).toEqual(["CW7"]);
  });

  it("leaves the whole-school view its provider tags, which say whose learner this is", () => {
    expect(
      cohortLabels(["Swift Learners - Official", "CE13", "Swift Learners (09/26)"], null, GROUPS),
    ).toEqual(["Swift Learners - Official", "CE13"]);
  });

  it("shows nothing for a learner who carries only their provider's tag", () => {
    expect(cohortLabels(["Kido"], "Kido", GROUPS)).toEqual([]);
  });
});

describe("workbook header filter", () => {
  const cell = (v: string) => ({ v });
  const tracker: XlsxSheet = {
    name: "Tracker",
    autoFilter: true,
    rows: [
      [cell("Name"), cell("Cohort"), cell("Day 1")],
      [cell("Amy"), cell("CE13"), cell("Completed")],
      [cell("Ben"), cell("CE14"), cell("Outstanding")],
    ],
  };

  it("covers every column of the header down to the last row", () => {
    expect(filterRange(tracker)).toBe("A1:C3");
  });

  it("asks for no filter on a sheet that did not want one, or has no rows to filter", () => {
    expect(filterRange({ ...tracker, autoFilter: false })).toBeNull();
    expect(filterRange({ ...tracker, rows: [tracker.rows[0]!] })).toBeNull();
  });

  it("writes the filter on the sheet and as the workbook's hidden name, like a file saved by Excel", () => {
    const text = new TextDecoder().decode(buildXlsx([tracker, { name: "Key", rows: [[cell("Help")]] }]));
    expect(text).toContain('<autoFilter ref="A1:C3"/>');
    expect(text).toContain(
      `<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'Tracker'!$A$1:$C$3</definedName>`,
    );
    /* one filter only: the Key sheet has none */
    expect(text.split("<autoFilter").length - 1).toBe(1);
    /* the filter must sit after the data and before the page settings */
    const sheet = text.slice(text.indexOf("<sheetData>"));
    expect(sheet.indexOf("</sheetData>")).toBeLessThan(sheet.indexOf("<autoFilter"));
    expect(sheet.indexOf("<autoFilter")).toBeLessThan(sheet.indexOf("<pageMargins"));
  });
});
