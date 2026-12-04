import { verifyUser, restRequest, readJsonBody, sendJson } from "../_lib/supabase.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const auth = await verifyUser(req);
  if (!auth.ok) {
    return sendJson(res, auth.status, { error: auth.error });
  }
  const { user, cfg } = auth;
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!serviceKey) {
    return sendJson(res, 503, { error: "Account deletion service key not configured" });
  }

  const parsed = await readJsonBody(req, 4096);
  if (parsed.error) {
    return sendJson(res, parsed.status, { error: parsed.error });
  }
  const body = parsed.data || {};
  if (body.confirmText !== "DELETE MY ACCOUNT") {
    return sendJson(res, 400, { error: "Confirmation text must be exactly DELETE MY ACCOUNT" });
  }

  await restRequest(cfg, "", "student_profiles?id=eq." + encodeURIComponent(user.id), {
    method: "DELETE",
    serviceRoleKey: serviceKey
  });
  await restRequest(cfg, "", "student_progress?user_id=eq." + encodeURIComponent(user.id), {
    method: "DELETE",
    serviceRoleKey: serviceKey
  });

  const delAuth = await fetch(cfg.supabaseUrl + "/auth/v1/admin/users/" + encodeURIComponent(user.id), {
    method: "DELETE",
    headers: {
      apikey: serviceKey,
      Authorization: "Bearer " + serviceKey
    }
  });
  if (!delAuth.ok) {
    return sendJson(res, 502, { error: "Failed to delete authentication record" });
  }

  return sendJson(res, 200, { deleted: true });
}
