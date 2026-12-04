/* Moving a learner between cohort groups, from the provider dashboard.
 *
 * Providers organise intakes in platform user groups (DECISIONS
 * 2026-09-17) and asked to move learners between them themselves
 * rather than emailing a list in. A provider may only touch THEIR
 * groups: a group is theirs when it holds at least one learner in
 * their scope and no learner outside it. Accounts that are not on the
 * learner roster (tutors, seat managers, excluded test accounts) are
 * ignored by that test, so a tutor sitting in a cohort group never
 * hides it. Pure functions - no I/O - so every rule here is testable. */

/** One group as stored by the roster tick (groups:v1). */
export interface StoredGroup {
  id: string;
  title: string;
  /** Lowercased member emails. */
  members: string[];
}

/** A group a provider may move learners into or out of. */
export interface MovableGroup {
  id: string;
  title: string;
  /** Learners from this provider's scope in the group. */
  count: number;
}

/** Roster learners as the scope test needs them: email plus whether
 * they sit inside the provider's scope. */
export interface ScopedLearner {
  email: string;
  inScope: boolean;
}

export function movableGroups(
  stored: StoredGroup[],
  learners: ScopedLearner[],
): MovableGroup[] {
  const scope = new Map<string, boolean>();
  for (const l of learners) scope.set(l.email.toLowerCase(), l.inScope);
  const out: MovableGroup[] = [];
  for (const g of stored) {
    let mine = 0;
    let theirs = 0;
    for (const raw of g.members) {
      const s = scope.get(raw.toLowerCase());
      if (s === true) mine++;
      else if (s === false) theirs++;
    }
    if (mine > 0 && theirs === 0) out.push({ id: g.id, title: g.title, count: mine });
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, "en-GB", { numeric: true }));
}

export type MovePlan =
  | { ok: true; add: string | null; remove: string[] }
  | { ok: false; reason: "not_your_group" | "already_there" };

/** What a move does: join the target group and leave every OTHER group
 * of this provider's that the learner is in. Groups outside the
 * provider's own are never touched. */
export function planMove(
  email: string,
  targetId: string,
  stored: StoredGroup[],
  movable: MovableGroup[],
): MovePlan {
  const mineIds = new Set(movable.map((g) => g.id));
  if (!mineIds.has(targetId)) return { ok: false, reason: "not_your_group" };
  const who = email.toLowerCase();
  const memberOf = stored
    .filter((g) => mineIds.has(g.id) && g.members.some((m) => m.toLowerCase() === who))
    .map((g) => g.id);
  const alreadyIn = memberOf.includes(targetId);
  const remove = memberOf.filter((id) => id !== targetId);
  if (alreadyIn && remove.length === 0) return { ok: false, reason: "already_there" };
  return { ok: true, add: alreadyIn ? null : targetId, remove };
}

/** The stored membership after a move, so the dashboard shows the new
 * group straight away instead of after the next roster sweep. */
export function applyMove(
  stored: StoredGroup[],
  email: string,
  plan: { add: string | null; remove: string[] },
): StoredGroup[] {
  const who = email.toLowerCase();
  return stored.map((g) => {
    if (g.id === plan.add && !g.members.some((m) => m.toLowerCase() === who)) {
      return { ...g, members: [...g.members, who] };
    }
    if (plan.remove.includes(g.id)) {
      return { ...g, members: g.members.filter((m) => m.toLowerCase() !== who) };
    }
    return g;
  });
}

/** A learner's tags after a move: group titles behave as tags
 * everywhere (scoping, cohort chips, CSVs), so the titles of groups
 * left drop and the joined group's title appears. Other tags stay. */
export function retag(
  tags: string[],
  leftTitles: string[],
  joinedTitle: string | null,
): string[] {
  const left = new Set(leftTitles.map((t) => t.toLowerCase()));
  const next = tags.filter((t) => !left.has(t.toLowerCase()));
  if (joinedTitle && !next.some((t) => t.toLowerCase() === joinedTitle.toLowerCase())) {
    next.push(joinedTitle);
  }
  return next;
}
