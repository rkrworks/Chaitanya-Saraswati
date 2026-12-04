export function getPublicConfig() {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const anonKey = (process.env.SUPABASE_ANON_KEY || "").trim();
  if (!url || !anonKey) {
    return { cloudEnabled: false };
  }
  return {
    cloudEnabled: true,
    supabaseUrl: url,
    supabaseAnonKey: anonKey
  };
}

export function extractBearerToken(req) {
  const auth = req.headers.authorization || req.headers.Authorization || "";
  if (typeof auth !== "string" || !auth.toLowerCase().startsWith("bearer ")) return "";
  return auth.slice(7).trim();
}

export async function verifyUser(req) {
  const cfg = getPublicConfig();
  if (!cfg.cloudEnabled) {
    return { ok: false, status: 503, error: "Cloud sync not configured" };
  }
  const token = extractBearerToken(req);
  if (!token || token.length < 20) {
    return { ok: false, status: 401, error: "Missing or invalid authorization token" };
  }
  const res = await fetch(cfg.supabaseUrl + "/auth/v1/user", {
    headers: {
      apikey: cfg.supabaseAnonKey,
      Authorization: "Bearer " + token
    }
  });
  if (!res.ok) {
    return { ok: false, status: 401, error: "Invalid or expired session token" };
  }
  const user = await res.json();
  if (!user || !user.id) {
    return { ok: false, status: 401, error: "Unable to verify user" };
  }
  return { ok: true, user, token, cfg };
}

export async function restRequest(cfg, token, pathAndQuery, options = {}) {
  const method = options.method || "GET";
  const headers = Object.assign(
    {
      apikey: options.serviceRoleKey || cfg.supabaseAnonKey,
      Authorization: "Bearer " + (options.serviceRoleKey || token),
      "Content-Type": "application/json"
    },
    options.headers || {}
  );
  const res = await fetch(cfg.supabaseUrl + "/rest/v1/" + pathAndQuery, {
    method,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { ok: res.ok, status: res.status, data };
}

export function readJsonBody(req, maxBytes = 524288) {
  if (req.body && typeof req.body === "object") {
    const raw = JSON.stringify(req.body);
    if (Buffer.byteLength(raw, "utf8") > maxBytes) {
      return { error: "Payload exceeds 512 KB limit", status: 413 };
    }
    return { data: req.body };
  }
  return new Promise((resolve) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        resolve({ error: "Payload exceeds 512 KB limit", status: 413 });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve({ data: raw ? JSON.parse(raw) : {} });
      } catch {
        resolve({ error: "Malformed JSON body", status: 400 });
      }
    });
    req.on("error", () => resolve({ error: "Request stream error", status: 400 }));
  });
}

const rateBuckets = new Map();

function checkMemoryRateLimit(key, limit = 60, windowMs = 60000) {
  const now = Date.now();
  const cutoff = now - windowMs;
  const list = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);
  if (list.length >= limit) {
    const retrySec = Math.max(1, Math.ceil((list[0] + windowMs - now) / 1000));
    rateBuckets.set(key, list);
    return { allowed: false, retryAfter: retrySec, durable: false };
  }
  list.push(now);
  rateBuckets.set(key, list);
  return { allowed: true, retryAfter: 0, durable: false };
}

export async function checkRateLimit(key, limit = 60, windowMs = 60000) {
  const cfg = getPublicConfig();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (cfg.cloudEnabled && serviceKey) {
    try {
      const rpcRes = await restRequest(cfg, serviceKey, "rpc/consume_rate_limit", {
        method: "POST",
        serviceRoleKey: serviceKey,
        body: { p_key: String(key), p_limit: Number(limit), p_window_ms: Number(windowMs) }
      });
      const row = Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data;
      if (rpcRes.ok && row && typeof row.allowed === "boolean") {
        return {
          allowed: row.allowed,
          retryAfter: Number(row.retry_after || 0),
          durable: true
        };
      }
    } catch {
      return checkMemoryRateLimit(key, limit, windowMs);
    }
  }
  return checkMemoryRateLimit(key, limit, windowMs);
}

export function sendJson(res, status, body, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(body));
}
