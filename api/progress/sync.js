import { verifyUser, restRequest, readJsonBody, checkRateLimit, sendJson } from "../_lib/supabase.js";
import { mergeProgress } from "../_lib/merge.js";
import { validateQueryParams, validateSyncPutBody } from "../_lib/validate.js";

export default async function handler(req, res) {
  const qCheck = validateQueryParams(req, []);
  if (!qCheck.ok) {
    return sendJson(res, 400, { error: qCheck.error });
  }
  const auth = await verifyUser(req);
  if (!auth.ok) {
    return sendJson(res, auth.status, { error: auth.error });
  }
  const { user, token, cfg } = auth;

  if (req.method === "GET") {
    const r = await restRequest(
      cfg,
      token,
      "student_progress?user_id=eq." +
        encodeURIComponent(user.id) +
        "&select=schema_version,payload,revision,updated_at"
    );
    if (!r.ok) {
      return sendJson(res, 502, { error: "Failed to read cloud progress" });
    }
    const row = Array.isArray(r.data) ? r.data[0] : null;
    if (!row) {
      return sendJson(res, 200, { revision: 0, payload: null, updatedAt: null });
    }
    return sendJson(res, 200, {
      revision: row.revision,
      payload: row.payload,
      updatedAt: row.updated_at
    });
  }

  if (req.method === "PUT") {
    const rl = await checkRateLimit("sync:" + user.id, 60, 60000);
    if (!rl.allowed) {
      return sendJson(res, 429, { error: "Sync rate limit exceeded" }, { "Retry-After": String(rl.retryAfter) });
    }

    const parsed = await readJsonBody(req, 524288);
    if (parsed.error) {
      return sendJson(res, parsed.status, { error: parsed.error });
    }

    const validated = validateSyncPutBody(parsed.data || {});
    if (!validated.ok) {
      return sendJson(res, 400, { error: validated.error });
    }
    let baseRevision = validated.baseRevision;

    const maxRetries = 3;
    let workingPayload = validated.payload;
    let merged = false;
    let lastRemote = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      const existingRes = await restRequest(
        cfg,
        token,
        "student_progress?user_id=eq." + encodeURIComponent(user.id) + "&select=payload,revision,updated_at"
      );
      if (!existingRes.ok) {
        return sendJson(res, 502, { error: "Failed to check existing progress" });
      }
      const current = Array.isArray(existingRes.data) ? existingRes.data[0] : null;

      if (current) {
        let finalPayload = workingPayload;
        if (Number(current.revision) > baseRevision || merged) {
          finalPayload = mergeProgress(workingPayload, current.payload);
          merged = true;
        }
        const nextRevision = Number(current.revision) + 1;
        const upd = await restRequest(
          cfg,
          token,
          "student_progress?user_id=eq." +
            encodeURIComponent(user.id) +
            "&revision=eq." +
            encodeURIComponent(current.revision),
          {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: {
              schema_version: 3,
              payload: finalPayload,
              revision: nextRevision
            }
          }
        );
        if (!upd.ok) {
          return sendJson(res, 502, { error: "Failed to update progress" });
        }
        const savedRow = Array.isArray(upd.data) ? upd.data[0] : null;
        if (!savedRow) {
          const latestRes = await restRequest(
            cfg,
            token,
            "student_progress?user_id=eq." + encodeURIComponent(user.id) + "&select=payload,revision,updated_at"
          );
          const latestRow = latestRes.ok && Array.isArray(latestRes.data) ? latestRes.data[0] : current;
          lastRemote = latestRow;
          if (attempt < maxRetries - 1 && latestRow) {
            workingPayload = mergeProgress(workingPayload, latestRow.payload);
            baseRevision = Number(latestRow.revision);
            merged = true;
            continue;
          }
          return sendJson(res, 409, {
            error: "Sync revision conflict",
            revision: latestRow ? latestRow.revision : nextRevision,
            payload: latestRow ? latestRow.payload : null,
            updatedAt: latestRow ? latestRow.updated_at : new Date().toISOString()
          });
        }
        await restRequest(cfg, token, "sync_audit_log", {
          method: "POST",
          body: { user_id: user.id, action: merged ? "sync_merge" : "sync_put", client_rev: baseRevision }
        });
        return sendJson(res, 200, {
          revision: savedRow.revision || nextRevision,
          payload: finalPayload,
          merged,
          updatedAt: savedRow.updated_at || new Date().toISOString()
        });
      }

      const ins = await restRequest(cfg, token, "student_progress", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: {
          user_id: user.id,
          schema_version: 3,
          payload: workingPayload,
          revision: 1
        }
      });
      if (!ins.ok) {
        const isUniqueViolation =
          ins.status === 409 ||
          (ins.data && String(ins.data.code || "") === "23505") ||
          (ins.data &&
            typeof ins.data.message === "string" &&
            ins.data.message.toLowerCase().indexOf("duplicate") !== -1);
        if (isUniqueViolation) {
          const latestRes = await restRequest(
            cfg,
            token,
            "student_progress?user_id=eq." + encodeURIComponent(user.id) + "&select=payload,revision,updated_at"
          );
          const latestRow = latestRes.ok && Array.isArray(latestRes.data) ? latestRes.data[0] : null;
          lastRemote = latestRow;
          if (attempt < maxRetries - 1) {
            if (latestRow) {
              workingPayload = mergeProgress(workingPayload, latestRow.payload);
              baseRevision = Number(latestRow.revision);
              merged = true;
            }
            continue;
          }
          return sendJson(res, 409, {
            error: "Sync revision conflict",
            revision: latestRow ? latestRow.revision : 1,
            payload: latestRow ? latestRow.payload : null,
            updatedAt: latestRow ? latestRow.updated_at : new Date().toISOString()
          });
        }
        return sendJson(res, 502, { error: "Failed to create progress record" });
      }
      const createdRow = Array.isArray(ins.data) ? ins.data[0] : null;
      await restRequest(cfg, token, "sync_audit_log", {
        method: "POST",
        body: { user_id: user.id, action: "sync_init", client_rev: baseRevision }
      });
      return sendJson(res, 200, {
        revision: createdRow ? createdRow.revision : 1,
        payload: workingPayload,
        merged: false,
        updatedAt: createdRow ? createdRow.updated_at : new Date().toISOString()
      });
    }

    return sendJson(res, 409, {
      error: "Sync revision conflict after retries",
      revision: lastRemote ? lastRemote.revision : baseRevision,
      payload: lastRemote ? lastRemote.payload : null,
      updatedAt: lastRemote ? lastRemote.updated_at : new Date().toISOString()
    });
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}
