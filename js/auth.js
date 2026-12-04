(function () {
  function scorePassword(pw) {
    let score = 0;
    if (pw.length >= 10) score++;
    if (pw.length >= 14) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    if (score <= 1) return { label: "Weak (min 10 chars required)", cls: "badge--err" };
    if (score <= 3) return { label: "Moderate", cls: "badge--warn" };
    return { label: "Strong", cls: "badge--ok" };
  }

  function parseRecoveryHash() {
    const hash = location.hash || "";
    if (!hash || hash.indexOf("access_token=") === -1) return null;
    const params = new URLSearchParams(hash.slice(1));
    const access = params.get("access_token");
    const refresh = params.get("refresh_token");
    const type = params.get("type");
    if (history.replaceState) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    if (!access) return null;
    return { access_token: access, refresh_token: refresh || "", type: type || "" };
  }

  function initAccountPage() {
    const host = document.getElementById("accountHost");
    if (!host || !window.CS_SYNC) return;
    const esc = window.CS.escapeHtml;
    const root = window.CS.getRootPrefix();
    const recovery = parseRecoveryHash();

    if (recovery && recovery.access_token) {
      window.CS_SYNC.saveSession({
        access_token: recovery.access_token,
        refresh_token: recovery.refresh_token,
        expires_at: Date.now() + 3600000,
        user: {}
      });
    }

    function setMsg(id, text, kind) {
      const el = document.getElementById(id);
      if (!el) return;
      el.hidden = !text;
      el.className = "callout " + (kind === "err" ? "callout--err" : kind === "ok" ? "callout--ok" : "callout--warn");
      el.textContent = text;
    }

    window.CS_SYNC.loadConfig().then(function (cfg) {
      if (!cfg.cloudEnabled) {
        host.innerHTML =
          '<div class="card">' +
          "<h2>100% Offline Local Mode Active</h2>" +
          '<p class="muted measure">Cloud sync is currently unavailable (you are viewing over <code>file://</code> or Supabase environment variables are not configured on this host). All unit completions, notes, flashcards, quiz attempts, and Pomodoro minutes are safely stored locally in your browser.</p>' +
          '<div class="row-wrap">' +
          '<a class="btn btn--primary" href="' +
          root +
          'pages/progress.html">Open Progress &amp; CS1 Sync Code</a>' +
          '<a class="btn btn--secondary" href="' +
          root +
          'index.html#courses">Browse Courses</a>' +
          "</div>" +
          "</div>";
        return;
      }

      if (recovery && recovery.type === "recovery") {
        renderPasswordReset(cfg);
        return;
      }

      const sess = window.CS_SYNC.getSession();
      if (sess && sess.access_token) {
        renderDashboard(cfg, sess);
      } else {
        renderAuthForms(cfg);
      }
    });

    function renderPasswordReset(cfg) {
      host.innerHTML =
        '<div class="card" style="max-width:520px">' +
        "<h2>Set New Password</h2>" +
        '<div id="resetMsg" class="callout" hidden></div>' +
        '<form id="resetPwForm" class="stack">' +
        '<div><label for="newPwInput" class="muted">New Password (min 10 characters)</label><input id="newPwInput" type="password" minlength="10" required class="text-input"></div>' +
        '<button type="submit" class="btn btn--primary">Update Password</button>' +
        "</form>" +
        "</div>";
      document.getElementById("resetPwForm").addEventListener("submit", function (e) {
        e.preventDefault();
        const pwEl = /** @type {HTMLInputElement} */ (document.getElementById("newPwInput"));
        const pw = pwEl.value;
        const sess = window.CS_SYNC.getSession();
        fetch(cfg.supabaseUrl + "/auth/v1/user", {
          method: "PUT",
          headers: {
            apikey: cfg.supabaseAnonKey,
            Authorization: "Bearer " + sess.access_token,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ password: pw })
        })
          .then(function (r) {
            return r.json().then(function (d) {
              return { ok: r.ok, d: d };
            });
          })
          .then(function (res) {
            if (!res.ok) {
              setMsg("resetMsg", res.d.msg || res.d.error_description || "Unable to update password.", "err");
              return;
            }
            setMsg("resetMsg", "Password updated. Loading your account dashboard...", "ok");
            setTimeout(function () {
              renderDashboard(cfg, window.CS_SYNC.getSession());
            }, 800);
          });
      });
    }

    function renderAuthForms(cfg) {
      let mode = "signin";
      function draw() {
        host.innerHTML =
          '<div class="card" style="max-width:580px">' +
          '<div class="tabs" role="tablist" aria-label="Account authentication">' +
          '<button type="button" class="tab-btn" id="tabSignIn" aria-selected="' +
          (mode === "signin" ? "true" : "false") +
          '">Sign In</button>' +
          '<button type="button" class="tab-btn" id="tabSignUp" aria-selected="' +
          (mode === "signup" ? "true" : "false") +
          '">Create Account</button>' +
          "</div>" +
          '<div id="authFeedback" class="callout" hidden></div>' +
          (mode === "signin"
            ? '<form id="signInForm" class="stack">' +
              '<div><label for="siEmail" class="muted">Email</label><input id="siEmail" type="email" required autocomplete="email" class="text-input"></div>' +
              "<div>" +
              '<label for="siPass" class="muted">Password</label>' +
              '<div class="row-wrap"><input id="siPass" type="password" minlength="10" required autocomplete="current-password" class="text-input" style="flex:1"><button type="button" id="toggleSiPw" class="btn btn--sm btn--secondary">Show</button></div>' +
              "</div>" +
              '<div class="row-wrap">' +
              '<button type="submit" class="btn btn--primary">Sign In &amp; Sync Progress</button>' +
              '<button type="button" id="forgotPwBtn" class="btn btn--secondary">Forgot Password?</button>' +
              '<button type="button" id="resendVerBtn" class="btn btn--sm btn--secondary">Resend Verification</button>' +
              "</div>" +
              "</form>"
            : '<form id="signUpForm" class="stack">' +
              '<div><label for="suName" class="muted">Full Name</label><input id="suName" type="text" minlength="2" maxlength="80" required class="text-input" placeholder="e.g. Ananya Sharma"></div>' +
              '<div class="grid-2">' +
              '<div><label for="suBranch" class="muted">Branch</label><select id="suBranch" class="select-input" style="width:100%"><option value="IT">IT</option><option value="CSE">CSE</option><option value="CIC">CIC</option><option value="CSM">CSM</option><option value="CSE-IoT">CSE-IoT</option><option value="AI&DS">AI&amp;DS</option></select></div>' +
              '<div><label for="suSection" class="muted">Section (Optional)</label><input id="suSection" type="text" maxlength="16" class="text-input" placeholder="e.g. IT-1"></div>' +
              "</div>" +
              '<div><label for="suRoll" class="muted">CBIT Roll No. (Optional)</label><input id="suRoll" type="text" pattern="[0-9A-Za-z-]{4,24}" class="text-input" placeholder="e.g. 160126737001"></div>' +
              '<div><label for="suEmail" class="muted">Email</label><input id="suEmail" type="email" required autocomplete="email" class="text-input"></div>' +
              "<div>" +
              '<label for="suPass" class="muted">Password (min 10 characters)</label>' +
              '<div class="row-wrap"><input id="suPass" type="password" minlength="10" required autocomplete="new-password" class="text-input" style="flex:1"><button type="button" id="toggleSuPw" class="btn btn--sm btn--secondary">Show</button></div>' +
              '<div style="margin-top:6px"><span id="pwStrengthBadge" class="badge badge--neutral">Enter password</span></div>' +
              "</div>" +
              '<button type="submit" class="btn btn--primary">Create Student Account</button>' +
              "</form>") +
          "</div>";

        document.getElementById("tabSignIn").addEventListener("click", function () {
          mode = "signin";
          draw();
        });
        document.getElementById("tabSignUp").addEventListener("click", function () {
          mode = "signup";
          draw();
        });

        if (mode === "signin") {
          const pwInp = /** @type {HTMLInputElement} */ (document.getElementById("siPass"));
          const tgl = document.getElementById("toggleSiPw");
          tgl.addEventListener("click", function () {
            const vis = pwInp.type === "text";
            pwInp.type = vis ? "password" : "text";
            tgl.textContent = vis ? "Show" : "Hide";
          });

          document.getElementById("signInForm").addEventListener("submit", function (e) {
            e.preventDefault();
            const email = /** @type {HTMLInputElement} */ (document.getElementById("siEmail")).value.trim();
            const password = pwInp.value;
            setMsg("authFeedback", "Signing in...", "warn");
            fetch(cfg.supabaseUrl + "/auth/v1/token?grant_type=password", {
              method: "POST",
              headers: { apikey: cfg.supabaseAnonKey, "Content-Type": "application/json" },
              body: JSON.stringify({ email: email, password: password })
            })
              .then(function (r) {
                return r.json().then(function (d) {
                  return { ok: r.ok, d: d };
                });
              })
              .then(function (res) {
                if (!res.ok || !res.d.access_token) {
                  setMsg(
                    "authFeedback",
                    res.d.error_description || res.d.msg || "Sign in failed. Verify your email or password.",
                    "err"
                  );
                  return;
                }
                const session = {
                  access_token: res.d.access_token,
                  refresh_token: res.d.refresh_token,
                  expires_at: Date.now() + Number(res.d.expires_in || 3600) * 1000,
                  user: res.d.user || { email: email }
                };
                window.CS_SYNC.saveSession(session);
                window.CS_SYNC.pullAndMerge().then(function () {
                  renderDashboard(cfg, session);
                });
              })
              .catch(function () {
                setMsg("authFeedback", "Network error while signing in.", "err");
              });
          });

          document.getElementById("forgotPwBtn").addEventListener("click", function () {
            const email = /** @type {HTMLInputElement} */ (document.getElementById("siEmail")).value.trim();
            if (!email) {
              setMsg("authFeedback", "Enter your email address first, then click Forgot Password.", "warn");
              return;
            }
            fetch(cfg.supabaseUrl + "/auth/v1/recover", {
              method: "POST",
              headers: { apikey: cfg.supabaseAnonKey, "Content-Type": "application/json" },
              body: JSON.stringify({ email: email })
            })
              .then(function (r) {
                if (!r.ok) throw new Error();
                setMsg("authFeedback", "Password reset email sent to " + email + ". Check your inbox.", "ok");
              })
              .catch(function () {
                setMsg("authFeedback", "Could not send password reset email.", "err");
              });
          });

          document.getElementById("resendVerBtn").addEventListener("click", function () {
            const email = /** @type {HTMLInputElement} */ (document.getElementById("siEmail")).value.trim();
            if (!email) {
              setMsg("authFeedback", "Enter your email address first to resend verification.", "warn");
              return;
            }
            fetch(cfg.supabaseUrl + "/auth/v1/resend", {
              method: "POST",
              headers: { apikey: cfg.supabaseAnonKey, "Content-Type": "application/json" },
              body: JSON.stringify({ type: "signup", email: email })
            })
              .then(function (r) {
                if (!r.ok) throw new Error();
                setMsg("authFeedback", "Verification link resent to " + email + ".", "ok");
              })
              .catch(function () {
                setMsg("authFeedback", "Unable to resend verification right now.", "err");
              });
          });
        } else {
          const pwInp = /** @type {HTMLInputElement} */ (document.getElementById("suPass"));
          const strBadge = document.getElementById("pwStrengthBadge");
          const tgl = document.getElementById("toggleSuPw");
          tgl.addEventListener("click", function () {
            const vis = pwInp.type === "text";
            pwInp.type = vis ? "password" : "text";
            tgl.textContent = vis ? "Show" : "Hide";
          });
          pwInp.addEventListener("input", function () {
            const s = scorePassword(pwInp.value);
            strBadge.className = "badge " + s.cls;
            strBadge.textContent = s.label;
          });

          document.getElementById("signUpForm").addEventListener("submit", function (e) {
            e.preventDefault();
            const fullName = /** @type {HTMLInputElement} */ (document.getElementById("suName")).value.trim();
            const branch = /** @type {HTMLSelectElement} */ (document.getElementById("suBranch")).value;
            const section = /** @type {HTMLInputElement} */ (document.getElementById("suSection")).value.trim();
            const roll = /** @type {HTMLInputElement} */ (document.getElementById("suRoll")).value.trim();
            const email = /** @type {HTMLInputElement} */ (document.getElementById("suEmail")).value.trim();
            const password = pwInp.value;

            setMsg("authFeedback", "Creating account...", "warn");
            fetch(cfg.supabaseUrl + "/auth/v1/signup", {
              method: "POST",
              headers: { apikey: cfg.supabaseAnonKey, "Content-Type": "application/json" },
              body: JSON.stringify({
                email: email,
                password: password,
                data: { full_name: fullName, branch: branch, section: section, roll_no: roll }
              })
            })
              .then(function (r) {
                return r.json().then(function (d) {
                  return { ok: r.ok, d: d };
                });
              })
              .then(function (res) {
                if (!res.ok) {
                  setMsg("authFeedback", res.d.msg || res.d.error_description || "Account creation failed.", "err");
                  return;
                }
                const p = window.CS.getProgress();
                p.selectedBranch = branch;
                p.studentProfile = { name: fullName, roll: roll };
                window.CS.saveProgress(p);

                if (res.d.access_token) {
                  const session = {
                    access_token: res.d.access_token,
                    refresh_token: res.d.refresh_token,
                    expires_at: Date.now() + Number(res.d.expires_in || 3600) * 1000,
                    user: res.d.user || { email: email }
                  };
                  window.CS_SYNC.saveSession(session);
                  fetch(root + "api/account/profile", {
                    method: "PATCH",
                    headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
                    body: JSON.stringify({
                      full_name: fullName,
                      roll_no: roll || null,
                      branch: branch,
                      section: section || null
                    })
                  }).finally(function () {
                    window.CS_SYNC.pullAndMerge().then(function () {
                      renderDashboard(cfg, session);
                    });
                  });
                } else {
                  setMsg(
                    "authFeedback",
                    "Account created! Check your inbox (" + email + ") for the verification link, then sign in.",
                    "ok"
                  );
                }
              })
              .catch(function () {
                setMsg("authFeedback", "Network error creating account.", "err");
              });
          });
        }
      }
      draw();
    }

    function renderDashboard(cfg, sess) {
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

      window.CS_SYNC.onStateChange(function (st) {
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
        window.CS_SYNC.flushSync(false).then(function (ok) {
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
            renderAuthForms(cfg);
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
            renderAuthForms(cfg);
            setMsg("authFeedback", "Your account and all cloud progress have been permanently deleted.", "ok");
          })
          .catch(function () {
            setMsg("dashMsg", "Network error during account deletion.", "err");
          });
      });
    }
  }

  document.addEventListener("DOMContentLoaded", initAccountPage);
})();
