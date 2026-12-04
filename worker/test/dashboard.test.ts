/* Provider dashboard endpoints: auth, tag scoping, the attention
 * list, CSV export and login redirect. LearnWorlds is mocked; the
 * portal-session auth, hub-score join and rollups run for real. */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { makeKvMock } from "./helpers/kv-mock";
import { COURSE_MAP } from "../src/lib/course-map";

vi.mock("../src/lib/learnworlds", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/lib/learnworlds")>();
  return {
    ...actual,
    listUsersPage: vi.fn(),
    listAllUsers: vi.fn(),
    courseTitleMap: vi.fn().mockResolvedValue(new Map()),
    accurateUserCourses: vi.fn(),
    getUserByEmail: vi.fn(),
    getCourseContents: vi.fn(),
    getAssessmentResponses: vi.fn(),
    addUserToGroup: vi.fn(),
    removeUserFromGroup: vi.fn(),
  };
});

import worker, { app, type Env } from "../src/index";
import { hashLearnerId } from "../src/lib/rate-limit";
import { signPayload } from "../src/lib/sign";
import { parseReflections } from "../src/lib/reflections-store";
import { mintIdentityToken } from "../src/lib/identity";
import { accurateUserCourses, addUserToGroup, getAssessmentResponses, getCourseContents, getUserByEmail, listAllUsers, listUsersPage, removeUserFromGroup } from "../src/lib/learnworlds";

const listUsersMock = vi.mocked(listUsersPage);
const listAllMock = vi.mocked(listAllUsers);
const getUserMock = vi.mocked(getUserByEmail);
const coursesMock = vi.mocked(accurateUserCourses);
const contentsMock = vi.mocked(getCourseContents);
const responsesMock = vi.mocked(getAssessmentResponses);

const SECRET = "lw-secret";
const NOW_SECS = Math.floor(Date.now() / 1000);

function makeEnv(): Env & { RATE_LIMITS: KVNamespace & { store: Map<string, string> } } {
  return {
    RATE_LIMITS: makeKvMock(),
    ANTHROPIC_API_KEY: "sk-ant-test",
    COACH_DISABLED: "false",
    WORKER_VERSION: "test",
    COACH_MODEL: "m",
    MODERATION_MODEL: "m",
    LEARNWORLDS_CLIENT_ID: "lw-id",
    LEARNWORLDS_CLIENT_SECRET: SECRET,
    LEARNWORLDS_SCHOOL_URL: "https://school.test",
  } as Env & { RATE_LIMITS: KVNamespace & { store: Map<string, string> } };
}

async function seedCode(env: Env, code: string, label: string, tag?: string) {
  await env.RATE_LIMITS.put(`portal:code:${code}`, JSON.stringify({ label, tag }));
}

/* Sessions carry their issued-at inside the signature (code.iat.sig)
 * so a captured cookie expires with the session, not the code. */
async function cookieFor(code: string, iat = Math.floor(Date.now() / 1000)): Promise<string> {
  const sig = await signPayload(SECRET, `portal:${code}:${iat}`);
  return `fl_portal=${code}.${iat}.${sig}`;
}

/* Lists are chronological (oldest first) — `latest` is the last entry. */
async function seedScores(env: Env, email: string, scores: Record<string, number[]>) {
  const hash = (await hashLearnerId(email.toLowerCase())).slice(0, 16);
  const value: Record<string, Array<{ s: number; at: number }>> = {};
  for (const [tool, list] of Object.entries(scores)) {
    value[tool] = list.map((s, i) => ({
      s,
      at: NOW_SECS - (list.length - 1 - i) * 86_400,
    }));
  }
  await env.RATE_LIMITS.put(`hub:scores:${hash}`, JSON.stringify(value));
}

const NOW = Date.now() / 1000;
const USERS = [
  {
    id: "u1",
    email: "amy@swift.test",
    first_name: "Amy",
    last_name: "Ash",
    tags: ["Swift Learners"],
    created: NOW - 60 * 86_400,
    last_login: NOW - 2 * 86_400,
  },
  /* Ben has never logged in — the risk engine tiers him "high". */
  { id: "u2", email: "ben@swift.test", username: "ben.b", tags: ["Swift Learners"] },
  {
    id: "u3",
    email: "cal@other.test",
    tags: ["Other College"],
    created: NOW - 60 * 86_400,
    last_login: NOW - 2 * 86_400,
  },
  { id: "u4", email: "staff@fledglings.co", is_admin: true, tags: [] },
];

const AMY_COURSES = [
  { title: "Budgeting That Actually Works", progressRate: 100, completed: true },
  { title: "Cybersecurity Fundamentals", progressRate: 40, completed: false },
  { title: "Financial Literacy", progressRate: null, completed: false }, // container — excluded
];

function get(path: string, cookie?: string) {
  return new Request(`http://coach.test${path}`, {
    headers: cookie ? { Cookie: cookie } : {},
  });
}

beforeEach(() => {
  listUsersMock.mockReset();
  listUsersMock.mockResolvedValue({ users: USERS, totalItems: 4 } as never);
  listAllMock.mockReset();
  listAllMock.mockResolvedValue(USERS as never);
  getUserMock.mockReset();
  coursesMock.mockReset();
  coursesMock.mockImplementation(async (_env, userId) =>
    (userId === "u1" ? AMY_COURSES : []) as never,
  );
});

describe("GET /dashboard", () => {
  it("serves the shell without a session", async () => {
    const res = await app.request(get("/dashboard"), undefined, makeEnv());
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("Provider Dashboard");
    expect(html).toContain("/dashboard/data");
  });
});

describe("GET /dashboard/data", () => {
  it("rejects without a session", async () => {
    const res = await app.request(get("/dashboard/data"), undefined, makeEnv());
    expect(res.status).toBe(401);
  });

  it("scopes learners to the code's tag and joins hub scores", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedScores(env, "amy@swift.test", { cv: [60, 72], interview: [81] });
    const res = await app.request(
      get("/dashboard/data", await cookieFor("swift-code-1")),
      undefined,
      env,
    );
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      scopedTag: string;
      learners: Array<{
        name: string;
        email: string;
        employability: Record<string, { latest: number | null; attempts: number }>;
        learning: { enrolled: number; completed: number; inProgress: number };
        engagement: { tier: string | null; daysSinceLogin: number | null };
      }>;
      attention: Array<{ email: string; issue: string; readiness: number | null }>;
      kpis: { learners: number; avgCv: number | null; modulesCompleted: number };
      analytics: {
        courses: Array<{ title: string; enrolled: number; completed: number; pct: number }>;
        curriculum: Array<{ area: string; pct: number }>;
      };
    };
    expect(data.scopedTag).toBe("Swift Learners");
    /* Out-of-scope learner and staff never appear. */
    const emails = data.learners.map((l) => l.email);
    expect(emails).toEqual(["amy@swift.test", "ben@swift.test"]);
    const amy = data.learners.find((l) => l.email === "amy@swift.test")!;
    expect(amy.name).toBe("Amy Ash");
    expect(amy.employability.cv).toMatchObject({ latest: 72, attempts: 2, history: [60, 72] });
    expect(amy.employability.interview!.latest).toBe(81);
    /* LearnWorlds learning join: 2 real modules (container excluded),
     * 1 completed, 1 in progress; engagement tier from the risk engine. */
    expect(amy.learning).toMatchObject({ enrolled: 2, completed: 1, inProgress: 1 });
    /* Per-module detail, in-progress first, completed last. */
    expect(
      (amy.learning as unknown as { modules: Array<{ t: string; p: number; done: boolean; mins: number }> }).modules,
    ).toEqual([
      { t: "Cybersecurity Fundamentals", p: 40, done: false, mins: 0 },
      { t: "Budgeting That Actually Works", p: 100, done: true, mins: 0 },
    ]);
    expect(amy.engagement.tier).toBe("ok");
    expect(amy.engagement.daysSinceLogin).toBe(2);
    expect(data.kpis.learners).toBe(2);
    expect(data.kpis.avgCv).toBe(72);
    expect(data.kpis.modulesCompleted).toBe(1);
    /* Learning-only funnel (career stages held back until the tools
     * launch): Amy advances every stage, Ben none. */
    const funnel = (data as unknown as { funnel: Array<{ stage: string; n: number }> }).funnel;
    expect(funnel.map((f) => f.n)).toEqual([2, 1, 1, 1]);
    expect(funnel[0]!.stage).toBe("In your scope");
    expect(funnel[3]!.stage).toBe("Completed a module");
    /* Learning rollups for the analytics charts. */
    const budgeting = data.analytics.courses.find((cs) => cs.title === "Budgeting That Actually Works");
    expect(budgeting).toMatchObject({ enrolled: 1, completed: 1, pct: 100 });
    expect(data.analytics.curriculum.length).toBeGreaterThan(0);
    /* Amy is healthy (scores + recent login) — never flagged. Ben has
     * never even logged in: the risk engine leads his issue. */
    expect(data.attention.some((a) => a.email === "amy@swift.test")).toBe(false);
    const ben = data.attention.find((a) => a.email === "ben@swift.test");
    expect(ben).toBeDefined();
    expect(ben!.issue).toBe("Never logged in");
    expect(ben!.readiness).toBeNull();
  });

  it("whole-school code sees every learner but never staff", async () => {
    const env = makeEnv();
    await seedCode(env, "hq-code-0001", "Fledglings HQ");
    const res = await app.request(
      get("/dashboard/data", await cookieFor("hq-code-0001")),
      undefined,
      env,
    );
    const data = (await res.json()) as { scopedTag: null; learners: Array<{ email: string }> };
    expect(data.scopedTag).toBeNull();
    expect(data.learners.map((l) => l.email)).toEqual([
      "amy@swift.test",
      "ben@swift.test",
      "cal@other.test",
    ]);
  });

  it("serves from the rolling roster without a learner-fetch burst", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await env.RATE_LIMITS.put(
      "roster:v1",
      JSON.stringify({
        listSyncedAt: Date.now(),
        entries: [
          {
            user: { id: "u1", email: "amy@swift.test", first_name: "Amy", last_name: "Ash", tags: ["Swift Learners"] },
            courses: AMY_COURSES,
            fetchedAt: Date.now(),
          },
          {
            user: { id: "u3", email: "cal@other.test", tags: ["Other College"] },
            courses: [],
            fetchedAt: Date.now(),
          },
        ],
      }),
    );
    const res = await app.request(
      get("/dashboard/data", await cookieFor("swift-code-1")),
      undefined,
      env,
    );
    const data = (await res.json()) as {
      totalUsers: number;
      learners: Array<{ email: string; learning: { completed: number } }>;
    };
    /* Scoped to the tag, learning data straight from the store, and
     * crucially: the burst-prone live sample path (listUsersPage +
     * per-learner course fetches) never ran. The risk engine's own
     * 6-hour-cached build accounts for any background fetches. */
    expect(data.learners.map((l) => l.email)).toEqual(["amy@swift.test"]);
    expect(data.learners[0]!.learning.completed).toBe(1);
    expect(data.totalUsers).toBe(2);
    expect(listUsersMock).not.toHaveBeenCalled();
  });

  it("caches per scope so a scoped code never sees the school payload", async () => {
    const env = makeEnv();
    await seedCode(env, "hq-code-0001", "Fledglings HQ");
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await app.request(get("/dashboard/data", await cookieFor("hq-code-0001")), undefined, env);
    const res = await app.request(
      get("/dashboard/data", await cookieFor("swift-code-1")),
      undefined,
      env,
    );
    const data = (await res.json()) as { learners: Array<{ email: string }> };
    expect(data.learners.map((l) => l.email)).toEqual([
      "amy@swift.test",
      "ben@swift.test",
    ]);
  });
});

