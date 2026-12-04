/**
 * Render the signed-in Account & Cloud Sync dashboard inside `host`.
 * @param {{ host: HTMLElement, cfg: Record<string, any>, sess: Record<string, any>, root: string, setMsg: (id: string, text: string, kind: string) => void, onSignOut: () => void }} ctx
 * @returns {void}
 */
export function renderAccountDashboard(ctx) {
  const esc = window.CS.escapeHtml;
  const { host, cfg, sess, root, setMsg, onSignOut } = ctx;
  const meta = window.CS_SYNC.getSyncMeta();
  const prog = window.CS.getProgress();
  const email = (sess.user && sess.user.email) || "";

  host.innerHTML =
    '<div class="stack-lg">' +
    '<div id="dashMsg" class="callout" hidden></div>' +
    '<div class="grid-2">' +
    '<div class="card">' +
    "<h2>Student Profile</h2>" +
    '<p class="muted" style="font-size:0.875rem">Signed in as <strong>' +
    esc(email || "Verified Student") +
    "</strong></p>" +
    '<form id="profileForm" class="stack">' +
    '<div><label for="pfName" class="muted">Full Name</label><input id="pfName" type="text" minlength="2" maxlength="80" required class="text-input" value="' +
    esc((prog.studentProfile && prog.studentProfile.name) || "") +
    '"></div>' +
    '<div class="grid-2">' +
    '<div><label for="pfBranch" class="muted">Branch</label><select id="pfBranch" class="select-input" style="width:100%">' +
    ["IT", "CSE", "CIC", "CSM", "CSE-IoT", "AI&DS"]
      .map(function (b) {
        return '<option value="' + b + '"' + (prog.selectedBranch === b ? " selected" : "") + ">" + b + "</option>";
      })
      .join("") +
    "</select></div>" +
    '<div><label for="pfSection" class="muted">Section</label><input id="pfSection" type="text" maxlength="16" class="text-input"></div>' +
    "</div>" +
    '<div><label for="pfRoll" class="muted">CBIT Roll No.</label><input id="pfRoll" type="text" pattern="[0-9A-Za-z-]{4,24}" class="text-input" value="' +
    esc((prog.studentProfile && prog.studentProfile.roll) || "") +
    '"></div>' +
    '<button type="submit" class="btn btn--primary">Save Profile</button>' +
    "</form>" +
    "</div>" +
    '<div class="card">' +
    "<h2>Cloud Autosave Status</h2>" +
    '<div class="glance-box">' +
    '<div><strong>State:</strong> <span id="syncStateLbl" class="mono">' +
    esc(meta.status) +
    "</span></div>" +
    '<div><strong>Cloud Revision:</strong> <span id="syncRevLbl" class="mono">' +
    esc(meta.baseRevision || 0) +
    "</span></div>" +
    '<div><strong>Last Synced:</strong> <span id="syncTimeLbl" class="mono">' +
    esc(meta.lastSyncedAt || "Pending") +
    "</span></div>" +
    '<div><strong>Queued Offline Edits:</strong> <span id="syncQueueLbl" class="mono">' +
    (meta.pendingSync ? "Yes" : "None") +
    "</span></div>" +
    "</div>" +
    '<div class="row-wrap">' +
    '<button type="button" id="syncNowBtn" class="btn btn--primary">Sync Now</button>' +
    '<button type="button" id="exportCloudBtn" class="btn btn--secondary">Export All My Data (JSON)</button>' +
    "</div>" +
    '<div style="border-top:1px solid var(--line);padding-top:12px" class="stack">' +
    '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="clearLocalOnSignOut"><span>Clear local browser progress on sign out (recommended on shared lab PCs)</span></label>' +
    '<button type="button" id="signOutBtn" class="btn btn--secondary">Sign Out</button>' +
    "</div>" +
    "</div>" +
    "</div>" +
    '<div class="card">' +
    "<h3>Danger Zone — Permanent Account Deletion</h3>" +
    '<p class="muted" style="font-size:0.875rem">Permanently deletes your profile, cloud progress, quiz history, and authentication record. This cannot be undone.</p>' +
    '<div class="row-wrap">' +
    '<label for="delConfirmInput" class="sr-only">Type DELETE MY ACCOUNT to confirm</label>' +
    '<input id="delConfirmInput" type="text" placeholder="Type DELETE MY ACCOUNT" class="text-input" style="max-width:280px">' +
    '<button type="button" id="deleteAccBtn" class="btn btn--secondary" style="border-color:var(--err);color:var(--err)">Delete Account Permanently</button>' +
    "</div>" +
    "</div>" +
    "</div>";

  fetch(root + "api/account/profile", {
    headers: { Authorization: "Bearer " + sess.access_token }
  })
    .then(function (r) {
      return r.ok ? r.json() : null;
    })
    .then(function (data) {
      if (data && data.profile) {
        /** @type {HTMLInputElement} */ (document.getElementById("pfName")).value = data.profile.full_name || "";
        /** @type {HTMLSelectElement} */ (document.getElementById("pfBranch")).value = data.profile.branch || "IT";
        /** @type {HTMLInputElement} */ (document.getElementById("pfSection")).value = data.profile.section || "";
        /** @type {HTMLInputElement} */ (document.getElementById("pfRoll")).value = data.profile.roll_no || "";
      }
    })
    .catch(function (err) {
      if (window.CS && window.CS.reportError) window.CS.reportError("account-profile-load", err);
    });

  window.CS_SYNC.onStateChange(function (/** @type {Record<string, any>} */ st) {
    const sLbl = document.getElementById("syncStateLbl");
    const rLbl = document.getElementById("syncRevLbl");
    const tLbl = document.getElementById("syncTimeLbl");
    const qLbl = document.getElementById("syncQueueLbl");
    if (sLbl) sLbl.textContent = st.status;
    if (rLbl) rLbl.textContent = String(st.baseRevision || 0);
    if (tLbl) tLbl.textContent = st.lastSyncedAt || "Pending";
    if (qLbl) qLbl.textContent = st.pendingSync ? "Yes" : "None";
  });

  document.getElementById("profileForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const fullName = /** @type {HTMLInputElement} */ (document.getElementById("pfName")).value.trim();
    const branch = /** @type {HTMLSelectElement} */ (document.getElementById("pfBranch")).value;
    const section = /** @type {HTMLInputElement} */ (document.getElementById("pfSection")).value.trim();
    const roll = /** @type {HTMLInputElement} */ (document.getElementById("pfRoll")).value.trim();

    const p = window.CS.getProgress();
    p.studentProfile = { name: fullName, roll: roll };
    p.selectedBranch = branch;
    window.CS.saveProgress(p);

    fetch(root + "api/account/profile", {
      method: "PATCH",
      headers: { Authorization: "Bearer " + sess.access_token, "Content-Type": "application/json" },
      body: JSON.stringify({ full_name: fullName, branch: branch, section: section || null, roll_no: roll || null })
    })
      .then(function (r) {
        return r.json().then(function (d) {
          return { ok: r.ok, d: d };
        });
      })
      .then(function (res) {
        if (!res.ok) setMsg("dashMsg", res.d.error || "Could not update profile.", "err");
        else setMsg("dashMsg", "Profile saved and synced to Student Print Header.", "ok");
      })
      .catch(function () {
        setMsg("dashMsg", "Saved locally; cloud profile update will retry when online.", "warn");
      });
  });

  document.getElementById("syncNowBtn").addEventListener("click", function () {
    window.CS_SYNC.flushSync(false).then(function (/** @type {boolean} */ ok) {
      setMsg(
        "dashMsg",
        ok ? "Cloud progress synchronized." : "Sync queued (check connection or sign in).",
        ok ? "ok" : "warn"
      );
    });
  });

  document.getElementById("exportCloudBtn").addEventListener("click", function () {
    fetch(root + "api/account/export", {
      headers: { Authorization: "Bearer " + sess.access_token }
    })
      .then(function (r) {
        if (!r.ok) throw new Error();
        return r.blob();
      })
      .then(function (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "chaitanya-saraswati-account-export.json";
        a.click();
        URL.revokeObjectURL(url);
        window.CS.toast("Downloaded full cloud export");
      })
      .catch(function () {
        setMsg("dashMsg", "Could not download cloud export.", "err");
      });
  });

  document.getElementById("signOutBtn").addEventListener("click", function () {
    const clearLocal = /** @type {HTMLInputElement} */ (document.getElementById("clearLocalOnSignOut")).checked;
    fetch(cfg.supabaseUrl + "/auth/v1/logout", {
      method: "POST",
      headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + sess.access_token }
    })
      .catch(function (err) {
        if (window.CS && window.CS.reportError) window.CS.reportError("account-logout", err);
      })
      .finally(function () {
        window.CS_SYNC.saveSession(null);
        window.CS_SYNC.saveSyncMeta({ baseRevision: 0, pendingSync: false, lastSyncedAt: "", status: "local" });
        if (clearLocal) localStorage.removeItem(window.CS.STORAGE_KEY);
        onSignOut();
      });
  });

  document.getElementById("deleteAccBtn").addEventListener("click", function () {
    const txt = /** @type {HTMLInputElement} */ (document.getElementById("delConfirmInput")).value.trim();
    if (txt !== "DELETE MY ACCOUNT") {
      setMsg("dashMsg", "Type DELETE MY ACCOUNT exactly to confirm permanent deletion.", "err");
      return;
    }
    fetch(root + "api/account/delete", {
      method: "POST",
      headers: { Authorization: "Bearer " + sess.access_token, "Content-Type": "application/json" },
      body: JSON.stringify({ confirmText: txt })
    })
      .then(function (r) {
        return r.json().then(function (d) {
          return { ok: r.ok, d: d };
        });
      })
      .then(function (res) {
        if (!res.ok) {
          setMsg("dashMsg", res.d.error || "Account deletion failed.", "err");
          return;
        }
        window.CS_SYNC.saveSession(null);
        window.CS_SYNC.saveSyncMeta({ baseRevision: 0, pendingSync: false, lastSyncedAt: "", status: "local" });
        localStorage.removeItem(window.CS.STORAGE_KEY);
        onSignOut();
        setMsg("authFeedback", "Your account and all cloud progress have been permanently deleted.", "ok");
      })
      .catch(function () {
        setMsg("dashMsg", "Network error during account deletion.", "err");
      });
  });
}
