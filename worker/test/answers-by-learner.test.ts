/* The By-learner list: who has written what, without shipping every
 * answer to the page. */
import { describe, expect, it } from "vitest";

import { answersByLearner, type RawReflectionRow } from "../src/lib/reflections";

function row(email: string, answer: string, submittedAt: number | null): RawReflectionRow {
  return {
    email,
    courseTitle: "Budgeting",
    unitTitle: "Pre",
    kind: "pre",
    submittedAt,
    question: "How confident are you?",
    answer,
  };
}

describe("answers by learner", () => {
  it("counts each learner's written answers and remembers their newest", () => {
    const counts = answersByLearner([
      row("amy@swift.test", "Fairly", 100),
      row("amy@swift.test", "Much more now", 300),
      row("ben@swift.test", "Not very", 200),
    ]);
    expect(counts).toEqual([
      ["amy@swift.test", 2, 300],
      ["ben@swift.test", 1, 200],
    ]);
  });

  it("puts the most recently heard-from learner first", () => {
    const counts = answersByLearner([
      row("old@swift.test", "A while back", 10),
      row("new@swift.test", "Just now", 999),
    ]);
    expect(counts.map((c) => c[0])).toEqual(["new@swift.test", "old@swift.test"]);
  });

  it("does not count a skipped question as something the learner wrote", () => {
    const counts = answersByLearner([
      row("amy@swift.test", "", 500),
      row("amy@swift.test", "A real answer", 100),
      row("ben@swift.test", "", 400),
    ]);
    /* Ben only ever skipped, so he has no written record at all. */
    expect(counts).toEqual([["amy@swift.test", 1, 100]]);
  });

  it("treats one learner's address as one learner whatever its capitals", () => {
    const counts = answersByLearner([
      row("Amy@Swift.test", "One", 100),
      row("amy@swift.test", "Two", 200),
    ]);
    expect(counts).toEqual([["amy@swift.test", 2, 200]]);
  });

  it("keeps a learner whose answers carry no date", () => {
    expect(answersByLearner([row("amy@swift.test", "Undated", null)])).toEqual([
      ["amy@swift.test", 1, null],
    ]);
  });
});