describe("GET /dashboard/export.csv", () => {
  it("exports scoped rows with scores and attempts", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedScores(env, "amy@swift.test", { cv: [72], cover: [100, 100] });
    const res = await app.request(
      get("/dashboard/export.csv", await cookieFor("swift-code-1")),
      undefined,
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    const lines = (await res.text()).split("\r\n");
    /* Learning columns only: no career-tool scores until the tools
     * launch for providers. */
    expect(lines[0]).toBe(
      "Name,Email,Tags,Modules enrolled,Modules completed,Modules in progress,Study time (minutes),Days since login",
    );
    expect(lines).toHaveLength(3); // header + 2 in-scope learners
    expect(lines[1]).toContain('"amy@swift.test"');
    /* Modules enrolled=2, completed=1 straight after the tags column. */
    expect(lines[1]).toMatch(/"Swift Learners",2,1,1,\d+,2$/);
    expect(lines.join("\n")).not.toContain("cal@other.test");
  });

  it("rejects without a session", async () => {
    const res = await app.request(get("/dashboard/export.csv"), undefined, makeEnv());
    expect(res.status).toBe(401);
  });
});

describe("GET /dashboard/modules.csv and cohorts.csv", () => {
  it("modules export lists per-module completion for the scope", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const res = await app.request(
      get("/dashboard/modules.csv", await cookieFor("swift-code-1")),
      undefined,
      env,
    );
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("Module,Curriculum area,Enrolled,Completed,Completion %");
    expect(text).toContain('"Budgeting That Actually Works"');
    expect(text).toMatch(/Budgeting That Actually Works",[^,]*,1,1,100/);
  });

  it("cohorts export rolls up both systems per tag", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedScores(env, "amy@swift.test", { cv: [60, 72], interview: [81] });
    const res = await app.request(
      get("/dashboard/cohorts.csv", await cookieFor("swift-code-1")),
      undefined,
      env,
    );
    expect(res.status).toBe(200);
    const lines = (await res.text()).split("\r\n");
    expect(lines[0]).toContain("Cohort,Learners,Modules enrolled");
    const swift = lines.find((l) => l.includes("Swift Learners"))!;
    /* 2 learners, 2 modules enrolled, 1 completed, 50%, 1 never
     * logged in - learning columns only until the tools launch. */
    expect(swift).toBe('"Swift Learners",2,2,1,50,1');
  });

  it("both reject without a session", async () => {
    expect((await app.request(get("/dashboard/modules.csv"), undefined, makeEnv())).status).toBe(401);
    expect((await app.request(get("/dashboard/cohorts.csv"), undefined, makeEnv())).status).toBe(401);
  });
});

describe("GET /dashboard/reflections.csv", () => {
  /** A completed sweep snapshot, as advanceReflections stores it —
   * totalCourses must match the live COURSE_MAP or the state is
   * treated as stale and rebuilt. */
  const REAL_COURSES = Object.values(COURSE_MAP).filter((v) => v !== null).length;
  async function seedReflections(env: Env) {
    await env.RATE_LIMITS.put(
      "portal:reflect:v4",
      JSON.stringify({
        status: "ready",
        responsesEnabled: true,
        cursor: REAL_COURSES,
        totalCourses: REAL_COURSES,
        coverage: [],
        shifts: [],
        flags: [
          {
            email: "amy@swift.test",
            courseTitle: "Money Confidence",
            unitTitle: "Post Completion Feedback",
            question: "How are you feeling?",
            answer: "not great to be honest",
            submittedAt: 1_753_100_000,
            matched: "crisis-language",
          },
        ],
        responses: [
          {
            email: "amy@swift.test",
            courseTitle: "Money Confidence",
            unitTitle: "Initial Self - Reflection",
            kind: "pre",
            submittedAt: 1_753_000_000,
            question: "How confident are you?",
            answer: "=2+3 not very, money stresses me out",
          },
          {
            email: "cal@other.test",
            courseTitle: "Money Confidence",
            unitTitle: "Initial Self - Reflection",
            kind: "pre",
            submittedAt: 1_753_000_000,
            question: "How confident are you?",
            answer: "Fine thanks",
          },
        ],
        userTags: {
          "amy@swift.test": ["Swift Learners"],
          "cal@other.test": ["Other College"],
        },
        preRespondents: ["amy@swift.test", "cal@other.test"],
        postRespondents: [],
        builtAt: new Date().toISOString(),
      }),
    );
  }

  it("exports only in-scope raw answers, formula-injection hardened", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedReflections(env);
    const res = await app.request(
      get("/dashboard/reflections.csv", await cookieFor("swift-code-1")),
      undefined,
      env,
    );
    expect(res.status).toBe(200);
    const text = await res.text();
    const lines = text.split("\r\n");
    expect(lines[0]).toContain("Question,Answer");
    expect(lines).toHaveLength(2); // header + Amy only
    expect(text).toContain("amy@swift.test");
    expect(text).not.toContain("cal@other.test");
    /* The =2+3 answer must arrive neutralised, never as a live formula. */
    expect(text).toContain(`"'=2+3 not very, money stresses me out"`);
  });

  it("rejects without a session", async () => {
    const res = await app.request(get("/dashboard/reflections.csv"), undefined, makeEnv());
    expect(res.status).toBe(401);
  });

  it("keeps serving the last complete snapshot during a rebuild", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedReflections(env); // complete snapshot in the main key
    /* A rebuild in progress sits in the side key — readers must never
     * see this half-filled state while a complete snapshot exists. */
    await env.RATE_LIMITS.put(
      "portal:reflect:v4:building",
      JSON.stringify({
        status: "building",
        responsesEnabled: true,
        cursor: 3,
        totalCourses: 33,
        coverage: [],
        shifts: [],
        flags: [],
        responses: [],
        userTags: {},
        preRespondents: [],
        postRespondents: [],
        builtAt: new Date().toISOString(),
      }),
    );
    const res = await app.request(
      get("/dashboard/reflections.csv", await cookieFor("swift-code-1")),
      undefined,
      env,
    );
    const lines = (await res.text()).split("\r\n");
    expect(lines).toHaveLength(2); // header + Amy from the COMPLETE snapshot
  });

  it("wellbeing flags carry a key and acknowledge persistently", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedReflections(env);
    const cookie = await cookieFor("swift-code-1");
    const before = (await (
      await app.request(get("/portal/reflections", cookie), undefined, env)
    ).json()) as { flags: Array<{ key: string; acked: boolean }> };
    expect(before.flags).toHaveLength(1);
    expect(before.flags[0]!.acked).toBe(false);
    const key = before.flags[0]!.key;
    expect(key).toContain("amy@swift.test");

    const ack = await app.request(
      new Request("http://coach.test/portal/reflections/ack", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ key }),
      }),
      undefined,
      env,
    );
    expect(((await ack.json()) as { ok: boolean }).ok).toBe(true);

    const after = (await (
      await app.request(get("/portal/reflections", cookie), undefined, env)
    ).json()) as { flags: Array<{ acked: boolean }> };
    expect(after.flags[0]!.acked).toBe(true);
  });

  it("ack refuses unauthenticated and malformed requests", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const noAuth = await app.request(
      new Request("http://coach.test/portal/reflections/ack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "a|b|1" }),
      }),
      undefined,
      env,
    );
    expect(noAuth.status).toBe(401);
    const bad = await app.request(
      new Request("http://coach.test/portal/reflections/ack", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: await cookieFor("swift-code-1") },
        body: JSON.stringify({ key: "no-pipes-here" }),
      }),
      undefined,
      env,
    );
    expect(bad.status).toBe(400);
  });
});

