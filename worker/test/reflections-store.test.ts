/* The reflections snapshot's storage form: compact on disk, unchanged
 * in memory, and readable whichever form it was written in. */
import { describe, expect, it } from "vitest";

import { emptyState, type RawReflectionRow } from "../src/lib/reflections";
import {
  appendWithinLimit,
  metaOf,
  packResponses,
  parseReflections,
  serialiseReflections,
  unpackResponses,
} from "../src/lib/reflections-store";

function row(over: Partial<RawReflectionRow> = {}): RawReflectionRow {
  return {
    email: "amy@swift.test",
    courseTitle: "Budgeting That Actually Works",
    unitTitle: "Initial Self - Reflection",
    kind: "pre",
    submittedAt: 1_760_000_000,
    question: "How confident are you with a monthly budget?",
    answer: "6 / 10",
    ...over,
  };
}

/* a realistic spread: several learners, units and questions, in the
 * order a sweep reads them */
function manyRows(): RawReflectionRow[] {
  const rows: RawReflectionRow[] = [];
  for (let learner = 0; learner < 40; learner++) {
    for (const [courseTitle, unitTitle, kind] of [
      ["Budgeting That Actually Works", "Initial Self - Reflection", "pre"],
      ["Budgeting That Actually Works", "Post Completion Feedback", "post"],
      ["What is Safeguarding?", "Initial Self - Reflection", "pre"],
    ] as const) {
      for (let q = 0; q < 6; q++) {
        rows.push(
          row({
            email: `learner${learner}@swift.test`,
            courseTitle,
            unitTitle,
            kind,
            submittedAt: learner % 7 === 0 ? null : 1_760_000_000 + learner * 60 + q,
            question: `Question ${q} of the ${kind} reflection?`,
            answer: q % 3 === 0 ? `${(learner + q) % 10} / 10` : q % 5 === 0 ? "" : `Answer ${learner}-${q}, with "quotes" and a comma`,
          }),
        );
      }
    }
  }
  return rows;
}

describe("reflections store", () => {
  it("gives back exactly the answers it was given, in the same order", () => {
    const rows = manyRows();
    expect(unpackResponses(packResponses(rows))).toEqual(rows);
  });

  it("keeps two units apart when only their kind differs", () => {
    const rows = [row({ kind: "pre" }), row({ kind: "post" })];
    const packed = packResponses(rows);
    expect(packed.units).toHaveLength(2);
    expect(unpackResponses(packed)).toEqual(rows);
  });

  it("stores each learner, unit and question once however many answers share them", () => {
    const packed = packResponses(manyRows());
    expect(packed.emails).toHaveLength(40);
    expect(packed.units).toHaveLength(3);
    expect(packed.questions).toHaveLength(12);
    expect(packed.rows).toHaveLength(40 * 3 * 6);
  });

  it("writes a snapshot far smaller than the plain list did", () => {
    const state = { ...emptyState(1, new Date()), responses: manyRows() };
    const plain = JSON.stringify(state).length;
    const packed = serialiseReflections(state).length;
    expect(packed).toBeLessThan(plain / 3);
  });

  it("round-trips a whole snapshot, leaving every other field alone", () => {
    const state = {
      ...emptyState(41, new Date("2026-12-04T09:00:00Z")),
      status: "ready" as const,
      responses: manyRows(),
      userTags: { "amy@swift.test": ["Swift Learners"] },
      droppedRows: 3,
    };
    expect(parseReflections(serialiseReflections(state))).toEqual(state);
  });

  it("still reads a snapshot written as a plain list, before the compact form", () => {
    const state = { ...emptyState(1, new Date()), responses: [row(), row({ answer: "8 / 10" })] };
    const legacy = JSON.stringify(state);
    expect(parseReflections(legacy)).toEqual(state);
  });

  it("leaves a snapshot with no answers field as it is: not built yet", () => {
    const parsed = parseReflections(JSON.stringify({ status: "ready", builtAt: "2026-12-04T09:00:00Z" }));
    expect(parsed).not.toBeNull();
    expect(parsed!.responses).toBeUndefined();
  });

  it("reads nothing from nothing, or from text that is not a snapshot", () => {
    expect(parseReflections(null)).toBeNull();
    expect(parseReflections("")).toBeNull();
    expect(parseReflections("not json")).toBeNull();
    expect(parseReflections("null")).toBeNull();
  });

  it("drops an entry that points nowhere rather than showing it as somebody else's answer", () => {
    const packed = packResponses([row(), row({ email: "ben@swift.test" })]);
    packed.rows.push([99, 0, 0, null, "orphan"]);
    const rows = unpackResponses(packed);
    expect(rows).toHaveLength(2);
    expect(rows.some((r) => r.answer === "orphan")).toBe(false);
  });

  it("counts every answer that does not fit a full store, and drops none quietly", () => {
    const stored = [row(), row()];
    /* room for three more of the five offered */
    expect(appendWithinLimit(stored, [row(), row(), row(), row(), row()], 5)).toBe(2);
    expect(stored).toHaveLength(5);
    /* already full: nothing fits, everything is counted */
    expect(appendWithinLimit(stored, [row(), row()], 5)).toBe(2);
    expect(stored).toHaveLength(5);
    /* plenty of room: nothing counted */
    expect(appendWithinLimit(stored, [row()], 100)).toBe(0);
    expect(stored).toHaveLength(6);
  });

  it("summarises a snapshot for the jobs that only need its date and counts", () => {
    const state = {
      ...emptyState(1, new Date("2026-12-04T09:00:00Z")),
      responses: manyRows(),
      droppedRows: 12,
      unreadResponses: 40,
    };
    expect(metaOf(state)).toEqual({
      builtAt: "2026-12-04T09:00:00.000Z",
      rows: 720,
      droppedRows: 12,
      unreadResponses: 40,
    });
    /* a snapshot from before the counters existed reports none */
    expect(metaOf({ ...emptyState(1, new Date()), responses: [] })).toMatchObject({ droppedRows: 0, unreadResponses: 0 });
  });
});
