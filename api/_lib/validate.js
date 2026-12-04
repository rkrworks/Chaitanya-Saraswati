import { sanitizeProgressPayload, stripUnsafeText } from "./merge.js";

const VALID_BRANCHES = new Set(["CSE", "IT", "CIC", "CSM", "CSE-IoT", "AI&DS"]);

/**
 * Validate that a value is a plain non-array JSON object and contains only allowlisted keys.
 * @param {unknown} raw
 * @param {string[]} allowedKeys
 * @param {string} label
 * @returns {{ ok: boolean, value?: Record<string, any>, error?: string }}
 */
export function assertPlainObjectWithKeys(raw, allowedKeys, label) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: `${label} must be a JSON object` };
  }
  const allowed = new Set(allowedKeys);
  const obj = /** @type {Record<string, any>} */ (raw);
  for (const key of Object.keys(obj)) {
    if (!allowed.has(key)) {
      return { ok: false, error: `Unknown field in ${label}: ${key}` };
    }
  }
  return { ok: true, value: obj };
}

/**
 * Reject unknown query parameters on endpoints that accept no dynamic query fields.
 * @param {{ query?: Record<string, any> }} req
 * @param {string[]} [allowedKeys]
 * @returns {{ ok: boolean, error?: string }}
 */
export function validateQueryParams(req, allowedKeys = []) {
  if (!req || !req.query || typeof req.query !== "object") return { ok: true };
  const allowed = new Set(allowedKeys);
  for (const key of Object.keys(req.query)) {
    if (!allowed.has(key)) {
      return { ok: false, error: `Unknown query parameter: ${key}` };
    }
  }
  return { ok: true };
}

/**
 * Validate PUT `/api/progress/sync` request envelope and nested progress payload.
 * @param {unknown} raw
 * @returns {{ ok: boolean, baseRevision?: number, payload?: Record<string, any>, error?: string }}
 */
export function validateSyncPutBody(raw) {
  const top = assertPlainObjectWithKeys(raw, ["baseRevision", "payload"], "request body");
  if (!top.ok || !top.value) return { ok: false, error: top.error };
  const body = top.value;
  if (body.baseRevision !== undefined) {
    if (!Number.isInteger(body.baseRevision) || body.baseRevision < 0) {
      return { ok: false, error: "baseRevision must be a non-negative integer" };
    }
  }
  const checked = sanitizeProgressPayload(body.payload);
  if (checked.error || !checked.payload) {
    return { ok: false, error: checked.error || "Invalid progress payload" };
  }
  return {
    ok: true,
    baseRevision: body.baseRevision !== undefined ? body.baseRevision : 0,
    payload: checked.payload
  };
}

/**
 * Validate PATCH `/api/account/profile` request body.
 * @param {unknown} raw
 * @returns {{ ok: boolean, profile?: { full_name: string, roll_no: string | null, branch: string, section: string | null, semester: number }, error?: string }}
 */
export function validateProfilePatchBody(raw) {
  const top = assertPlainObjectWithKeys(raw, ["full_name", "roll_no", "branch", "section"], "profile body");
  if (!top.ok || !top.value) return { ok: false, error: top.error };
  const body = top.value;
  const fullName = stripUnsafeText(body.full_name || "", 80).trim();
  const rollNo = body.roll_no ? stripUnsafeText(body.roll_no, 24).trim() : null;
  const branch = String(body.branch || "IT").trim();
  const section = body.section ? stripUnsafeText(body.section, 16).trim() : null;

  if (fullName.length < 2 || fullName.length > 80) {
    return { ok: false, error: "Full name must be between 2 and 80 characters" };
  }
  if (rollNo !== null && !/^[0-9A-Za-z-]{4,24}$/.test(rollNo)) {
    return { ok: false, error: "Roll number must be 4–24 alphanumeric/hyphen characters" };
  }
  if (!VALID_BRANCHES.has(branch)) {
    return { ok: false, error: "Invalid branch selection" };
  }
  return {
    ok: true,
    profile: { full_name: fullName, roll_no: rollNo, branch, section, semester: 1 }
  };
}

/**
 * Validate POST `/api/account/delete` request body.
 * @param {unknown} raw
 * @returns {{ ok: boolean, error?: string }}
 */
export function validateAccountDeleteBody(raw) {
  const top = assertPlainObjectWithKeys(raw, ["confirmText"], "delete request body");
  if (!top.ok || !top.value) return { ok: false, error: top.error };
  if (top.value.confirmText !== "DELETE MY ACCOUNT") {
    return { ok: false, error: "Confirmation text must be exactly DELETE MY ACCOUNT" };
  }
  return { ok: true };
}