describe("POST /api/hub greeting", () => {
  const DEVICE = "d".repeat(32);

  /* Identity is a signed token now: the test mints one the way
   * /api/identity does, for this device. */
  async function tokenFor(email: string, device = DEVICE) {
    const deviceHash16 = (await hashLearnerId(device)).slice(0, 16);
    return mintIdentityToken(SECRET, email, deviceHash16, Math.floor(Date.now() / 1000));
  }

  /* The device must also be on the email's binding list — that is what
   * makes clearing a binding a real revocation. */
  async function bind(env: Env, email: string, device = DEVICE) {
    const deviceHash16 = (await hashLearnerId(device)).slice(0, 16);
    const emailHash16 = (await hashLearnerId(email)).slice(0, 16);
    await env.RATE_LIMITS.put(`id:bind:${emailHash16}`, JSON.stringify([deviceHash16]));
  }

  async function hubReq(email?: string, env?: Env) {
    const body: Record<string, unknown> = { learner_id: DEVICE };
    if (email) {
      body.token = await tokenFor(email);
      if (env) await bind(env, email);
    }
    return new Request("http://coach.test/api/hub", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://www.fledglings.co" },
      body: JSON.stringify(body),
    });
  }

  it("a token whose binding was cleared is DEAD — revocation is real", async () => {
    const env = makeEnv();
    getUserMock.mockResolvedValue({ id: "u1", email: "amy@swift.test", username: "AmyAsh" } as never);
    /* Valid signature, valid device, but no binding on record. */
    const token = await tokenFor("amy@swift.test");
    const res = await app.request(
      new Request("http://coach.test/api/hub", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://www.fledglings.co" },
        body: JSON.stringify({ learner_id: DEVICE, token }),
      }),
      undefined,
      env,
    );
    const data = (await res.json()) as { ok: boolean; name?: string };
    expect(data.ok).toBe(true);
    expect(data.name).toBeUndefined();
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it("IGNORES a raw email in the body — only a signed token counts", async () => {
    const env = makeEnv();
    getUserMock.mockResolvedValue({ id: "u1", email: "amy@swift.test", username: "AmyAsh" } as never);
    const res = await app.request(
      new Request("http://coach.test/api/hub", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://www.fledglings.co" },
        body: JSON.stringify({ learner_id: DEVICE, email: "amy@swift.test" }),
      }),
      undefined,
      env,
    );
    const data = (await res.json()) as { ok: boolean; name?: string };
    expect(data.ok).toBe(true);
    /* No identity was established, so no lookup and no greeting. */
    expect(data.name).toBeUndefined();
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it("rejects a token minted for a different device (stolen link)", async () => {
    const env = makeEnv();
    getUserMock.mockResolvedValue({ id: "u1", email: "amy@swift.test", username: "AmyAsh" } as never);
    const stolen = await tokenFor("amy@swift.test", "other-device-entirely-1234567890ab");
    const res = await app.request(
      new Request("http://coach.test/api/hub", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://www.fledglings.co" },
        body: JSON.stringify({ learner_id: DEVICE, token: stolen }),
      }),
      undefined,
      env,
    );
    const data = (await res.json()) as { ok: boolean; name?: string };
    expect(data.ok).toBe(true);
    expect(data.name).toBeUndefined();
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it("returns the learner's first name and caches it", async () => {
    const env = makeEnv();
    getUserMock.mockResolvedValue({
      id: "u1",
      email: "amy@swift.test",
      username: "AmyAsh",
    } as never);
    const res = await app.request(await hubReq("amy@swift.test", env), undefined, env);
    const data = (await res.json()) as { ok: boolean; name?: string };
    expect(data.ok).toBe(true);
    expect(data.name).toBe("Amy");
    /* Second call hits the cache — LearnWorlds asked exactly once. */
    await app.request(await hubReq("amy@swift.test", env), undefined, env);
    expect(getUserMock).toHaveBeenCalledTimes(1);
  });

  it("omits the name for unknown emails and survives LW failures", async () => {
    const env = makeEnv();
    getUserMock.mockResolvedValue(null as never);
    const res = await app.request(await hubReq("nobody@x.test"), undefined, env);
    const data = (await res.json()) as { ok: boolean; name?: string };
    expect(data.ok).toBe(true);
    expect(data.name).toBeUndefined();

    getUserMock.mockRejectedValue(new Error("lw down"));
    const res2 = await app.request(await hubReq("other@x.test"), undefined, env);
    const data2 = (await res2.json()) as { ok: boolean; name?: string };
    expect(data2.ok).toBe(true);
    expect(data2.name).toBeUndefined();
  });

  it("skips the lookup entirely without an email", async () => {
    const res = await app.request(await hubReq(), undefined, makeEnv());
    const data = (await res.json()) as { ok: boolean; name?: string };
    expect(data.ok).toBe(true);
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it("returns the learner's own module progress, cached", async () => {
    const env = makeEnv();
    getUserMock.mockResolvedValue({ id: "u1", email: "amy@swift.test" } as never);
    const res = await app.request(await hubReq("amy@swift.test", env), undefined, env);
    const data = (await res.json()) as {
      ok: boolean;
      learning?: { enrolled: number; completed: number; inProgress: number };
    };
    expect(data.ok).toBe(true);
    expect(data.learning).toEqual({ enrolled: 2, completed: 1, inProgress: 1 });
    /* Second call rides the 10-minute cache — no second progress fetch. */
    await app.request(await hubReq("amy@swift.test", env), undefined, env);
    expect(coursesMock).toHaveBeenCalledTimes(1);
  });
});

describe("POST /portal/login next handling", () => {
  function login(body: Record<string, string>) {
    return new Request("http://coach.test/portal/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(body).toString(),
    });
  }

  it("redirects to /dashboard after a dashboard login", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const res = await app.request(
      login({ code: "swift-code-1", next: "/dashboard" }),
      undefined,
      env,
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/dashboard");
    expect(res.headers.get("Set-Cookie")).toContain("fl_portal=swift-code-1.");
  });

  it("never follows an arbitrary next target", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const res = await app.request(
      login({ code: "swift-code-1", next: "https://evil.test/phish" }),
      undefined,
      env,
    );
    expect(res.headers.get("Location")).toBe("/dashboard");
  });

  it("sends the old /portal address to the dashboard", async () => {
    const res = await app.request(
      new Request("http://coach.test/portal"),
      undefined,
      makeEnv(),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/dashboard");
  });

  it("bounces a bad code back to the dashboard login with the error flag", async () => {
    const res = await app.request(
      login({ code: "wrong-code-999", next: "/dashboard" }),
      undefined,
      makeEnv(),
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe("/dashboard?login=failed");
  });

  it("keeps the course-catalogue probe founder-only", async () => {
    const res = await app.request(
      new Request("http://coach.test/ops/course-check"),
      undefined,
      makeEnv(),
    );
    expect(res.status).toBe(401);
  });

  it("no longer serves the vendor-named check route", async () => {
    const res = await app.request(
      new Request("http://coach.test/lw-check"),
      undefined,
      makeEnv(),
    );
    expect(res.status).toBe(404);
  });
});

describe("GET /dashboard/learner-reflections", () => {
  const REAL_COURSES2 = Object.values(COURSE_MAP).filter((v) => v !== null).length;
  async function seedState(env: Env) {
    await env.RATE_LIMITS.put(
      "portal:reflect:v4",
      JSON.stringify({
        status: "ready", responsesEnabled: true, cursor: REAL_COURSES2, totalCourses: REAL_COURSES2,
        coverage: [], shifts: [],
        flags: [{ email: "amy@swift.test", courseTitle: "Confidence", unitTitle: "Post", question: "How are you?", answer: "some days I do not want to be here", submittedAt: 1, matched: "crisis-language" }],
        responses: [
          { email: "amy@swift.test", courseTitle: "Budgeting", unitTitle: "Pre", kind: "pre", submittedAt: 2, question: "Q1", answer: "A1" },
          { email: "cal@other.test", courseTitle: "Budgeting", unitTitle: "Pre", kind: "pre", submittedAt: 2, question: "Qx", answer: "Ax" },
        ],
        userTags: { "amy@swift.test": ["Swift Learners"], "cal@other.test": ["Other College"] },
        preRespondents: [], postRespondents: [], builtAt: new Date().toISOString(),
      }),
    );
  }

  it("returns the learner's own rows and flags, in scope", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedState(env);
    const res = await app.request(
      get("/dashboard/learner-reflections?email=amy@swift.test", await cookieFor("swift-code-1")),
      undefined, env,
    );
    expect(res.status).toBe(200);
    const d = (await res.json()) as { ok: boolean; count: number; rows: Array<{ answer: string }>; flags: unknown[] };
    expect(d.count).toBe(1);
    expect(d.rows[0]!.answer).toBe("A1");
    expect(d.flags).toHaveLength(1);
  });

  it("refuses learners outside the code's scope", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedState(env);
    const res = await app.request(
      get("/dashboard/learner-reflections?email=cal@other.test", await cookieFor("swift-code-1")),
      undefined, env,
    );
    expect(res.status).toBe(403);
  });

  it("refuses the full record too when the learner is outside the scope", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedState(env);
    const res = await app.request(
      get("/dashboard/learner-reflections?all=1&email=cal@other.test", await cookieFor("swift-code-1")),
      undefined, env,
    );
    expect(res.status).toBe(403);
  });

  it("gives the By-learner reader a learner's whole record, the profile a taste", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const answers = Array.from({ length: 75 }, (_, i) => ({
      email: "amy@swift.test", courseTitle: "Budgeting", unitTitle: "Pre", kind: "pre",
      submittedAt: i + 1, question: `Q${i}`, answer: `A${i}`,
    }));
    await env.RATE_LIMITS.put(
      "portal:reflect:v4",
      JSON.stringify({
        status: "ready", responsesEnabled: true, cursor: REAL_COURSES2, totalCourses: REAL_COURSES2,
        coverage: [], shifts: [], flags: [], responses: answers,
        userTags: { "amy@swift.test": ["Swift Learners"] },
        preRespondents: [], postRespondents: [], builtAt: new Date().toISOString(),
      }),
    );
    const cookie = await cookieFor("swift-code-1");
    const taste = (await (
      await app.request(get("/dashboard/learner-reflections?email=amy@swift.test", cookie), undefined, env)
    ).json()) as { count: number; rows: unknown[] };
    expect(taste.count).toBe(75);
    expect(taste.rows).toHaveLength(60);
    const whole = (await (
      await app.request(get("/dashboard/learner-reflections?all=1&email=amy@swift.test", cookie), undefined, env)
    ).json()) as { count: number; rows: Array<{ answer: string }> };
    expect(whole.rows).toHaveLength(75);
    /* Newest first. */
    expect(whole.rows[0]!.answer).toBe("A74");
  });

  it("lists who has written answers, for the provider's own learners only", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedState(env);
    const res = await app.request(get("/portal/reflections", await cookieFor("swift-code-1")), undefined, env);
    const d = (await res.json()) as { byLearner: Array<[string, number, number | null]> };
    /* Cal belongs to another provider: not a name, not a count. */
    expect(d.byLearner).toEqual([["amy@swift.test", 1, 2]]);
  });

  it("rejects without a session", async () => {
    const res = await app.request(get("/dashboard/learner-reflections?email=a@b.co"), undefined, makeEnv());
    expect(res.status).toBe(401);
  });
});

