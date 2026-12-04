import { applyConflictChoices, detectSyncConflicts, mergeProgress } from "./logic/conflict-diff.js";
import { openConflictReview } from "./ui/conflict-modal.js";

const SYNC_META_KEY = "cs_sync_meta_v1";
const AUTH_KEY = "cs_auth_session_v1";

/**
 * Read local cloud sync metadata from localStorage.
 * @returns {{ baseRevision: number, pendingSync: boolean, lastSyncedAt: string, status: string }}
 */
export function getSyncMeta() {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (raw)
      return Object.assign({ baseRevision: 0, pendingSync: false, lastSyncedAt: "", status: "local" }, JSON.parse(raw));
  } catch (e) {
    if (window.CS && window.CS.reportError) window.CS.reportError("storage:read-sync-meta", e);
  }
  return { baseRevision: 0, pendingSync: false, lastSyncedAt: "", status: "local" };
}

/**
 * Persist cloud sync metadata into localStorage.
 * @param {{ baseRevision: number, pendingSync: boolean, lastSyncedAt: string, status: string }} meta
 * @returns {void}
 */
export function saveSyncMeta(meta) {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch (e) {
    if (window.CS && window.CS.reportError) window.CS.reportError("storage:save-sync-meta", e);
    if (window.CS && window.CS.showStorageWarning)
      window.CS.showStorageWarning("Could not save cloud sync metadata to browser storage.");
  }
}

/**
 * Read the signed-in auth session from localStorage, or null in guest mode.
 * @returns {Record<string, any>|null}
 */
export function getSession() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    if (window.CS && window.CS.reportError) window.CS.reportError("storage:read-session", e);
  }
  return null;
}

/**
 * Save or clear the signed-in auth session in localStorage.
 * @param {Record<string, any>|null} sess
 * @returns {void}
 */
export function saveSession(sess) {
  try {
    if (!sess) localStorage.removeItem(AUTH_KEY);
    else localStorage.setItem(AUTH_KEY, JSON.stringify(sess));
  } catch (e) {
    if (window.CS && window.CS.reportError) window.CS.reportError("storage:save-session", e);
    if (window.CS && window.CS.showStorageWarning)
      window.CS.showStorageWarning("Could not save sign-in session to browser storage.");
  }
}

/** @type {{ cloudEnabled: boolean, supabaseUrl?: string, supabaseAnonKey?: string }|null} */
let cloudConfig = null;
/** @type {ReturnType<typeof setTimeout>|null} */
let debounceHandle = null;
let retryAttempt = 0;
/** @type {Array<(st: Record<string, any>) => void>} */
const listeners = [];

/**
 * Update the header cloud sync status pill.
 * @param {Record<string, any>} st
 * @returns {void}
 */
function updatePill(st) {
  const pill = document.getElementById("cloudSyncPill");
  if (!pill) return;
  const sess = getSession();
  const root = window.CS ? window.CS.getRootPrefix() : "";
  pill.setAttribute("href", root + "pages/account.html");
  if (!sess || !sess.access_token) {
    pill.textContent = "Local Only";
    pill.title = "Guest mode — sign in on Account page for cloud autosave";
    pill.className = "icon-btn hide-xs";
    return;
  }
  if (st.status === "auth_expired") {
    pill.textContent = "Sign in to sync";
    pill.title = "Session expired — click to sign in again";
    pill.className = "icon-btn hide-xs";
  } else if (!navigator.onLine) {
    pill.textContent = st.pendingSync ? "Offline · Queued" : "Offline";
    pill.title = "Changes saved locally and queued for cloud sync";
    pill.className = "icon-btn hide-xs";
  } else if (st.status === "saving") {
    pill.textContent = "Saving...";
    pill.title = "Syncing progress to cloud";
    pill.className = "icon-btn hide-xs";
  } else {
    pill.textContent = "Synced";
    pill.title = st.lastSyncedAt ? "Last synced: " + st.lastSyncedAt : "Cloud sync active";
    pill.className = "icon-btn hide-xs";
  }
}

function notify() {
  const st = getSyncMeta();
  updatePill(st);
  listeners.forEach(function (fn) {
    try {
      fn(st);
    } catch (e) {
      if (window.CS && window.CS.reportError) window.CS.reportError("sync:listener", e);
    }
  });
}

/**
 * Fetch cloud runtime configuration from `/api/config` when hosted over HTTP(S).
 * @returns {Promise<{ cloudEnabled: boolean, supabaseUrl?: string, supabaseAnonKey?: string }>}
 */
export function loadConfig() {
  if (cloudConfig) return Promise.resolve(cloudConfig);
  if (location.protocol === "file:") {
    cloudConfig = { cloudEnabled: false };
    return Promise.resolve(cloudConfig);
  }
  const root = window.CS ? window.CS.getRootPrefix() : "";
  return fetch(root + "api/config")
    .then(function (r) {
      if (!r.ok) return { cloudEnabled: false };
      return r.json();
    })
    .then(function (cfg) {
      cloudConfig = cfg && cfg.cloudEnabled ? cfg : { cloudEnabled: false };
      return /** @type {{ cloudEnabled: boolean, supabaseUrl?: string, supabaseAnonKey?: string }} */ (cloudConfig);
    })
    .catch(function () {
      cloudConfig = { cloudEnabled: false };
      return cloudConfig;
    });
}

