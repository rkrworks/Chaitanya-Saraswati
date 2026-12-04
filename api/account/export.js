import { verifyUser, restRequest, sendJson } from "../_lib/supabase.js";
import { validateQueryParams } from "../_lib/validate.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const qCheck = validateQueryParams(req, []);
  if (!qCheck.ok) {
    return sendJson(res, 400, { error: qCheck.error });
  }
  const auth = await verifyUser(req);
  if (!auth.ok) {
    return sendJson(res, auth.status, { error: auth.error });
  }
  const { user, token, cfg } = auth;

  const [profRes, progRes, logsRes] = await Promise.all([
    restRequest(cfg, token, "student_profiles?id=eq." + encodeURIComponent(user.id) + "&select=*"),
    restRequest(cfg, token, "student_progress?user_id=eq." + encodeURIComponent(user.id) + "&select=*"),
    restRequest(
      cfg,
      token,
      "quiz_attempt_logs?user_id=eq." + encodeURIComponent(user.id) + "&select=*&order=attempted_at.desc"
    )
  ]);

  if (!profRes.ok || !progRes.ok || !logsRes.ok) {
    return sendJson(res, 502, { error: "Failed to export account data" });
  }

  return sendJson(
    res,
    200,
    {
      exportedAt: new Date().toISOString(),
      account: { id: user.id, email: user.email || "" },
      profile: Array.isArray(profRes.data) ? profRes.data[0] || null : null,
      progress: Array.isArray(progRes.data) ? progRes.data[0] || null : null,
      quizAttemptLogs: Array.isArray(logsRes.data) ? logsRes.data : []
    },
    { "Content-Disposition": 'attachment; filename="chaitanya-saraswati-account-export.json"' }
  );
}