describe("role-based learner filter", () => {
  it("a seat_manager role never appears as a learner even with learner tags", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const withSeatManager = USERS.concat([{
      id: "u9", email: "manager@swift.test", first_name: "Seat", last_name: "Manager",
      tags: ["Swift Learners"], role: { level: "seat_manager", name: "Seat manager" },
      created: NOW - 60 * 86_400, last_login: NOW - 86_400,
    } as never]);
    listUsersMock.mockResolvedValue({ users: withSeatManager, totalItems: 5 } as never);
    listAllMock.mockResolvedValue(withSeatManager as never);
    const res = await app.request(
      get("/dashboard/data", await cookieFor("swift-code-1")),
      undefined, env,
    );
    const d = (await res.json()) as { learners: Array<{ email: string }> };
    expect(d.learners.some((l) => l.email === "manager@swift.test")).toBe(false);
    /* ordinary role:"user" accounts still count */
    expect(d.learners.some((l) => l.email === "amy@swift.test")).toBe(true);
  });
});

describe("reflection scoping follows the platform when a learner leaves a group", () => {
  it("rebuilds the scoping record from the roster, dropping anyone and any group no longer current", async () => {
    const env = makeEnv();
    /* The record as an earlier refresh left it: Amy was in the Swift
     * intake group, and Gone was still a learner. */
    await env.RATE_LIMITS.put(
      "portal:reflect:tags-patch",
      JSON.stringify({
        "amy@swift.test": ["Swift Learners", "Swift Intake (09/26)"],
        "gone@swift.test": ["Swift Learners", "Swift Intake (09/26)"],
      }),
    );
    /* Today: Amy has left the group, Ben has joined it, Gone has left
     * the platform. */
    await env.RATE_LIMITS.put(
      "groups:v1",
      JSON.stringify([{ id: "g1", title: "Swift Intake (09/26)", members: ["ben@swift.test"] }]),
    );
    const learner = (id: string, email: string, tags: string[]) => ({
      id, email, tags, role: { level: "user", name: "User" }, created: NOW - 60 * 86_400,
    });
    listAllMock.mockResolvedValue([
      learner("u1", "Amy@Swift.test", ["Other Tag"]),
      learner("u2", "ben@swift.test", ["Swift Learners"]),
    ] as never);
    coursesMock.mockResolvedValue([] as never);

    /* a later slice of a roster cycle: it reuses the stored groups */
    const res = await app.request(
      new Request("http://coach.test/internal/job", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Job-Sig": await signPayload(SECRET, "internal-job:v1") },
        body: JSON.stringify({ job: "roster", depth: 1 }),
      }),
      undefined, env,
    );
    expect(res.status).toBe(200);
    const patch = JSON.parse(env.RATE_LIMITS.store.get("portal:reflect:tags-patch")!) as Record<string, string[]>;
    /* Amy keeps only what the platform says today: no stale group, so
     * the provider she left can no longer read her reflections. */
    expect(patch["amy@swift.test"]).toEqual(["Other Tag"]);
    expect(patch["ben@swift.test"]).toEqual(["Swift Learners", "Swift Intake (09/26)"]);
    expect(patch["gone@swift.test"]).toBeUndefined();
    /* and the roster remembers when each account was created, which
     * the first-week grace on the dashboard depends on */
    const roster = JSON.parse(env.RATE_LIMITS.store.get("roster:v1")!) as { entries: Array<{ user: { created?: number } }> };
    expect(roster.entries.every((e) => typeof e.user.created === "number")).toBe(true);
  });
});

describe("reflections sweep learner filter", () => {
  it("keeps staff and platform test-account answers out of the built snapshot", async () => {
    const env = makeEnv();
    const learner = {
      id: "u1", email: "amy@swift.test", first_name: "Amy",
      tags: ["Swift Learners"], role: { level: "user", name: "User" },
      created: NOW - 60 * 86_400, last_login: NOW - 2 * 86_400,
    };
    const vendorAdmin = {
      id: "u9", email: "support@vendor.test", first_name: "Tech",
      is_admin: true, tags: [], role: { level: false, name: "Admin" },
      created: NOW - 900 * 86_400, last_login: NOW - 86_400,
    };
    listAllMock.mockResolvedValue([learner, vendorAdmin] as never);
    listUsersMock.mockResolvedValue({ users: [learner, vendorAdmin], totalItems: 2 } as never);
    coursesMock.mockResolvedValue([] as never);
    contentsMock.mockResolvedValue([
      { id: "unit-1", title: "Initial Self - Reflection", type: "assessmentV2" },
    ] as never);
    responsesMock.mockResolvedValue({
      rows: [
        {
          user_id: "u1", email: "amy@swift.test", submittedTimestamp: 1_753_000_000,
          answers: [{ description: "How confident are you?", answer: "7 / 10" }],
        },
        {
          user_id: "u9", email: "support@vendor.test", submittedTimestamp: 1_753_000_000,
          answers: [{ description: "How confident are you?", answer: "0 / 10" }],
        },
      ],
      totalPages: 1,
    } as never);

    /* Drive the sweep through the internal job route — the exact path
     * the cron dispatches to in production — until it finishes. The
     * signed header also proves the route's gate. */
    const jobSig = await signPayload(SECRET, "internal-job:v1");
    const runStep = () =>
      app.request(
        new Request("http://coach.test/internal/job", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Job-Sig": jobSig },
          body: JSON.stringify({ job: "reflect" }),
        }),
        undefined,
        env,
      );
    const unsigned = await app.request(
      new Request("http://coach.test/internal/job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job: "reflect" }),
      }),
      undefined,
      env,
    );
    expect(unsigned.status).toBe(401);
    for (let i = 0; i < 10; i++) {
      await runStep();
      const built = env.RATE_LIMITS.store.get("portal:reflect:v4");
      if (built && (JSON.parse(built) as { status: string }).status === "ready") break;
    }

    const raw = env.RATE_LIMITS.store.get("portal:reflect:v4");
    expect(raw).toBeTruthy();
    /* read as every real reader does: the stored form is compact */
    const state = parseReflections(raw!)!;
    expect(state.status).toBe("ready");
    /* a build records which store wrote it and any shortfall, and
     * leaves the small "when was it built" record beside it */
    expect(state.storeVersion).toBe(2);
    expect(state.droppedRows).toBe(0);
    expect(state.unreadResponses).toBe(0);
    const meta = JSON.parse(env.RATE_LIMITS.store.get("portal:reflect:v4:meta")!) as { rows: number; droppedRows: number };
    expect(meta).toMatchObject({ rows: state.responses.length, droppedRows: 0 });
    expect(state.learnerEmails).toContain("amy@swift.test");
    expect(state.learnerEmails).not.toContain("support@vendor.test");
    const emails = state.responses.map((r) => r.email);
    expect(emails).toContain("amy@swift.test");
    expect(emails).not.toContain("support@vendor.test");
    expect(state.preRespondents).not.toContain("support@vendor.test");
    /* Walks a whole sweep build, step by step. Warm it takes under
     * 100ms; on a cold first run it has crossed the default 5s limit
     * and failed the suite for no real reason (seen 24 Nov and 4 Dec
     * 2026), so it gets room to breathe. */
  }, 20_000);
});

/* The device link code — how a second device joins now that the
 * "came from a school page" branch is gone. */
