/* How the reflections snapshot is written to, and read from, storage.
 *
 * A snapshot holds every answer every learner has written. Kept as a
 * plain list, each answer repeated its learner's address, its module
 * and unit titles and the full question text: about 300 bytes a row,
 * of which the answer itself averaged 21. At 20,000 rows that was a
 * 6 MB value parsed in full on every reflections request, and the row
 * cap that kept it there had silently cut the store off after 7 of 41
 * modules (found on the QA pass of 2026-12-04).
 *
 * Stored, the answers are three lookup lists and one short entry per
 * answer that points into them: about 50 bytes a row. In memory
 * nothing changes: readers still get RawReflectionRow objects, so no
 * view, export or count needs to know. Reading accepts the old plain
 * list too, so a snapshot written before this existed stays readable
 * until the next rebuild replaces it. */

import type { RawReflectionRow, ReflectionKind, ReflectionsState } from "./reflections";

/** [learner index, unit index, question index, submitted at, answer] */
export type PackedRow = [number, number, number, number | null, string];

export interface PackedResponses {
  /** Marks the packed form, and its version. */
  packed: 1;
  emails: string[];
  /** [module title, unit title, kind] */
  units: Array<[string, string, ReflectionKind]>;
  questions: string[];
  rows: PackedRow[];
}

/** A snapshot built by this version of the store. Older snapshots
 * carry no number, which marks them due for a rebuild. */
export const REFLECTIONS_STORE_VERSION = 2;

function indexIn(list: string[], seen: Map<string, number>, value: string): number {
  const known = seen.get(value);
  if (known !== undefined) return known;
  const index = list.length;
  list.push(value);
  seen.set(value, index);
  return index;
}

export function packResponses(rows: RawReflectionRow[]): PackedResponses {
  const emails: string[] = [];
  const questions: string[] = [];
  const units: PackedResponses["units"] = [];
  const emailIndex = new Map<string, number>();
  const questionIndex = new Map<string, number>();
  const unitIndex = new Map<string, number>();
  const packedRows: PackedRow[] = [];
  for (const row of rows) {
    /* three titles identify a unit; JSON gives a key no title can forge */
    const unitKey = JSON.stringify([row.courseTitle, row.unitTitle, row.kind]);
    let unit = unitIndex.get(unitKey);
    if (unit === undefined) {
      unit = units.length;
      units.push([row.courseTitle, row.unitTitle, row.kind]);
      unitIndex.set(unitKey, unit);
    }
    packedRows.push([
      indexIn(emails, emailIndex, row.email),
      unit,
      indexIn(questions, questionIndex, row.question),
      row.submittedAt,
      row.answer,
    ]);
  }
  return { packed: 1, emails, units, questions, rows: packedRows };
}

export function unpackResponses(packed: PackedResponses): RawReflectionRow[] {
  const rows: RawReflectionRow[] = [];
  for (const [emailAt, unitAt, questionAt, submittedAt, answer] of packed.rows) {
    const email = packed.emails[emailAt];
    const unit = packed.units[unitAt];
    const question = packed.questions[questionAt];
    /* an entry pointing nowhere is dropped rather than shown as
     * somebody else's answer */
    if (email === undefined || unit === undefined || question === undefined) continue;
    rows.push({
      email,
      courseTitle: unit[0],
      unitTitle: unit[1],
      kind: unit[2],
      submittedAt,
      question,
      answer,
    });
  }
  return rows;
}

function isPacked(value: unknown): value is PackedResponses {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    (value as { packed?: unknown }).packed === 1 &&
    Array.isArray((value as { rows?: unknown }).rows)
  );
}

/** The snapshot as it is written to storage. */
export function serialiseReflections(state: ReflectionsState): string {
  return JSON.stringify({ ...state, responses: packResponses(state.responses ?? []) });
}

/** A stored snapshot back as the state every reader expects. Accepts
 * the packed form and the plain list that came before it; a snapshot
 * with no answers field at all keeps none (readers treat that as "not
 * built yet"). Null for nothing stored or unreadable text. */
export function parseReflections(raw: string | null): ReflectionsState | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const stored = parsed as Omit<ReflectionsState, "responses"> & { responses?: unknown };
  if (isPacked(stored.responses)) {
    return { ...stored, responses: unpackResponses(stored.responses) };
  }
  return stored as ReflectionsState;
}

/** Add answers to a snapshot's list without passing `limit`, and say
 * how many did not fit. The caller records that number: a full store
 * drops nothing quietly. */
export function appendWithinLimit(
  target: RawReflectionRow[],
  rows: RawReflectionRow[],
  limit: number,
): number {
  const room = Math.max(0, limit - target.length);
  for (const row of rows.slice(0, room)) target.push(row);
  return Math.max(0, rows.length - room);
}

/** The few facts about a snapshot that other jobs ask for, kept beside
 * it under their own small key so nobody parses megabytes to read a
 * date. `droppedRows` and `unreadResponses` are how a full store or a
 * very large unit is REPORTED: neither may ever pass silently again. */
export interface ReflectionsMeta {
  builtAt: string;
  rows: number;
  /** Answers read but not stored because the store was full. */
  droppedRows: number;
  /** Responses the platform reported on pages the sweep did not read. */
  unreadResponses: number;
}

export function metaOf(state: ReflectionsState): ReflectionsMeta {
  return {
    builtAt: state.builtAt,
    rows: (state.responses ?? []).length,
    droppedRows: state.droppedRows ?? 0,
    unreadResponses: state.unreadResponses ?? 0,
  };
}