/**
 * Refresh the Supabase JWT access token using the stored refresh token.
 * @returns {Promise<Record<string, any>|null>}
 */
export function refreshTokenIfNeeded() {
  const sess = getSession();
  if (!sess || !sess.refresh_token) return Promise.resolve(null);
  return loadConfig().then(function (cfg) {
    if (!cfg.cloudEnabled || !cfg.supabaseUrl || !cfg.supabaseAnonKey) return null;
    return fetch(cfg.supabaseUrl + "/auth/v1/token?grant_type=refresh_token", {
      method: "POST",
      headers: {
        apikey: cfg.supabaseAnonKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ refresh_token: sess.refresh_token })
    })
      .then(function (r) {
        if (!r.ok) return null;
        return r.json();
      })
      .then(function (next) {
        if (!next || !next.access_token) return null;
        const updated = {
          access_token: next.access_token,
          refresh_token: next.refresh_token || sess.refresh_token,
          expires_at: Date.now() + Number(next.expires_in || 3600) * 1000,
          user: next.user || sess.user
        };
        saveSession(updated);
        return updated;
      })
      .catch(function () {
        return null;
      });
  });
}

/**
 * Push local study progress to `/api/progress/sync`, resolving conflicts if 409 occurs.
 * @param {boolean} [keepalive]
 * @param {number} [conflictDepth]
 * @returns {Promise<any>}
 */
export function pushSync(keepalive, conflictDepth) {
  const sess = getSession();
  if (!sess || !sess.access_token || location.protocol === "file:") return Promise.resolve(false);
  const depth = Number(conflictDepth || 0);
  if (!navigator.onLine) {
    const m = getSyncMeta();
    m.pendingSync = true;
    m.status = "offline";
    saveSyncMeta(m);
    notify();
    return Promise.resolve(false);
  }
  return loadConfig().then(function (cfg) {
    if (!cfg.cloudEnabled) return false;
    const meta = getSyncMeta();
    meta.status = "saving";
    saveSyncMeta(meta);
    notify();
    const root = window.CS ? window.CS.getRootPrefix() : "";
    const payload = window.CS ? window.CS.getProgress() : {};
    return fetch(root + "api/progress/sync", {
      method: "PUT",
      keepalive: !!keepalive,
      headers: {
        Authorization: "Bearer " + sess.access_token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ baseRevision: meta.baseRevision || 0, payload: payload })
    })
      .then(function (r) {
        if (r.status === 401) {
          return refreshTokenIfNeeded().then(function (refreshed) {
            if (!refreshed) {
              const expired = getSyncMeta();
              expired.status = "auth_expired";
              saveSyncMeta(expired);
              notify();
              return false;
            }
            return pushSync(keepalive, depth);
          });
        }
        if (r.status === 409 && depth < 3) {
          return r.json().then(function (conflict) {
            const remotePayload = conflict && conflict.payload ? conflict.payload : {};
            const remoteRev = Number((conflict && conflict.revision) || meta.baseRevision || 0);
            const conflicts = detectSyncConflicts(payload, remotePayload);
            /** @param {Record<string, any>} resolved */
            const nextStep = function (resolved) {
              if (window.CS) window.CS.saveProgress(resolved, true);
              saveSyncMeta({
                baseRevision: remoteRev,
                pendingSync: true,
                lastSyncedAt: (conflict && conflict.updatedAt) || meta.lastSyncedAt || "",
                status: "saving"
              });
              notify();
              return pushSync(keepalive, depth + 1);
            };
            if (conflicts.length && !keepalive) {
              return openConflictReview(payload, remotePayload, conflicts, nextStep);
            }
            return nextStep(mergeProgress(payload, remotePayload));
          });
        }
        if (!r.ok) throw new Error("Sync HTTP " + r.status);
        return r.json().then(function (data) {
          retryAttempt = 0;
          if (data.merged && data.payload && window.CS) {
            window.CS.saveProgress(data.payload, true);
          }
          saveSyncMeta({
            baseRevision: Number(data.revision || 1),
            pendingSync: false,
            lastSyncedAt: data.updatedAt || new Date().toISOString(),
            status: "synced"
          });
          notify();
          return true;
        });
      })
      .catch(function (err) {
        if (window.CS && window.CS.reportError) window.CS.reportError("cloud-sync:push", err);
        const failed = getSyncMeta();
        failed.pendingSync = true;
        failed.status = "error";
        saveSyncMeta(failed);
        notify();
        const delays = [2000, 5000, 15000];
        if (retryAttempt < delays.length && !keepalive) {
          const wait = delays[retryAttempt++];
          setTimeout(function () {
            pushSync(false, 0);
          }, wait);
        }
        return false;
      });
  });
}