describe("device link codes", () => {
  const DEVICE_A = "a".repeat(32);
  const DEVICE_B = "b".repeat(32);
  const EMAIL = "amy@swift.test";
  const ORIGIN = "https://www.fledglings.co";

  function post(path: string, body: Record<string, unknown>) {
    return new Request(`http://coach.test${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN },
      body: JSON.stringify(body),
    });
  }

  async function linkFirstDevice(env: Env) {
    getUserMock.mockResolvedValue({ id: "u1", email: EMAIL } as never);
    const res = await app.request(
      post("/api/identity", { learner_id: DEVICE_A, email: EMAIL }),
      undefined,
      env,
    );
    return (await res.json()) as { ok: boolean; token?: string };
  }

  it("hands an identity to a second device, once", async () => {
    const env = makeEnv();
    const first = await linkFirstDevice(env);
    expect(first.ok).toBe(true);

    /* Device B cannot simply claim the address. */
    const refused = await (
      await app.request(
        post("/api/identity", { learner_id: DEVICE_B, email: EMAIL }),
        undefined,
        env,
      )
    ).json() as { ok: boolean; reason?: string };
    expect(refused).toMatchObject({ ok: false, reason: "claimed_elsewhere" });

    /* Device A issues a code; device B redeems it. */
    const issued = (await (
      await app.request(
        post("/api/identity/link-code", { learner_id: DEVICE_A, token: first.token }),
        undefined,
        env,
      )
    ).json()) as { ok: boolean; code?: string; display?: string };
    expect(issued.ok).toBe(true);
    expect(issued.display).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);

    const linked = (await (
      await app.request(
        post("/api/identity", { learner_id: DEVICE_B, code: issued.display }),
        undefined,
        env,
      )
    ).json()) as { ok: boolean; token?: string; email?: string };
    expect(linked.ok).toBe(true);
    expect(linked.email).toBe(EMAIL);

    /* The token really works for device B… */
    const hub = (await (
      await app.request(
        post("/api/hub", { learner_id: DEVICE_B, token: linked.token }),
        undefined,
        env,
      )
    ).json()) as { ok: boolean; name?: string };
    expect(hub.name).toBe("Amy");

    /* …and the code is burnt: a third device cannot reuse it. */
    const reused = (await (
      await app.request(
        post("/api/identity", { learner_id: "c".repeat(32), code: issued.code }),
        undefined,
        env,
      )
    ).json()) as { ok: boolean; reason?: string };
    expect(reused).toMatchObject({ ok: false, reason: "bad_code" });
  });

  it("refuses a code nobody issued, and only a linked device can issue one", async () => {
    const env = makeEnv();
    const guessed = (await (
      await app.request(
        post("/api/identity", { learner_id: DEVICE_B, code: "ZZZ-999" }),
        undefined,
        env,
      )
    ).json()) as { ok: boolean; reason?: string };
    expect(guessed).toMatchObject({ ok: false, reason: "bad_code" });

    const noIdentity = (await (
      await app.request(
        post("/api/identity/link-code", { learner_id: DEVICE_B }),
        undefined,
        env,
      )
    ).json()) as { ok: boolean; reason?: string };
    expect(noIdentity).toMatchObject({ ok: false, reason: "no_identity" });
  });

  it("caps redemption attempts so a code cannot be guessed", async () => {
    const env = makeEnv();
    /* Every attempt must be a well-formed code, or it is rejected on
     * shape before it ever reaches the counter. */
    const guesses = ["ZZZ234", "ZZZ235", "ZZZ236", "ZZZ237", "ZZZ238"];
    let last: { ok: boolean; reason?: string } = { ok: false };
    for (let i = 0; i < 12; i++) {
      last = (await (
        await app.request(
          post("/api/identity", { learner_id: DEVICE_B, code: guesses[i % guesses.length] }),
          undefined,
          env,
        )
      ).json()) as { ok: boolean; reason?: string };
      if (i < 9) expect(last.reason).toBe("bad_code");
    }
    expect(last.reason).toBe("rate_limited");
  });

  it("tells a learner their code is malformed, not their email", async () => {
    const env = makeEnv();
    const out = (await (
      await app.request(
        post("/api/identity", { learner_id: DEVICE_B, code: "nope" }),
        undefined,
        env,
      )
    ).json()) as { ok: boolean; reason?: string };
    expect(out).toMatchObject({ ok: false, reason: "bad_code" });
  });
});

describe("GET /dashboard/learner-insight", () => {
  const N_COURSES = Object.values(COURSE_MAP).filter((v) => v !== null).length;
  async function seedInsightReflections(env: Env) {
    const row = (email: string, answer: string) => ({
      email, courseTitle: "Money Confidence", unitTitle: "Initial Self - Reflection",
      kind: "pre", submittedAt: 1_753_000_000, question: "How confident are you?", answer,
    });
    await env.RATE_LIMITS.put(
      "portal:reflect:v4",
      JSON.stringify({
        status: "ready", responsesEnabled: true, cursor: N_COURSES, totalCourses: N_COURSES,
        coverage: [], shifts: [], flags: [],
        responses: [row("amy@swift.test", "4 / 10"), row("amy@swift.test", "quite nervous about money")],
        userTags: { "amy@swift.test": ["Swift Learners"], "cal@other.test": ["Other College"] },
        learnerEmails: ["amy@swift.test", "cal@other.test"],
        preRespondents: ["amy@swift.test"], postRespondents: [],
        builtAt: new Date().toISOString(),
      }),
    );
  }

  it("rejects without a session", async () => {
    const res = await app.request(
      get("/dashboard/learner-insight?email=amy@swift.test"), undefined, makeEnv(),
    );
    expect(res.status).toBe(401);
  });

  it("refuses learners outside the code's scope", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedInsightReflections(env);
    const res = await app.request(
      get("/dashboard/learner-insight?email=cal@other.test", await cookieFor("swift-code-1")),
      undefined, env,
    );
    expect(res.status).toBe(403);
  });

  it("answers honestly when there is too little to analyse — no model call", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedInsightReflections(env);
    const res = await app.request(
      get("/dashboard/learner-insight?email=amy@swift.test", await cookieFor("swift-code-1")),
      undefined, env,
    );
    expect(res.status).toBe(200);
    const d = (await res.json()) as { ok: boolean; status: string; count: number };
    expect(d).toMatchObject({ ok: true, status: "too_few", count: 2 });
  });
});

describe("GET /ops/verify.json — the founder's verification console", () => {
  it("refuses a provider code without ops rights", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const res = await app.request(
      get("/ops/verify.json", await cookieFor("swift-code-1")),
      undefined, env,
    );
    expect(res.status).toBe(401);
  });

  it("reconciles the role census against the served dashboard", async () => {
    const env = makeEnv();
    await env.RATE_LIMITS.put(
      "portal:code:hq-ops-1",
      JSON.stringify({ label: "Fledglings HQ", ops: true }),
    );
    const res = await app.request(
      get("/ops/verify.json", await cookieFor("hq-ops-1")),
      undefined, env,
    );
    expect(res.status).toBe(200);
    const d = (await res.json()) as {
      roles: { totalAccounts: number; learnersAfterRoleFilter: number };
      reconciliation: { census: number; dashboard: number };
      security: { staffInRoster: number; staffAnswerAccounts: string[] };
      structure: { combinations: Array<{ tags: string; learners: number }> };
    };
    /* The USERS fixture holds 4 accounts, one an admin. */
    expect(d.roles.totalAccounts).toBe(4);
    expect(d.roles.learnersAfterRoleFilter).toBe(3);
    expect(d.reconciliation.census).toBe(3);
    expect(d.reconciliation.dashboard).toBe(3);
    expect(d.security.staffInRoster).toBe(0);
    expect(d.structure.combinations.length).toBeGreaterThan(0);
  });

  it("serves the console page only with ops rights", async () => {
    const env = makeEnv();
    await env.RATE_LIMITS.put(
      "portal:code:hq-ops-1",
      JSON.stringify({ label: "Fledglings HQ", ops: true }),
    );
    const page = await app.request(
      get("/ops/verify", await cookieFor("hq-ops-1")),
      undefined, env,
    );
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("Verification console");
    const anon = await app.request(get("/ops/verify"), undefined, makeEnv());
    expect(await anon.text()).not.toContain("Verification console");
  });
});

describe("GET /portal/reflections — scoped confidence shifts", () => {
  const COURSES_N = 41; /* sweepCourseEntries length — pinned below */
  async function seedNumericReflections(env: Env) {
    const row = (email: string, kind: string, answer: string) => ({
      email, courseTitle: "Money Confidence", unitTitle: kind === "pre" ? "Initial Self - Reflection" : "Post Completion Feedback",
      kind, submittedAt: 1_753_000_000, question: "How confident are you?", answer,
    });
    await env.RATE_LIMITS.put(
      "portal:reflect:v4",
      JSON.stringify({
        status: "ready", responsesEnabled: true, cursor: COURSES_N, totalCourses: COURSES_N,
        coverage: [], shifts: [{ courseId: "whole-school-artefact", courseTitle: "Whole School Artefact", preCount: 99, postCount: 99, preAvgPct: 1, postAvgPct: 2, shift: 1 }],
        flags: [],
        responses: [
          row("amy@swift.test", "pre", "6 / 10"),
          row("amy@swift.test", "post", "9 / 10"),
          row("cal@other.test", "pre", "2 / 10"),
        ],
        userTags: { "amy@swift.test": ["Swift Learners"], "cal@other.test": ["Other College"] },
        learnerEmails: ["amy@swift.test", "cal@other.test"],
        preRespondents: ["amy@swift.test", "cal@other.test"], postRespondents: ["amy@swift.test"],
        builtAt: new Date().toISOString(),
      }),
    );
  }

  it("a scoped code sees shifts from its own learners' modules only", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedNumericReflections(env);
    const res = await app.request(
      get("/portal/reflections", await cookieFor("swift-code-1")),
      undefined, env,
    );
    expect(res.status).toBe(200);
    const d = (await res.json()) as {
      shifts: Array<{ courseTitle: string; preCount: number; postCount: number; preAvgPct: number | null; postAvgPct: number | null; shift: number | null }>;
      totalCoursesCheck?: number;
    };
    /* The sweep-time whole-school artefact must never be served. */
    expect(d.shifts.some((s) => s.courseTitle === "Whole School Artefact")).toBe(false);
    expect(d.shifts).toHaveLength(1);
    const s = d.shifts[0]!;
    expect(s.courseTitle).toBe("Money Confidence");
    /* Amy only: 60% before, 90% after, +30 — Cal's 2/10 never bleeds in. */
    expect(s).toMatchObject({ preCount: 1, postCount: 1, preAvgPct: 60, postAvgPct: 90, shift: 30 });
  });

  it("pins the seeded course count to the live sweep list", async () => {
    const { sweepCourseEntries } = await import("../src/lib/course-map");
    expect(sweepCourseEntries().length).toBe(COURSES_N);
  });
});

describe("module insights — who has finished what, per provider", () => {
  type TestEnv = ReturnType<typeof makeEnv>;

  async function seedModuleRoster(env: TestEnv) {
    const now = Date.now();
    const entry = (
      id: string,
      email: string,
      first: string,
      last: string,
      tags: string[],
      courses: Array<{ title: string; progressRate: number; completed: boolean }>,
    ) => ({
      user: { id, email, first_name: first, last_name: last, tags },
      courses,
      fetchedAt: now,
    });
    await env.RATE_LIMITS.put(
      "roster:v1",
      JSON.stringify({
        listSyncedAt: now,
        entries: [
          entry("m1", "amy@swift.test", "Amy", "Ash", ["Swift Learners"], [
            { title: "Budgeting", progressRate: 100, completed: true },
            { title: "Payslips", progressRate: 35, completed: false },
          ]),
          entry("m2", "eve@swift.test", "=Eve", "Formula", ["Swift Learners"], [
            { title: "Budgeting", progressRate: 0, completed: false },
          ]),
          entry("m3", "zed@other.test", "Zed", "Zane", ["Other Provider"], [
            { title: "Interviews", progressRate: 10, completed: false },
          ]),
        ],
      }),
    );
  }

  it("rejects both routes without a session", async () => {
    for (const path of ["/dashboard/module-insights", "/dashboard/outstanding.csv"]) {
      const res = await app.request(get(path), undefined, makeEnv());
      expect(res.status).toBe(401);
    }
  });

  it("shows a provider only their own learners and their modules", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedModuleRoster(env);
    const res = await app.request(
      get("/dashboard/module-insights", await cookieFor("swift-code-1")),
      undefined, env,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      modules: string[];
      learners: Array<{ email: string; m: number[][] }>;
    };
    expect(body.learners.map((l) => l.email).sort()).toEqual(["amy@swift.test", "eve@swift.test"]);
    /* The other provider's module never appears, even as a title. */
    expect(body.modules).toEqual(["Budgeting", "Payslips"]);
    const amy = body.learners.find((l) => l.email === "amy@swift.test")!;
    expect(amy.m).toEqual([
      [0, 100, 0],
      [1, 35, 0],
    ]);
  });

  it("gives the whole-school code every learner", async () => {
    const env = makeEnv();
    await seedCode(env, "hq-code-1", "Fledglings HQ");
    await seedModuleRoster(env);
    const res = await app.request(
      get("/dashboard/module-insights", await cookieFor("hq-code-1")),
      undefined, env,
    );
    const body = (await res.json()) as { learners: unknown[]; modules: string[] };
    expect(body.learners).toHaveLength(3);
    expect(body.modules).toEqual(["Budgeting", "Interviews", "Payslips"]);
  });

  it("exports only unfinished modules, scoped, with spreadsheet formulas defused", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await seedModuleRoster(env);
    const res = await app.request(
      get("/dashboard/outstanding.csv", await cookieFor("swift-code-1")),
      undefined, env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("text/csv");
    const lines = (await res.text()).split("\r\n");
    expect(lines[0]).toBe("Name,Email,Cohort,Module,Status,Progress %,Minutes on module");
    /* Amy's finished Budgeting is not a chase item; her Payslips is. */
    expect(lines.filter((l) => l.includes("amy@swift.test"))).toEqual([
      '"Amy Ash","amy@swift.test","Swift Learners","Payslips",In progress,35,0',
    ]);
    /* A name starting with "=" must never execute in a spreadsheet. */
    const eve = lines.find((l) => l.includes("eve@swift.test"))!;
    expect(eve.startsWith("\"'=")).toBe(true);
    expect(eve).toContain("Not started");
    expect(lines.join("\n")).not.toContain("zed@other.test");
  });
});

describe("tracker export and cohort group moves", () => {
  type TestEnv = ReturnType<typeof makeEnv>;
  const addMock = vi.mocked(addUserToGroup);
  const removeMock = vi.mocked(removeUserFromGroup);

  async function seed(env: TestEnv) {
    const now = Date.now();
    const e = (id: string, email: string, first: string, tags: string[], courses: Array<{ title: string; progressRate: number; completed: boolean }>) =>
      ({ user: { id, email, first_name: first, last_name: "X", tags }, courses, fetchedAt: now });
    await env.RATE_LIMITS.put("roster:v1", JSON.stringify({ listSyncedAt: now, entries: [
      e("m1", "amy@swift.test", "Amy", ["Swift Learners", "CW7"], [
        { title: "Day 1 Pay", progressRate: 100, completed: true },
        { title: "Day 2 Safeguarding", progressRate: 30, completed: false }]),
      e("m2", "ben@swift.test", "Ben", ["Swift Learners", "CW8"], [
        { title: "Day 1 Pay", progressRate: 100, completed: true }]),
      e("m3", "zed@other.test", "Zed", ["Other Provider"], [
        { title: "Interviews", progressRate: 10, completed: false }]),
    ] }));
    await env.RATE_LIMITS.put("groups:v1", JSON.stringify([
      { id: "g7", title: "CW7", members: ["amy@swift.test"] },
      { id: "g8", title: "CW8", members: ["ben@swift.test"] },
      { id: "gx", title: "Other Intake", members: ["zed@other.test"] },
    ]));
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await env.RATE_LIMITS.put("ops:group-moves-on", "1");
  }
  function post(path: string, body: unknown, cookie: string, origin = "http://coach.test") {
    return new Request(`http://coach.test${path}`, {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify(body),
    });
  }
  beforeEach(() => {
    addMock.mockReset(); addMock.mockResolvedValue({ ok: true });
    removeMock.mockReset(); removeMock.mockResolvedValue({ ok: true });
  });

  it("exports the tracker scoped, in tracker order, filterable by cohort", async () => {
    const env = makeEnv();
    await seed(env);
    const res = await app.request(get("/dashboard/tracker.csv", await cookieFor("swift-code-1")), undefined, env);
    expect(res.status).toBe(200);
    const bytes = new Uint8Array(await res.clone().arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = await res.text();
    const lines = text.replace(/^\uFEFF/, "").split("\r\n");
    expect(lines[0]).toBe('"Name","Email","Cohort","Day 1 Pay","Day 2 Safeguarding"');
    expect(lines.find((l) => l.includes("amy@swift.test"))).toContain('"Completed","Enrolled"');
    expect(lines.find((l) => l.includes("ben@swift.test"))).toContain('"Completed","Not enrolled"');
    expect(text).not.toContain("zed@other.test");
    const one = await app.request(get("/dashboard/tracker.csv?cohort=CW8", await cookieFor("swift-code-1")), undefined, env);
    const oneText = await one.text();
    expect(oneText).toContain("ben@swift.test");
    expect(oneText).not.toContain("amy@swift.test");
  });

  it("downloads the tracker as a real Excel workbook, scoped and filterable", async () => {
    const env = makeEnv();
    await seed(env);
    const res = await app.request(get("/dashboard/tracker.xlsx", await cookieFor("swift-code-1")), undefined, env);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    expect(res.headers.get("Content-Disposition")).toContain(".xlsx");
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 2)]).toEqual([0x50, 0x4b]);
    const text = new TextDecoder().decode(bytes);
    expect(text).toContain(">Notes:<");
    expect(text).toContain(">Live<");
    expect(text).not.toContain("zed@other.test");
    const one = await app.request(get("/dashboard/tracker.xlsx?cohort=CW8", await cookieFor("swift-code-1")), undefined, env);
    const oneText = new TextDecoder().decode(new Uint8Array(await one.arrayBuffer()));
    expect(oneText).toContain(">CW8<");
    expect(oneText).not.toContain(">CW7<");
    expect((await app.request(get("/dashboard/tracker.xlsx"), undefined, env)).status).toBe(401);
  });

  it("shows a learner's cohort code, not the intake group, and still filters by intake", async () => {
    const env = makeEnv();
    const now = Date.now();
    const intake = "Swift Learners (09/26)";
    const learner = (id: string, email: string, first: string, code: string) => ({
      user: { id, email, first_name: first, last_name: "X", tags: ["Swift Learners", code, intake] },
      courses: [{ title: "Day 1 Pay", progressRate: 100, completed: true }],
      fetchedAt: now,
    });
    await env.RATE_LIMITS.put("roster:v1", JSON.stringify({ listSyncedAt: now, entries: [
      learner("c1", "amy@swift.test", "Amy", "CE13"),
      learner("c2", "ben@swift.test", "Ben", "CE14"),
    ] }));
    await env.RATE_LIMITS.put("groups:v1", JSON.stringify([
      { id: "g1", title: intake, members: ["amy@swift.test", "ben@swift.test"] },
    ]));
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const cookie = await cookieFor("swift-code-1");

    const insights = (await (
      await app.request(get("/dashboard/module-insights", cookie), undefined, env)
    ).json()) as { learners: Array<{ email: string; cohort: string[]; tags: string[] }> };
    const amy = insights.learners.find((l) => l.email === "amy@swift.test")!;
    expect(amy.cohort).toEqual(["CE13"]);
    /* the full tags still travel: the cohort filter needs the intake */
    expect(amy.tags).toContain(intake);

    const csv = await (await app.request(get("/dashboard/tracker.csv", cookie), undefined, env)).text();
    expect(csv).toContain('"Amy X","amy@swift.test","CE13"');
    expect(csv).toContain('"Ben X","ben@swift.test","CE14"');
    expect(csv).not.toContain(intake);

    const byIntake = await app.request(
      get("/dashboard/tracker.xlsx?cohort=" + encodeURIComponent(intake), cookie), undefined, env,
    );
    const book = new TextDecoder().decode(new Uint8Array(await byIntake.arrayBuffer()));
    /* filtering by the intake still finds both learners... */
    expect(book).toContain(">CE13<");
    expect(book).toContain(">CE14<");
    /* ...whose Cohort cells show the code alone */
    expect(book).not.toContain(">" + intake + "<");
    /* and the header row carries filter arrows over every row */
    expect(book).toContain('<autoFilter ref="A1:E4"/>');

    /* the main payload, which feeds the Students table, agrees */
    listAllMock.mockResolvedValue([] as never);
    const data = (await (await app.request(get("/dashboard/data", cookie), undefined, env)).json()) as {
      learners: Array<{ email: string; cohort: string[]; tags: string[] }>;
    };
    const ben = data.learners.find((l) => l.email === "ben@swift.test")!;
    expect(ben.cohort).toEqual(["CE14"]);
    expect(ben.tags).toContain(intake);
  });

  it("names the download after the cohort without stray punctuation", async () => {
    const env = makeEnv();
    await seed(env);
    const cookie = await cookieFor("swift-code-1");
    const cohort = encodeURIComponent("Swift Learners (09/26)");
    for (const ext of ["xlsx", "csv"]) {
      const res = await app.request(get(`/dashboard/tracker.${ext}?cohort=${cohort}`, cookie), undefined, env);
      /* A cohort name ending in a bracket used to leave "...-09-26-.xlsx". */
      expect(res.headers.get("Content-Disposition")).toBe(
        `attachment; filename="fledglings-module-tracker-swift-learners-09-26.${ext}"`,
      );
    }
  });

  it("lists only the provider's own groups", async () => {
    const env = makeEnv();
    await seed(env);
    const res = await app.request(get("/dashboard/groups", await cookieFor("swift-code-1")), undefined, env);
    const body = (await res.json()) as { groups: Array<{ id: string }>; canMove: boolean };
    expect(body.groups.map((g) => g.id)).toEqual(["g7", "g8"]);
    expect(body.canMove).toBe(true);
    expect((await app.request(get("/dashboard/groups"), undefined, env)).status).toBe(401);
  });

  it("moves a learner: joins first, then leaves, and every view sees it at once", async () => {
    const env = makeEnv();
    await seed(env);
    const res = await app.request(post("/dashboard/groups/move", { email: "Amy@swift.test", groupId: "g8" }, await cookieFor("swift-code-1")), undefined, env);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; tags: string[]; joined: string; left: string[] };
    expect(body).toMatchObject({ ok: true, joined: "CW8", left: ["CW7"] });
    expect(body.tags).toEqual(["Swift Learners", "CW8"]);
    expect(addMock).toHaveBeenCalledWith(expect.anything(), "g8", "m1");
    expect(removeMock).toHaveBeenCalledWith(expect.anything(), "g7", "m1");
    expect(addMock.mock.invocationCallOrder[0]!).toBeLessThan(removeMock.mock.invocationCallOrder[0]!);
    const roster = JSON.parse(env.RATE_LIMITS.store.get("roster:v1")!);
    expect(roster.entries.find((e: { user: { email: string } }) => e.user.email === "amy@swift.test").user.tags).toEqual(["Swift Learners", "CW8"]);
    const groups = JSON.parse(env.RATE_LIMITS.store.get("groups:v1")!);
    expect(groups.find((g: { id: string }) => g.id === "g8").members).toContain("amy@swift.test");
    expect(JSON.parse(env.RATE_LIMITS.store.get("portal:reflect:tags-patch")!)["amy@swift.test"]).toEqual(["Swift Learners", "CW8"]);
    /* the audit names the groups, never the learner */
    const audit = [...env.RATE_LIMITS.store.entries()].find(([k]) => k.startsWith("ops:audit:"));
    if (audit) expect(audit[1]).not.toContain("amy@swift.test");
  });

  it("changes nothing when the join fails", async () => {
    const env = makeEnv();
    await seed(env);
    addMock.mockResolvedValue({ ok: false, status: 500 });
    const res = await app.request(post("/dashboard/groups/move", { email: "amy@swift.test", groupId: "g8" }, await cookieFor("swift-code-1")), undefined, env);
    expect(res.status).toBe(502);
    expect(removeMock).not.toHaveBeenCalled();
    const groups = JSON.parse(env.RATE_LIMITS.store.get("groups:v1")!);
    expect(groups.find((g: { id: string }) => g.id === "g7").members).toContain("amy@swift.test");
  });

  it("refuses another provider's learner, another provider's group, and a foreign origin", async () => {
    const env = makeEnv();
    await seed(env);
    const cookie = await cookieFor("swift-code-1");
    expect((await app.request(post("/dashboard/groups/move", { email: "zed@other.test", groupId: "g8" }, cookie), undefined, env)).status).toBe(403);
    expect((await app.request(post("/dashboard/groups/move", { email: "amy@swift.test", groupId: "gx" }, cookie), undefined, env)).status).toBe(403);
    expect((await app.request(post("/dashboard/groups/move", { email: "amy@swift.test", groupId: "g8" }, cookie, "https://evil.test"), undefined, env)).status).toBe(403);
    expect((await app.request(post("/dashboard/groups/move", { email: "ben@swift.test", groupId: "g8" }, cookie), undefined, env)).status).toBe(409);
    expect(addMock).not.toHaveBeenCalled();
  });

  it("stays off until switched on", async () => {
    const env = makeEnv();
    await seed(env);
    await env.RATE_LIMITS.delete("ops:group-moves-on");
    const res = await app.request(post("/dashboard/groups/move", { email: "amy@swift.test", groupId: "g8" }, await cookieFor("swift-code-1")), undefined, env);
    expect(res.status).toBe(503);
    expect(addMock).not.toHaveBeenCalled();
    const list = (await (await app.request(get("/dashboard/groups", await cookieFor("swift-code-1")), undefined, env)).json()) as { canMove: boolean };
    expect(list.canMove).toBe(false);
  });

  it("honours the off switch", async () => {
    const env = makeEnv();
    await seed(env);
    await env.RATE_LIMITS.put("ops:group-moves-off", "1");
    const res = await app.request(post("/dashboard/groups/move", { email: "amy@swift.test", groupId: "g8" }, await cookieFor("swift-code-1")), undefined, env);
    expect(res.status).toBe(503);
    const list = (await (await app.request(get("/dashboard/groups", await cookieFor("swift-code-1")), undefined, env)).json()) as { canMove: boolean };
    expect(list.canMove).toBe(false);
  });
});

