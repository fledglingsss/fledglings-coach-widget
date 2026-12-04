/* Moving learners between cohort groups: who may touch which group,
 * and what a move changes. Pure functions only. */
import { describe, expect, it } from "vitest";
import { applyMove, movableGroups, planMove, retag, type StoredGroup } from "../src/lib/group-moves";

const STORED: StoredGroup[] = [
  { id: "g7", title: "CW7", members: ["amy@swift.test", "ben@swift.test", "tutor@swift.test"] },
  { id: "g8", title: "CW8", members: ["cat@swift.test"] },
  { id: "gx", title: "Other College 25", members: ["zed@other.test"] },
  /* a mixed group: one of ours and one of theirs - nobody's to move */
  { id: "gm", title: "Mixed", members: ["amy@swift.test", "zed@other.test"] },
  { id: "ge", title: "Empty", members: [] },
];
const LEARNERS = [
  { email: "amy@swift.test", inScope: true },
  { email: "ben@swift.test", inScope: true },
  { email: "cat@swift.test", inScope: true },
  { email: "zed@other.test", inScope: false },
];

describe("movableGroups", () => {
  it("offers only groups holding our learners and nobody else's", () => {
    const g = movableGroups(STORED, LEARNERS);
    expect(g.map((x) => x.id)).toEqual(["g7", "g8"]);
    /* the tutor is not on the learner roster, so they neither count nor block */
    expect(g.find((x) => x.id === "g7")!.count).toBe(2);
  });
  it("gives a whole-school view every group with a learner in it", () => {
    const all = LEARNERS.map((l) => ({ ...l, inScope: true }));
    expect(movableGroups(STORED, all).map((x) => x.id).sort()).toEqual(["g7", "g8", "gm", "gx"]);
  });
});

describe("planMove", () => {
  const movable = movableGroups(STORED, LEARNERS);
  it("joins the target and leaves our other groups", () => {
    expect(planMove("Amy@Swift.test", "g8", STORED, movable)).toEqual({ ok: true, add: "g8", remove: ["g7"] });
  });
  it("never touches a group that is not ours", () => {
    const p = planMove("amy@swift.test", "g8", STORED, movable);
    expect(p.ok && p.remove).not.toContain("gm");
  });
  it("refuses another provider's group", () => {
    expect(planMove("amy@swift.test", "gx", STORED, movable)).toEqual({ ok: false, reason: "not_your_group" });
  });
  it("refuses a move to where they already are", () => {
    expect(planMove("cat@swift.test", "g8", STORED, movable)).toEqual({ ok: false, reason: "already_there" });
  });
});

describe("applyMove and retag", () => {
  it("mirrors the move in the stored membership", () => {
    const next = applyMove(STORED, "amy@swift.test", { add: "g8", remove: ["g7"] });
    expect(next.find((g) => g.id === "g8")!.members).toContain("amy@swift.test");
    expect(next.find((g) => g.id === "g7")!.members).not.toContain("amy@swift.test");
    expect(next.find((g) => g.id === "gm")!.members).toContain("amy@swift.test");
  });
  it("swaps the group title and keeps every other tag", () => {
    expect(retag(["Swift Learners", "CW7", "Official"], ["cw7"], "CW8")).toEqual(["Swift Learners", "Official", "CW8"]);
    expect(retag(["CW8"], [], "CW8")).toEqual(["CW8"]);
  });
});
