import assert from "node:assert/strict";
import handler from "../api/progress/sync.js";

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    headers,
    body: null,
    setHeader(k, v) {
      headers[k] = v;
    },
    end(raw) {
      this.body = raw ? JSON.parse(raw) : null;
    }
  };
}

async function run() {
  process.env.SUPABASE_URL = "https://mock.supabase.co";
  process.env.SUPABASE_ANON_KEY = "mock-anon-key";
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;

  const originalFetch = globalThis.fetch;

  try {
    {
      let serverRow = null;
      let patchCallCount = 0;
      let sawConditionalRevision = false;

      globalThis.fetch = async (url, init = {}) => {
        const u = String(url);
        if (u.endsWith("/auth/v1/user")) {
          return new Response(JSON.stringify({ id: "user-race-1" }), { status: 200 });
        }
        if (u.includes("/rest/v1/student_progress") && (!init.method || init.method === "GET")) {
          return new Response(JSON.stringify(serverRow ? [serverRow] : []), { status: 200 });
        }
        if (u.includes("/rest/v1/student_progress") && init.method === "POST") {
          serverRow = {
            user_id: "user-race-1",
            schema_version: 3,
            revision: 1,
            updated_at: "2026-12-04T08:00:00Z",
            payload: {
              completedUnits: { "26MTC01-1": "2026-12-04T07:59:00Z" },
              notes: { "26MTC01-U1": "Device A notes" }
            }
          };
          return new Response(
            JSON.stringify({ code: "23505", message: "duplicate key value violates unique constraint" }),
            { status: 409 }
          );
        }
        if (u.includes("/rest/v1/student_progress") && init.method === "PATCH") {
          patchCallCount++;
          if (u.includes("revision=eq.")) sawConditionalRevision = true;
          const reqBody = JSON.parse(init.body);
          if (!u.includes("revision=eq." + serverRow.revision)) {
            return new Response(JSON.stringify([]), { status: 200 });
          }
          serverRow = {
            user_id: "user-race-1",
            schema_version: 3,
            revision: reqBody.revision,
            updated_at: "2026-12-04T08:01:00Z",
            payload: reqBody.payload
          };
          return new Response(JSON.stringify([serverRow]), { status: 200 });
        }
        if (u.includes("/rest/v1/sync_audit_log")) {
          return new Response("", { status: 201 });
        }
        return new Response(JSON.stringify({ error: "unexpected" }), { status: 500 });
      };

      const res = createMockRes();
      await handler(
        {
          method: "PUT",
          headers: { authorization: "Bearer valid-mock-token-string-123456" },
          body: {
            baseRevision: 0,
            payload: {
              completedUnits: { "26PYC01-1": "2026-12-04T08:00:30Z" },
              notes: { "26PYC01-U1": "Device B notes" }
            }
          }
        },
        res
      );

      assert.equal(
        res.statusCode,
        200,
        `Unique-violation insert race should retry and merge cleanly, got ${res.statusCode}`
      );
      assert.equal(patchCallCount >= 1 && sawConditionalRevision, true, "PATCH must include conditional revision=eq");
      assert.equal(res.body.merged, true, "Concurrent insert race result must record merged=true");
      assert.ok(res.body.payload.completedUnits["26MTC01-1"], "Device A progress must survive insert race");
      assert.ok(res.body.payload.completedUnits["26PYC01-1"], "Device B progress must survive insert race");
    }

    {
      const serverRow = {
        user_id: "user-race-2",
        schema_version: 3,
        revision: 4,
        updated_at: "2026-12-04T09:00:00Z",
        payload: {
          completedUnits: { "26CSC01-1": "2026-12-04T08:50:00Z" }
        }
      };

      globalThis.fetch = async (url, init = {}) => {
        const u = String(url);
        if (u.endsWith("/auth/v1/user")) {
          return new Response(JSON.stringify({ id: "user-race-2" }), { status: 200 });
        }
        if (u.includes("/rest/v1/student_progress") && (!init.method || init.method === "GET")) {
          return new Response(JSON.stringify([serverRow]), { status: 200 });
        }
        if (u.includes("/rest/v1/student_progress") && init.method === "PATCH") {
          return new Response(JSON.stringify([]), { status: 200 });
        }
        return new Response("", { status: 200 });
      };

      const res = createMockRes();
      await handler(
        {
          method: "PUT",
          headers: { authorization: "Bearer valid-mock-token-string-123456" },
          body: {
            baseRevision: 4,
            payload: {
              completedUnits: { "26EGC01-3": "2026-12-04T09:01:00Z" }
            }
          }
        },
        res
      );

      assert.equal(
        res.statusCode,
        409,
        `Persistent 0-row conditional PATCH conflict must return 409, got ${res.statusCode}`
      );
      assert.equal(res.body.revision, 4, "409 response must return latest server revision");
      assert.ok(
        res.body.payload && res.body.payload.completedUnits["26CSC01-1"],
        "409 response must include latest server payload"
      );
    }

    {
      let serverRow = {
        user_id: "user-race-3",
        schema_version: 3,
        revision: 2,
        updated_at: "2026-12-04T09:10:00Z",
        payload: {
          completedUnits: { "26MTC01-2": "2026-12-04T09:05:00Z" },
          notes: { "26MTC01-U2": "Cloud device note" }
        }
      };
      let patchAttempt = 0;

      globalThis.fetch = async (url, init = {}) => {
        const u = String(url);
        if (u.endsWith("/auth/v1/user")) {
          return new Response(JSON.stringify({ id: "user-race-3" }), { status: 200 });
        }
        if (u.includes("/rest/v1/student_progress") && (!init.method || init.method === "GET")) {
          return new Response(JSON.stringify([serverRow]), { status: 200 });
        }
        if (u.includes("/rest/v1/student_progress") && init.method === "PATCH") {
          patchAttempt++;
          if (patchAttempt === 1) {
            serverRow = {
              user_id: "user-race-3",
              schema_version: 3,
              revision: 3,
              updated_at: "2026-12-04T09:11:00Z",
              payload: {
                completedUnits: {
                  "26MTC01-2": "2026-12-04T09:05:00Z",
                  "26ECC40-1": "2026-12-04T09:10:50Z"
                },
                notes: { "26MTC01-U2": "Cloud device note" }
              }
            };
            return new Response(JSON.stringify([]), { status: 200 });
          }
          const reqBody = JSON.parse(init.body);
          assert.ok(u.includes("revision=eq.3"), `Retry PATCH must target updated revision 3, got ${u}`);
          serverRow = {
            user_id: "user-race-3",
            schema_version: 3,
            revision: reqBody.revision,
            updated_at: "2026-12-04T09:12:00Z",
            payload: reqBody.payload
          };
          return new Response(JSON.stringify([serverRow]), { status: 200 });
        }
        return new Response("", { status: 201 });
      };

      const res = createMockRes();
      await handler(
        {
          method: "PUT",
          headers: { authorization: "Bearer valid-mock-token-string-123456" },
          body: {
            baseRevision: 2,
            payload: {
              completedUnits: { "26CSC01-2": "2026-12-04T09:10:40Z" }
            }
          }
        },
        res
      );

      assert.equal(res.statusCode, 200, "Second retry attempt should succeed after conditional mismatch");
      assert.equal(patchAttempt, 2, "Expected 1 conflict + 1 merged retry PATCH");
      assert.ok(res.body.payload.completedUnits["26MTC01-2"], "Original server progress preserved");
      assert.ok(res.body.payload.completedUnits["26ECC40-1"], "Concurrent device progress preserved");
      assert.ok(res.body.payload.completedUnits["26CSC01-2"], "Local device progress preserved");
    }

    console.log(
      "Sync race-condition & bounded retry tests passed (insert 23505 race, conditional PATCH 409, and merged retry)."
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