describe("POST /dashboard/refresh — the provider's own refresh button", () => {
  it("rejects without a session", async () => {
    const res = await app.request(
      new Request("http://coach.test/dashboard/refresh", { method: "POST" }),
      undefined, makeEnv(),
    );
    expect(res.status).toBe(401);
  });

  it("accepts once, then cools down for the same scope", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const call = async () =>
      app.request(
        new Request("http://coach.test/dashboard/refresh", {
          method: "POST",
          headers: { Cookie: await cookieFor("swift-code-1") },
        }),
        undefined, env,
      );
    const first = (await (await call()).json()) as { ok: boolean; cooling: boolean };
    expect(first).toMatchObject({ ok: true, cooling: false });
    const second = (await (await call()).json()) as { ok: boolean; cooling: boolean };
    expect(second).toMatchObject({ ok: true, cooling: true });
    /* The scope's dashboard cache is gone, so the next read recomputes. */
    expect(env.RATE_LIMITS.store.has("dash:v13:swift-learners")).toBe(false);
  });

  it("caps a scope at 24 walks a day (spend guardrail)", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const cookie = await cookieFor("swift-code-1");
    const press = async () =>
      (await (
        await app.request(
          new Request("http://coach.test/dashboard/refresh", {
            method: "POST",
            headers: { Cookie: cookie },
          }),
          undefined, env,
        )
      ).json()) as { cooling: boolean; capped?: boolean };
    for (let i = 0; i < 24; i++) {
      const r = await press();
      expect(r.capped).toBeUndefined();
      /* Release the ten-minute lock so each press counts as a walk. */
      await env.RATE_LIMITS.delete("refresh:lock:swift-learners");
    }
    expect(await press()).toMatchObject({ cooling: true, capped: true });
  });
});

