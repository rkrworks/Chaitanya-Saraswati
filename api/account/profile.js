import { verifyUser, restRequest, readJsonBody, sendJson } from "../_lib/supabase.js";
import { stripUnsafeText } from "../_lib/merge.js";

const VALID_BRANCHES = new Set(["CSE", "IT", "CIC", "CSM", "CSE-IoT", "AI&DS"]);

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
    const body = parsed.data || {};
    const fullName = stripUnsafeText(body.full_name || "", 80).trim();
    const rollNo = body.roll_no ? stripUnsafeText(body.roll_no, 24).trim() : null;
    const branch = String(body.branch || "IT").trim();
    const section = body.section ? stripUnsafeText(body.section, 16).trim() : null;

    if (fullName.length < 2 || fullName.length > 80) {
      return sendJson(res, 400, { error: "Full name must be between 2 and 80 characters" });
    }
    if (rollNo !== null && !/^[0-9A-Za-z-]{4,24}$/.test(rollNo)) {
      return sendJson(res, 400, { error: "Roll number must be 4–24 alphanumeric/hyphen characters" });
    }
    if (!VALID_BRANCHES.has(branch)) {
      return sendJson(res, 400, { error: "Invalid branch selection" });
    }

    const existing = await restRequest(
      cfg,
      token,
      "student_profiles?id=eq." + encodeURIComponent(user.id) + "&select=id"
    );
    const exists = Array.isArray(existing.data) && existing.data.length > 0;
    const payload = { full_name: fullName, roll_no: rollNo, branch, section, semester: 1 };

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
