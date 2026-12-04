import { getPublicConfig, sendJson } from "./_lib/supabase.js";
import { validateQueryParams } from "./_lib/validate.js";

export default function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Method not allowed" });
  }
  const qCheck = validateQueryParams(req, []);
  if (!qCheck.ok) {
    return sendJson(res, 400, { error: qCheck.error });
  }
  return sendJson(res, 200, getPublicConfig());
}