describe("POST /dashboard/refresh/step — the browser-driven walk", () => {
  /* The walk runs one slice per request so each slice gets a full
   * invocation lifetime; a background chain was cancelled ~30s after
   * the response and left the roster part-fresh (live, 2026-11-07). */
  type TestEnv = ReturnType<typeof makeEnv>;

  function withSelf(env: TestEnv): string[] {
    const jobs: string[] = [];
    (env as { SELF?: unknown }).SELF = {
      fetch: async (_url: string, init?: { body?: unknown }) => {
        const body = JSON.parse(String(init?.body ?? "{}")) as { job?: string };
        jobs.push(body.job ?? "?");
        return new Response("{}", { status: 200 });
      },
    };
    return jobs;
  }

  async function seedRoster(env: TestEnv, agesMinutes: number[]) {
    const now = Date.now();
    await env.RATE_LIMITS.put(
      "roster:v1",
      JSON.stringify({
        listSyncedAt: now,
        entries: agesMinutes.map((age, i) => ({
          user: { id: `r${i}`, email: `r${i}@swift.test`, tags: ["Swift Learners"] },
          courses: [],
          fetchedAt: now - age * 60_000,
        })),
      }),
    );
  }

  async function startRefresh(env: TestEnv, cookie: string) {
    await app.request(
      new Request("http://coach.test/dashboard/refresh", {
        method: "POST",
        headers: { Cookie: cookie },
      }),
      undefined, env,
    );
  }

  function stepReq(cookie: string, step: number) {
    return new Request("http://coach.test/dashboard/refresh/step", {
      method: "POST",
      headers: { Cookie: cookie, "Content-Type": "application/json" },
      body: JSON.stringify({ step }),
    });
  }

  it("rejects without a session", async () => {
    const res = await app.request(
      new Request("http://coach.test/dashboard/refresh/step", { method: "POST" }),
      undefined, makeEnv(),
    );
    expect(res.status).toBe(401);
  });

  it("refuses a step outside a refresh window", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const res = await app.request(stepReq(await cookieFor("swift-code-1"), 0), undefined, env);
    expect(res.status).toBe(409);
  });

  it("keeps walking while records are stale, finishing only at the end", async () => {
    const env = makeEnv();
    const jobs = withSelf(env);
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const cookie = await cookieFor("swift-code-1");
    await startRefresh(env, cookie);
    /* One fresh record, two still on this morning's pull. */
    await seedRoster(env, [1, 120, 120]);
    const res = await app.request(stepReq(cookie, 0), undefined, env);
    const s = (await res.json()) as { done: boolean; fresh: number; total: number };
    expect(s).toMatchObject({ done: false, fresh: 1, total: 3 });
    /* Mid-walk: only the roster slice ran — no tier or reflections
     * rebuild until the course data is actually in. */
    expect(jobs).toEqual(["roster"]);
  });

  async function seedReflectionsBuiltAt(env: TestEnv, when: Date) {
    await env.RATE_LIMITS.put(
      "portal:reflect:v4",
      JSON.stringify({ builtAt: when.toISOString(), status: "ready" }),
    );
  }

  it("finishes the walk: tiers rebuilt, cache cleared", async () => {
    const env = makeEnv();
    const jobs = withSelf(env);
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const cookie = await cookieFor("swift-code-1");
    await startRefresh(env, cookie);
    await seedRoster(env, [1, 2]);
    await seedReflectionsBuiltAt(env, new Date());
    /* A client refetch may have re-filled the cache mid-walk. */
    await env.RATE_LIMITS.put("dash:v13:swift-learners", "{}");
    const res = await app.request(stepReq(cookie, 0), undefined, env);
    const s = (await res.json()) as { done: boolean; fresh: number; total: number };
    expect(s).toMatchObject({ done: true, fresh: 2, total: 2 });
    /* Nothing was stale and reflections are current, so no pointless
     * pulls - straight to the finishing job. */
    expect(jobs).toEqual(["risk"]);
    expect(env.RATE_LIMITS.store.has("dash:v13:swift-learners")).toBe(false);
  });

  it("rebuilds a stale reflections snapshot before calling it done", async () => {
    const env = makeEnv();
    const jobs = withSelf(env);
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const cookie = await cookieFor("swift-code-1");
    await startRefresh(env, cookie);
    await seedRoster(env, [1, 2]);
    /* Built this morning - today's answers are missing. */
    await seedReflectionsBuiltAt(env, new Date(Date.now() - 12 * 3_600_000));
    const res = await app.request(stepReq(cookie, 0), undefined, env);
    const s = (await res.json()) as { done: boolean; phase?: string };
    expect(s).toMatchObject({ done: false, phase: "reflections" });
    expect(jobs).toEqual(["reflect"]);
  });

  it("reports a tripped slice as retryable, never fatal", async () => {
    const env = makeEnv();
    (env as { SELF?: unknown }).SELF = {
      fetch: async () => new Response("{}", { status: 500 }),
    };
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const cookie = await cookieFor("swift-code-1");
    await startRefresh(env, cookie);
    await seedRoster(env, [120, 120, 1]);
    const res = await app.request(stepReq(cookie, 0), undefined, env);
    expect(res.status).toBe(200);
    const s = (await res.json()) as { ok: boolean; retryable: boolean; fresh: number };
    expect(s).toMatchObject({ ok: false, retryable: true, fresh: 1, total: 3 });
  });

  it("caps the walk so a stuck build can never loop forever", async () => {
    const env = makeEnv();
    withSelf(env);
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const cookie = await cookieFor("swift-code-1");
    await startRefresh(env, cookie);
    await seedRoster(env, [120, 120]);
    /* Step 11 ends the roster phase but reflections have never built,
     * so the walk moves into the reflections phase... */
    const eleven = await app.request(stepReq(cookie, 11), undefined, env);
    expect((await eleven.json()) as object).toMatchObject({ done: false, phase: "reflections" });
    /* ...and the hard cap finishes regardless, stuck or not. */
    const last = await app.request(stepReq(cookie, 27), undefined, env);
    expect(((await last.json()) as { done: boolean }).done).toBe(true);
    const over = await app.request(stepReq(cookie, 28), undefined, env);
    expect(over.status).toBe(400);
  });
});

