import { verifyUser, restRequest, readJsonBody, sendJson } from "../_lib/supabase.js";
import { validateProfilePatchBody, validateQueryParams } from "../_lib/validate.js";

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
      "student_profiles?id=eq." +
        encodeURIComponent(user.id) +
        "&select=id,full_name,roll_no,branch,section,semester,created_at,updated_at"
    );
    if (!r.ok) return sendJson(res, 502, { error: "Failed to fetch profile" });
    const row = Array.isArray(r.data) ? r.data[0] : null;
    return sendJson(res, 200, { profile: row || null, email: user.email || "" });
  }

  if (req.method === "PATCH") {
    const parsed = await readJsonBody(req, 16384);
    if (parsed.error) return sendJson(res, parsed.status, { error: parsed.error });
    const checked = validateProfilePatchBody(parsed.data || {});
    if (!checked.ok) {
      return sendJson(res, 400, { error: checked.error });
    }

    const existing = await restRequest(
      cfg,
      token,
      "student_profiles?id=eq." + encodeURIComponent(user.id) + "&select=id"
    );
    const exists = Array.isArray(existing.data) && existing.data.length > 0;
    const payload = checked.profile;

    const op = exists
      ? await restRequest(cfg, token, "student_profiles?id=eq." + encodeURIComponent(user.id), {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: payload
        })
      : await restRequest(cfg, token, "student_profiles", {
          method: "POST",
          headers: { Prefer: "return=representation" },
          body: Object.assign({ id: user.id }, payload)
        });

    if (!op.ok) return sendJson(res, 502, { error: "Failed to save profile" });
    const row = Array.isArray(op.data) ? op.data[0] : op.data;
    return sendJson(res, 200, { profile: row });
  }

  return sendJson(res, 405, { error: "Method not allowed" });
}