/**
 * Pull remote progress on startup and merge or prompt for conflicts.
 * @returns {Promise<any>}
 */
export function pullAndMergeOnStartup() {
  const sess = getSession();
  if (!sess || !sess.access_token || location.protocol === "file:" || !navigator.onLine) return Promise.resolve(false);
  return loadConfig().then(function (cfg) {
    if (!cfg.cloudEnabled) return false;
    const root = window.CS ? window.CS.getRootPrefix() : "";
    return fetch(root + "api/progress/sync", {
      headers: { Authorization: "Bearer " + sess.access_token }
    })
      .then(function (r) {
        if (r.status === 401) {
          return refreshTokenIfNeeded().then(function (refreshed) {
            if (!refreshed) {
              const m = getSyncMeta();
              m.status = "auth_expired";
              saveSyncMeta(m);
              notify();
              return false;
            }
            return pullAndMergeOnStartup();
          });
        }
        if (!r.ok) return false;
        return r.json().then(function (remote) {
          const local = window.CS ? window.CS.getProgress() : {};
          const remotePayload = remote && remote.payload ? remote.payload : null;
          /** @param {Record<string, any>} resolved */
          const finishPull = function (resolved) {
            if (window.CS) window.CS.saveProgress(resolved, true);
            saveSyncMeta({
              baseRevision: Number(remote.revision || 0),
              pendingSync: false,
              lastSyncedAt: remote.updatedAt || new Date().toISOString(),
              status: "synced"
            });
            notify();
            return pushSync(false, 0);
          };
          if (remotePayload) {
            const conflicts = detectSyncConflicts(local, remotePayload);
            if (conflicts.length) {
              return openConflictReview(local, remotePayload, conflicts, finishPull);
            }
            return finishPull(mergeProgress(local, remotePayload));
          }
          return finishPull(local);
        });
      })
      .catch(function (err) {
        if (window.CS && window.CS.reportError) window.CS.reportError("cloud-sync:pull", err);
        return false;
      });
  });
}

function scheduleSync() {
  const sess = getSession();
  if (!sess || !sess.access_token) return;
  const meta = getSyncMeta();
  meta.pendingSync = true;
  meta.status = navigator.onLine ? "saving" : "offline";
  saveSyncMeta(meta);
  notify();
  if (debounceHandle) clearTimeout(debounceHandle);
  debounceHandle = setTimeout(function () {
    pushSync(false);
  }, 1500);
}

function injectHeaderPill() {
  const actions = document.querySelector(".nav-actions");
  const themeBtn = document.getElementById("themeToggle");
  if (!actions || document.getElementById("cloudSyncPill")) return;
  const root = window.CS ? window.CS.getRootPrefix() : "";
  const pill = document.createElement("a");
  pill.id = "cloudSyncPill";
  pill.className = "icon-btn hide-xs";
  pill.setAttribute("aria-live", "polite");
  pill.href = root + "pages/account.html";
  pill.textContent = "Local Only";
  if (themeBtn) actions.insertBefore(pill, themeBtn);
  else actions.appendChild(pill);
  updatePill(getSyncMeta());
}

function initSync() {
  injectHeaderPill();
  window.addEventListener("cs:progress-saved", scheduleSync);
  window.addEventListener("online", function () {
    const meta = getSyncMeta();
    if (meta.pendingSync) pushSync(false);
    else notify();
  });
  window.addEventListener("offline", notify);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden" && getSyncMeta().pendingSync) {
      pushSync(true);
    }
  });
  window.addEventListener("pagehide", function () {
    if (getSyncMeta().pendingSync) pushSync(true);
  });
  pullAndMergeOnStartup();
}

if (typeof window !== "undefined") {
  window.CS_SYNC = {
    mergeProgress: mergeProgress,
    detectConflicts: detectSyncConflicts,
    applyConflictChoices: applyConflictChoices,
    openConflictReview: openConflictReview,
    flushSync: pushSync,
    pullAndMerge: pullAndMergeOnStartup,
    loadConfig: loadConfig,
    getSession: getSession,
    saveSession: saveSession,
    getSyncMeta: getSyncMeta,
    saveSyncMeta: saveSyncMeta,
    refreshTokenIfNeeded: refreshTokenIfNeeded,
    onStateChange: function (/** @type {(st: Record<string, any>) => void} */ fn) {
      listeners.push(fn);
    }
  };

  if (window.CSFeatures) {
    window.CSFeatures.register({
      id: "cloud-sync",
      title: "Student Cloud Autosave Pill",
      pages: ["all"],
      platforms: ["all"],
      priority: 20,
      mount: function () {
        return !!document.getElementById("cloudSyncPill");
      }
    });
    window.CSFeatures.register({
      id: "sync-conflict-review",
      title: "Sync Conflict Review Dialog (NEW-5)",
      pages: ["all"],
      platforms: ["all"],
      priority: 22,
      mount: function () {
        return typeof window.CS_SYNC.openConflictReview === "function";
      }
    });
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", initSync);
  }
}
