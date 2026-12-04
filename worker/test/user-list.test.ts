/* Reading the school's whole user list. It once stopped at five pages
 * (500 accounts) with 481 on the platform. */
import { afterEach, describe, expect, it, vi } from "vitest";

import { makeKvMock } from "./helpers/kv-mock";
import { listAllUsers, USER_LIST_PAGES_MAX, USERS_PER_PAGE } from "../src/lib/learnworlds";

function envFor() {
  return {
    RATE_LIMITS: makeKvMock(),
    LEARNWORLDS_CLIENT_ID: "lw-id",
    LEARNWORLDS_CLIENT_SECRET: "lw-secret",
    LEARNWORLDS_SCHOOL_URL: "https://school.test",
  };
}

/* A stand-in platform with `total` accounts. Like the real one, asked
 * for a page past the end it repeats the last page. */
function platformWith(total: number, reportedPages?: number) {
  const pages = Math.max(1, Math.ceil(total / USERS_PER_PAGE));
  const asked: number[] = [];
  const fetchStub = vi.fn(async (input: unknown) => {
    const url = String(input);
    const match = /\/users\?page=(\d+)/.exec(url);
    if (!match) {
      /* token and base-address probes */
      return new Response(JSON.stringify({ tokenData: { access_token: "t", expires_in: 3600 }, data: [] }), { status: 200 });
    }
    const page = Math.min(Number(match[1]), pages);
    asked.push(Number(match[1]));
    const first = (page - 1) * USERS_PER_PAGE;
    const count = Math.min(USERS_PER_PAGE, total - first);
    const data = Array.from({ length: count }, (_, i) => ({
      id: `u${first + i}`,
      email: `learner${first + i}@swift.test`,
      tags: ["Swift Learners"],
    }));
    return new Response(JSON.stringify({ data, meta: { totalPages: reportedPages ?? pages, totalItems: total } }), { status: 200 });
  });
  vi.stubGlobal("fetch", fetchStub);
  return asked;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the school's user list", () => {
  it("reads every account when the school is larger than 500", async () => {
    const asked = platformWith(1234);
    const users = await listAllUsers(envFor() as never);
    expect(users).toHaveLength(1234);
    expect(asked).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(new Set(users.map((u) => u.id)).size).toBe(1234);
  });

  it("keeps each account once when the platform repeats its last page", async () => {
    /* the platform says there are more pages than it really has */
    platformWith(250, 6);
    const users = await listAllUsers(envFor() as never);
    expect(users).toHaveLength(250);
  });

  it("says so loudly if the school ever outgrows the page limit", async () => {
    const spoken = vi.spyOn(console, "error").mockImplementation(() => {});
    platformWith(USER_LIST_PAGES_MAX * USERS_PER_PAGE + 300);
    const users = await listAllUsers(envFor() as never);
    expect(users).toHaveLength(USER_LIST_PAGES_MAX * USERS_PER_PAGE);
    expect(spoken.mock.calls.some((call) => String(call[0]).includes("TRUNCATED"))).toBe(true);
  });

  it("stays quiet for a school that fits", async () => {
    const spoken = vi.spyOn(console, "error").mockImplementation(() => {});
    platformWith(481);
    const users = await listAllUsers(envFor() as never);
    expect(users).toHaveLength(481);
    expect(spoken).not.toHaveBeenCalled();
  });
});
