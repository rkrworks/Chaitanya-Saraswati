import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mergeProgress, sanitizeProgressPayload, stripUnsafeText } from "../../api/_lib/merge.js";
import { checkRateLimit, extractBearerToken, getPublicConfig, sendJson } from "../../api/_lib/supabase.js";
import deleteHandler from "../../api/account/delete.js";
import profileHandler from "../../api/account/profile.js";
import exportHandler from "../../api/account/export.js";
import syncHandler from "../../api/progress/sync.js";
import { validateAccountDeleteBody, validateProfilePatchBody, validateSyncPutBody } from "../../api/_lib/validate.js";

function createMockRes() {
  return {
    statusCode: 0,
    headers: {},
    body: "",
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end(txt) {
      this.body = txt;
    }
  };
}

describe("Server merge & payload sanitization", function () {
  it("strips script tags and unsafe control bytes", function () {
    const out = stripUnsafeText("Hello <script>alert(1)</script>\u0007World");
    expect(out).toBe("Hello World");
  });

  it("rejects unknown top-level keys and non-object progress payloads", function () {
    expect(sanitizeProgressPayload([]).error).toContain("object");
    expect(sanitizeProgressPayload({ __evil__: 1 }).error).toContain("Disallowed");
    const clean = sanitizeProgressPayload({ notes: { "26MTC01-U1": "hi<script>x</script>" } });
    expect(clean.payload.notes["26MTC01-U1"]).toBe("hi");
  });

  it("merges remote and local progress arrays and pomodoro minutes", function () {
    const m = mergeProgress(
      {
        pomodoro: {
          sessions: [{ course: "26MTC01", minutes: 25, date: "2026-12-04T09:00:00Z" }],
          totalMinutes: 25,
          byCourse: {}
        }
      },
      {
        pomodoro: {
          sessions: [{ course: "26PYC01", minutes: 20, date: "2026-12-03T09:00:00Z" }],
          totalMinutes: 20,
          byCourse: {}
        }
      }
    );
    expect(m.pomodoro.totalMinutes).toBe(45);
    expect(m.pomodoro.byCourse["26MTC01"]).toBe(25);
  });
});

describe("Supabase auth & rate-limit utilities", function () {
  const savedEnv = Object.assign({}, process.env);

  afterEach(function () {
    process.env = Object.assign({}, savedEnv);
    vi.restoreAllMocks();
  });

  it("reads public config safely and trims trailing slash", function () {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;
    expect(getPublicConfig()).toEqual({ cloudEnabled: false });

    process.env.SUPABASE_URL = "https://demo.supabase.co/";
    process.env.SUPABASE_ANON_KEY = "anon-key";
    expect(getPublicConfig()).toEqual({
      cloudEnabled: true,
      supabaseUrl: "https://demo.supabase.co",
      supabaseAnonKey: "anon-key"
    });
  });

  it("extracts bearer token cleanly and sets no-store JSON headers", function () {
    expect(extractBearerToken({ headers: { authorization: "Bearer abcdef123456789012345" } })).toBe(
      "abcdef123456789012345"
    );
    expect(extractBearerToken({ headers: { authorization: "Basic xyz" } })).toBe("");
    const res = createMockRes();
    sendJson(res, 201, { ok: true }, { "X-Test": "1" });
    expect(res.statusCode).toBe(201);
    expect(res.headers["Cache-Control"]).toBe("no-store");
    expect(res.headers["X-Test"]).toBe("1");
    expect(JSON.parse(res.body)).toEqual({ ok: true });
  });

  it("enforces in-memory rate limit after threshold", async function () {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const key = "unit-rl-" + Date.now();
    const r1 = await checkRateLimit(key, 2, 60000);
    const r2 = await checkRateLimit(key, 2, 60000);
    const r3 = await checkRateLimit(key, 2, 60000);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfter).toBeGreaterThanOrEqual(1);
  });
});

describe("Account deletion handler authentication & confirmation checks", function () {
  const savedEnv = Object.assign({}, process.env);

  beforeEach(function () {
    process.env.SUPABASE_URL = "https://demo.supabase.co";
    process.env.SUPABASE_ANON_KEY = "anon-public-key";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-secret-key";
  });

  afterEach(function () {
    process.env = Object.assign({}, savedEnv);
    vi.restoreAllMocks();
  });

  it("rejects non-POST methods and unauthenticated callers", async function () {
    const resGet = createMockRes();
    await deleteHandler({ method: "GET", headers: {} }, resGet);
    expect(resGet.statusCode).toBe(405);

    const resNoTok = createMockRes();
    await deleteHandler({ method: "POST", headers: {} }, resNoTok);
    expect(resNoTok.statusCode).toBe(401);
  });

  it("requires exact DELETE MY ACCOUNT confirmation and valid user session", async function () {
    vi.stubGlobal(
      "fetch",
      vi.fn(async function () {
        return {
          ok: true,
          status: 200,
          text: async function () {
            return "{}";
          },
          json: async function () {
            return { id: "user-123" };
          }
        };
      })
    );

    const resWrongConfirm = createMockRes();
    await deleteHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer valid_token_string_1234567890" },
        body: { confirmText: "delete" }
      },
      resWrongConfirm
    );
    expect(resWrongConfirm.statusCode).toBe(400);

    const resOk = createMockRes();
    await deleteHandler(
      {
        method: "POST",
        headers: { authorization: "Bearer valid_token_string_1234567890" },
        body: { confirmText: "DELETE MY ACCOUNT" }
      },
      resOk
    );
    expect(resOk.statusCode).toBe(200);
    expect(JSON.parse(resOk.body)).toEqual({ deleted: true });
  });

  it("rejects unknown fields across sync, profile, delete, and export endpoints", async function () {
    expect(validateSyncPutBody({ baseRevision: 0, payload: {}, extraKey: 1 }).ok).toBe(false);
    expect(validateSyncPutBody({ baseRevision: -1, payload: {} }).ok).toBe(false);
    expect(validateProfilePatchBody({ full_name: "Ananya", branch: "IT", role: "admin" }).ok).toBe(false);
    expect(validateAccountDeleteBody({ confirmText: "DELETE MY ACCOUNT", extra: true }).ok).toBe(false);

    vi.stubGlobal(
      "fetch",
      vi.fn(async function () {
        return {
          ok: true,
          status: 200,
          text: async function () {
            return "[]";
          },
          json: async function () {
            return { id: "user-123", email: "a@example.com" };
          }
        };
      })
    );

    const headers = { authorization: "Bearer valid_token_string_1234567890" };

    const syncRes = createMockRes();
    await syncHandler({ method: "PUT", headers, body: { baseRevision: 0, payload: {}, unexpected: true } }, syncRes);
    expect(syncRes.statusCode).toBe(400);

    const profRes = createMockRes();
    await profileHandler(
      { method: "PATCH", headers, body: { full_name: "Ananya", branch: "IT", admin: true } },
      profRes
    );
    expect(profRes.statusCode).toBe(400);

    const delRes = createMockRes();
    await deleteHandler({ method: "POST", headers, body: { confirmText: "DELETE MY ACCOUNT", force: true } }, delRes);
    expect(delRes.statusCode).toBe(400);

    const expBadQuery = createMockRes();
    await exportHandler({ method: "GET", headers, query: { includeSecrets: "1" } }, expBadQuery);
    expect(expBadQuery.statusCode).toBe(400);

    const expOk = createMockRes();
    await exportHandler({ method: "GET", headers }, expOk);
    expect(expOk.statusCode).toBe(200);
    expect(JSON.parse(expOk.body).account.id).toBe("user-123");
  });
});
