import { verifyUser, restRequest, readJsonBody, checkRateLimit, sendJson } from "../_lib/supabase.js";
import { sanitizeProgressPayload, mergeProgress } from "../_lib/merge.js";

export default async function handler(req, res) {
  const auth = await verifyUser(req);
  if (!auth.ok) {
    return sendJson(res, auth.status, { error: auth.error });
  }
  const { user, token, cfg } = auth;

  if (req.method === "GET") {
    const r = await restRequest(
      cfg,
      token,
      "student_progress?user_id=eq." + encodeURIComponent(user.id) + "&select=schema_version,payload,revision,updated_at"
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
    const rl = checkRateLimit("sync:" + user.id, 60, 60000);
    if (!rl.allowed) {
      return sendJson(res, 429, { error: "Sync rate limit exceeded" }, { "Retry-After": String(rl.retryAfter) });
    }

    const parsed = await readJsonBody(req, 524288);
    if (parsed.error) {
      return sendJson(res, parsed.status, { error: parsed.error });
    }

    const body = parsed.data || {};
    const baseRevision = Number.isInteger(body.baseRevision) ? body.baseRevision : 0;
    const checked = sanitizeProgressPayload(body.payload);
    if (checked.error) {
      return sendJson(res, 400, { error: checked.error });
    }

    const existingRes = await restRequest(
      cfg,
      token,
      "student_progress?user_id=eq." + encodeURIComponent(user.id) + "&select=payload,revision,updated_at"
    );
    if (!existingRes.ok) {
      return sendJson(res, 502, { error: "Failed to check existing progress" });
    }
    const current = Array.isArray(existingRes.data) ? existingRes.data[0] : null;
    let finalPayload = checked.payload;
    let merged = false;
    let nextRevision = 1;

    if (current) {
      if (Number(current.revision) > baseRevision) {
        finalPayload = mergeProgress(checked.payload, current.payload);
        merged = true;
      }
      nextRevision = Number(current.revision) + 1;
      const upd = await restRequest(
        cfg,
        token,
        "student_progress?user_id=eq." + encodeURIComponent(user.id),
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
      await restRequest(cfg, token, "sync_audit_log", {
        method: "POST",
        body: { user_id: user.id, action: merged ? "sync_merge" : "sync_put", client_rev: baseRevision }
      });
      return sendJson(res, 200, {
        revision: savedRow ? savedRow.revision : nextRevision,
        payload: finalPayload,
        merged,
        updatedAt: savedRow ? savedRow.updated_at : new Date().toISOString()
      });
    }

    const ins = await restRequest(cfg, token, "student_progress", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: {
        user_id: user.id,
        schema_version: 3,
        payload: finalPayload,
        revision: 1
      }
    });
    if (!ins.ok) {
      return sendJson(res, 502, { error: "Failed to create progress record" });
    }
    const createdRow = Array.isArray(ins.data) ? ins.data[0] : null;
    await restRequest(cfg, token, "sync_audit_log", {
      method: "POST",
      body: { user_id: user.id, action: "sync_init", client_rev: baseRevision }
    });
    return sendJson(res, 200, {
      revision: createdRow ? createdRow.revision : 1,
      payload: finalPayload,
      merged: false,
      updatedAt: createdRow ? createdRow.updated_at : new Date().toISOString()
    });
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}