describe("provider-surface security (UK education data handling)", () => {
  function loginReq(body: Record<string, string>, ip: string) {
    return new Request("http://coach.test/portal/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "CF-Connecting-IP": ip,
      },
      body: new URLSearchParams(body).toString(),
    });
  }

  it("learner-data responses are never cacheable and never framable", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    const cookie = await cookieFor("swift-code-1");
    for (const path of ["/dashboard", "/dashboard/data", "/dashboard/export.csv"]) {
      const res = await app.request(get(path, cookie), undefined, env);
      expect(res.status).toBe(200);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(res.headers.get("X-Frame-Options")).toBe("DENY");
      expect(res.headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
    }
  });

  it("embedded learner pages keep their own framing policy", async () => {
    const res = await app.request(get("/hub"), undefined, makeEnv());
    expect(res.status).toBe(200);
    expect(res.headers.get("X-Frame-Options")).toBeNull();
    expect(res.headers.get("Content-Security-Policy")).not.toContain("frame-ancestors 'none'");
  });

  it("locks an IP out of code guessing; other addresses are unaffected", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    for (let i = 0; i < 15; i++) {
      const res = await app.request(loginReq({ code: "guess-" + i + "xxxxx", next: "/dashboard" }, "9.9.9.9"), undefined, env);
      expect(res.headers.get("Location")).toBe("/dashboard?login=failed");
    }
    /* 16th attempt from the same address: even the RIGHT code is
     * refused with the same generic failure - nothing to enumerate. */
    const locked = await app.request(loginReq({ code: "swift-code-1", next: "/dashboard" }, "9.9.9.9"), undefined, env);
    expect(locked.headers.get("Location")).toBe("/dashboard?login=failed");
    expect(locked.headers.get("Set-Cookie")).toBeNull();
    const other = await app.request(loginReq({ code: "swift-code-1", next: "/dashboard" }, "8.8.8.8"), undefined, env);
    expect(other.headers.get("Location")).toBe("/dashboard");
    expect(other.headers.get("Set-Cookie")).toContain("fl_portal=");
  });

  it("keeps an access audit trail that never names a learner", async () => {
    const env = makeEnv();
    await seedCode(env, "swift-code-1", "Swift Training", "Swift Learners");
    await app.request(loginReq({ code: "swift-code-1", next: "/dashboard" }, "7.7.7.7"), undefined, env);
    await app.request(loginReq({ code: "wrong-code-xxxx", next: "/dashboard" }, "7.7.7.7"), undefined, env);
    const cookie = await cookieFor("swift-code-1");
    await app.request(get("/dashboard/export.csv", cookie), undefined, env);
    /* Unanchored background writes: give them a tick to land. */
    await new Promise((r) => setTimeout(r, 50));
    const day = new Date().toISOString().slice(0, 10);
    const raw = env.RATE_LIMITS.store.get(`ops:audit:${day}`)!;
    expect(raw).toBeTruthy();
    const entries = JSON.parse(raw) as Array<{ k: string; d: string; ip: string }>;
    const kinds = entries.map((e) => e.k);
    expect(kinds).toContain("login_ok");
    expect(kinds).toContain("login_fail");
    expect(kinds).toContain("export");
    /* Provider label yes, learner identifiers never. */
    expect(raw).toContain("Swift Training");
    expect(raw).not.toContain("amy@swift.test");
    expect(raw).not.toContain("7.7.7.7");
  });
});
