(function () {
  const SYNC_META_KEY = "cs_sync_meta_v1";
  const AUTH_KEY = "cs_auth_session_v1";

  function getSyncMeta() {
    try {
      const raw = localStorage.getItem(SYNC_META_KEY);
      if (raw) return Object.assign({ baseRevision: 0, pendingSync: false, lastSyncedAt: "", status: "local" }, JSON.parse(raw));
    } catch (e) {
      if (window.CS && window.CS.reportError) window.CS.reportError("storage:read-sync-meta", e);
    }
    return { baseRevision: 0, pendingSync: false, lastSyncedAt: "", status: "local" };
  }

  function saveSyncMeta(meta) {
    try {
      localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
    } catch (e) {
      if (window.CS && window.CS.reportError) window.CS.reportError("storage:save-sync-meta", e);
      if (window.CS && window.CS.showStorageWarning) window.CS.showStorageWarning("Could not save cloud sync metadata to browser storage.");
    }
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(AUTH_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {
      if (window.CS && window.CS.reportError) window.CS.reportError("storage:read-session", e);
    }
    return null;
  }

  function saveSession(sess) {
    try {
      if (!sess) localStorage.removeItem(AUTH_KEY);
      else localStorage.setItem(AUTH_KEY, JSON.stringify(sess));
    } catch (e) {
      if (window.CS && window.CS.reportError) window.CS.reportError("storage:save-session", e);
      if (window.CS && window.CS.showStorageWarning) window.CS.showStorageWarning("Could not save sign-in session to browser storage.");
    }
  }

  function mergeTimestampMaps(a, b) {
    const out = Object.assign({}, a || {});
    const src = b || {};
    Object.keys(src).forEach(function (k) {
      if (!out[k]) {
        out[k] = src[k];
        return;
      }
      const ta = typeof out[k] === "string" ? out[k] : ((out[k] && (out[k].ts || out[k].date)) || "");
      const tb = typeof src[k] === "string" ? src[k] : ((src[k] && (src[k].ts || src[k].date)) || "");
      if (String(tb) > String(ta)) out[k] = src[k];
    });
    return out;
  }

  function dedupAttempts(listA, listB, cap) {
    const map = {};
    (listA || []).concat(listB || []).forEach(function (it) {
      if (!it || typeof it !== "object") return;
      const key = [it.date || "", it.course || "", it.score != null ? it.score : "", it.total != null ? it.total : ""].join("|");
      if (!map[key]) map[key] = it;
    });
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (x, y) { return String(y.date || "").localeCompare(String(x.date || "")); })
      .slice(0, cap);
  }

  function computeStreaks(dailyLog) {
    const days = Object.keys(dailyLog || {}).filter(function (d) { return (dailyLog[d] || 0) > 0; }).sort();
    if (!days.length) return { current: 0, longest: 0, lastDate: "" };
    let longest = 1;
    let run = 1;
    for (let i = 1; i < days.length; i++) {
      const prev = Date.parse(days[i - 1] + "T00:00:00Z");
      const cur = Date.parse(days[i] + "T00:00:00Z");
      if (Math.round((cur - prev) / 86400000) === 1) {
        run++;
        if (run > longest) longest = run;
      } else {
        run = 1;
      }
    }
    return { current: run, longest: longest, lastDate: days[days.length - 1] };
  }

  function mergeProgress(localRaw, remoteRaw) {
    const l = Object.assign({
      completedUnits: {}, completedExperiments: {}, readMaterials: {},
      quizAttempts: [], revisionAttempts: [], selectedBranch: "IT",
      notes: {}, bookmarks: {}, flashcards: {}, flaggedMcqs: {}, pyqStatus: {},
      pomodoro: { totalMinutes: 0, byCourse: {}, sessions: [] },
      streak: { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} },
      recentHistory: [], examDates: {}, studyPlan: { days: 7, created: "", items: [] },
      studentProfile: { name: "", roll: "" }, mistakeVault: {}, daily5: {}, lastBackupAt: ""
    }, localRaw || {});
    const r = Object.assign({
      completedUnits: {}, completedExperiments: {}, readMaterials: {},
      quizAttempts: [], revisionAttempts: [], selectedBranch: "IT",
      notes: {}, bookmarks: {}, flashcards: {}, flaggedMcqs: {}, pyqStatus: {},
      pomodoro: { totalMinutes: 0, byCourse: {}, sessions: [] },
      streak: { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} },
      recentHistory: [], examDates: {}, studyPlan: { days: 7, created: "", items: [] },
      studentProfile: { name: "", roll: "" }, mistakeVault: {}, daily5: {}, lastBackupAt: ""
    }, remoteRaw || {});

    const mergedNotes = Object.assign({}, r.notes || {});
    Object.keys(l.notes || {}).forEach(function (k) {
      const lv = String(l.notes[k] || "").trim();
      const rv = String(mergedNotes[k] || "").trim();
      if (!lv) return;
      if (!rv || lv === rv) mergedNotes[k] = l.notes[k];
      else if (lv.indexOf(rv) !== -1) mergedNotes[k] = lv;
      else if (rv.indexOf(lv) !== -1) mergedNotes[k] = rv;
      else {
        const stamp = new Date().toISOString().slice(0, 10);
        mergedNotes[k] = lv + "\n\n--- Synced Note (" + stamp + ") ---\n" + rv;
      }
    });

    const mergedCards = Object.assign({}, r.flashcards || {});
    Object.keys(l.flashcards || {}).forEach(function (k) {
      const lv = l.flashcards[k];
      const rv = mergedCards[k];
      if (!rv) {
        mergedCards[k] = lv;
      } else {
        mergedCards[k] = {
          box: Math.max(Number(lv.box || 1), Number(rv.box || 1)),
          due: Math.max(Number(lv.due || lv.nextReview || 0), Number(rv.due || rv.nextReview || 0))
        };
      }
    });

    const pomoMap = {};
    ((l.pomodoro && l.pomodoro.sessions) || []).concat((r.pomodoro && r.pomodoro.sessions) || []).forEach(function (s) {
      if (!s || typeof s !== "object") return;
      const key = [s.date || "", s.course || "", s.minutes || 0].join("|");
      if (!pomoMap[key]) pomoMap[key] = s;
    });
    const sessions = Object.keys(pomoMap).map(function (k) { return pomoMap[k]; })
      .sort(function (a, b) { return String(b.date || "").localeCompare(String(a.date || "")); })
      .slice(0, 50);
    const byCourse = {};
    let totalMinutes = 0;
    sessions.forEach(function (s) {
      const mins = Number(s.minutes || 0);
      if (mins > 0 && s.course) {
        byCourse[s.course] = (byCourse[s.course] || 0) + mins;
        totalMinutes += mins;
      }
    });

    const dailyLog = Object.assign({}, (r.streak && r.streak.dailyLog) || {});
    Object.keys((l.streak && l.streak.dailyLog) || {}).forEach(function (day) {
      dailyLog[day] = Math.max(Number(dailyLog[day] || 0), Number(l.streak.dailyLog[day] || 0));
    });
    const sc = computeStreaks(dailyLog);

    const histMap = {};
    (l.recentHistory || []).concat(r.recentHistory || []).forEach(function (h) {
      if (!h || !h.code) return;
      if (!histMap[h.code] || String(h.ts || "") > String(histMap[h.code].ts || "")) histMap[h.code] = h;
    });
    const recentHistory = Object.keys(histMap).map(function (k) { return histMap[k]; })
      .sort(function (a, b) { return String(b.ts || "").localeCompare(String(a.ts || "")); })
      .slice(0, 5);

    return {
      schemaVersion: 3,
      completedUnits: mergeTimestampMaps(r.completedUnits, l.completedUnits),
      completedExperiments: mergeTimestampMaps(r.completedExperiments, l.completedExperiments),
      readMaterials: mergeTimestampMaps(r.readMaterials, l.readMaterials),
      quizAttempts: dedupAttempts(l.quizAttempts, r.quizAttempts, 100),
      revisionAttempts: dedupAttempts(l.revisionAttempts, r.revisionAttempts, 50),
      selectedBranch: l.selectedBranch || r.selectedBranch || "IT",
      notes: mergedNotes,
      bookmarks: mergeTimestampMaps(r.bookmarks, l.bookmarks),
      flashcards: mergedCards,
      flaggedMcqs: mergeTimestampMaps(r.flaggedMcqs, l.flaggedMcqs),
      pyqStatus: mergeTimestampMaps(r.pyqStatus, l.pyqStatus),
      pomodoro: {
        totalMinutes: Math.max(totalMinutes, Number((l.pomodoro && l.pomodoro.totalMinutes) || 0), Number((r.pomodoro && r.pomodoro.totalMinutes) || 0)),
        byCourse: byCourse,
        sessions: sessions
      },
      streak: {
        current: Math.max(sc.current, Number((l.streak && l.streak.current) || 0), Number((r.streak && r.streak.current) || 0)),
        longest: Math.max(sc.longest, Number((l.streak && l.streak.longest) || 0), Number((r.streak && r.streak.longest) || 0)),
        lastDate: sc.lastDate || (l.streak && l.streak.lastDate) || (r.streak && r.streak.lastDate) || "",
        dailyGoal: Number((l.streak && l.streak.dailyGoal) || (r.streak && r.streak.dailyGoal) || 2),
        dailyLog: dailyLog
      },
      recentHistory: recentHistory,
      examDates: Object.assign({}, r.examDates || {}, l.examDates || {}),
      studyPlan: (l.studyPlan && l.studyPlan.items && l.studyPlan.items.length) ? l.studyPlan : r.studyPlan,
      studentProfile: {
        name: (l.studentProfile && l.studentProfile.name) || (r.studentProfile && r.studentProfile.name) || "",
        roll: (l.studentProfile && l.studentProfile.roll) || (r.studentProfile && r.studentProfile.roll) || ""
      },
      mistakeVault: mergeTimestampMaps(r.mistakeVault, l.mistakeVault),
      daily5: Object.assign({}, r.daily5 || {}, l.daily5 || {}),
      lastBackupAt: String(l.lastBackupAt || "") > String(r.lastBackupAt || "") ? l.lastBackupAt : r.lastBackupAt
    };
  }

  let cloudConfig = null;
  let debounceHandle = null;
  let retryAttempt = 0;
  const listeners = [];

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

  function detectSyncConflicts(localRaw, remoteRaw) {
    const l = localRaw || {};
    const r = remoteRaw || {};
    const conflicts = [];

    const lNotes = l.notes || {};
    const rNotes = r.notes || {};
    Object.keys(rNotes).forEach(function (k) {
      const lv = String(lNotes[k] || "").trim();
      const rv = String(rNotes[k] || "").trim();
      if (lv && rv && lv !== rv && lv.indexOf(rv) === -1 && rv.indexOf(lv) === -1) {
        conflicts.push({
          id: "note:" + k,
          kind: "note",
          fieldKey: k,
          label: "Unit Notes (" + k + ")",
          localVal: lv,
          cloudVal: rv,
          canKeepBoth: true
        });
      }
    });

    if (l.selectedBranch && r.selectedBranch && l.selectedBranch !== r.selectedBranch) {
      conflicts.push({
        id: "selectedBranch",
        kind: "selectedBranch",
        fieldKey: "selectedBranch",
        label: "Selected Branch",
        localVal: l.selectedBranch,
        cloudVal: r.selectedBranch,
        canKeepBoth: false
      });
    }

    const lp = l.studentProfile || {};
    const rp = r.studentProfile || {};
    if ((lp.name && rp.name && lp.name !== rp.name) || (lp.roll && rp.roll && lp.roll !== rp.roll)) {
      conflicts.push({
        id: "studentProfile",
        kind: "studentProfile",
        fieldKey: "studentProfile",
        label: "Student Profile (Name / Roll No.)",
        localVal: (lp.name || "—") + " · " + (lp.roll || "—"),
        cloudVal: (rp.name || "—") + " · " + (rp.roll || "—"),
        canKeepBoth: false
      });
    }

    const lDates = l.examDates || {};
    const rDates = r.examDates || {};
    Object.keys(rDates).forEach(function (code) {
      if (lDates[code] && rDates[code] && lDates[code] !== rDates[code]) {
        conflicts.push({
          id: "examDate:" + code,
          kind: "examDate",
          fieldKey: code,
          label: "Exam Countdown (" + code + ")",
          localVal: lDates[code],
          cloudVal: rDates[code],
          canKeepBoth: false
        });
      }
    });

    return conflicts;
  }

  function applyConflictChoices(localRaw, remoteRaw, choices) {
    const merged = mergeProgress(localRaw, remoteRaw);
    const l = localRaw || {};
    const r = remoteRaw || {};
    const pickMap = choices || {};

    Object.keys(pickMap).forEach(function (id) {
      const choice = pickMap[id];
      if (id.indexOf("note:") === 0) {
        const key = id.slice(5);
        const lv = (l.notes && l.notes[key]) || "";
        const rv = (r.notes && r.notes[key]) || "";
        if (choice === "local") merged.notes[key] = lv;
        else if (choice === "cloud") merged.notes[key] = rv;
        else if (choice === "both") {
          const stamp = new Date().toISOString().slice(0, 10);
          merged.notes[key] = String(lv).trim() + "\n\n--- Cloud Note (" + stamp + ") ---\n" + String(rv).trim();
        }
      } else if (id === "selectedBranch") {
        merged.selectedBranch = choice === "cloud" ? (r.selectedBranch || merged.selectedBranch) : (l.selectedBranch || merged.selectedBranch);
      } else if (id === "studentProfile") {
        const src = choice === "cloud" ? (r.studentProfile || {}) : (l.studentProfile || {});
        merged.studentProfile = { name: src.name || "", roll: src.roll || "" };
      } else if (id.indexOf("examDate:") === 0) {
        const c = id.slice(9);
        if (!merged.examDates) merged.examDates = {};
        merged.examDates[c] = choice === "cloud" ? (r.examDates && r.examDates[c]) : (l.examDates && l.examDates[c]);
      }
    });
    return merged;
  }

  function openConflictReview(localRaw, remoteRaw, conflicts, onResolved) {
    const list = Array.isArray(conflicts) && conflicts.length ? conflicts : detectSyncConflicts(localRaw, remoteRaw);
    if (!list.length || typeof document === "undefined") {
      const mergedFallback = mergeProgress(localRaw, remoteRaw);
      if (typeof onResolved === "function") onResolved(mergedFallback);
      return Promise.resolve(mergedFallback);
    }

    return new Promise(function (resolve) {
      const esc = window.CS ? window.CS.escapeHtml : function (s) { return String(s || ""); };
      let modal = document.getElementById("csConflictModal");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "csConflictModal";
        modal.className = "modal-backdrop no-print";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-labelledby", "csConflictTitle");
        document.body.appendChild(modal);
      }

      const prevFocus = document.activeElement;
      const itemsHtml = list.map(function (c, idx) {
        const name = "cs_conflict_" + idx;
        return '<div class="card" style="padding:14px">' +
          '<strong>' + esc(c.label) + '</strong>' +
          '<div class="grid-2" style="gap:10px">' +
            '<div class="glance-box"><strong>This device</strong><p class="muted" style="font-size:0.875rem;margin-top:4px">' + esc(c.localVal) + '</p></div>' +
            '<div class="glance-box"><strong>Cloud</strong><p class="muted" style="font-size:0.875rem;margin-top:4px">' + esc(c.cloudVal) + '</p></div>' +
          '</div>' +
          '<div class="row-wrap" role="radiogroup" aria-label="Resolution for ' + esc(c.label) + '">' +
            '<label class="btn btn--sm btn--secondary"><input type="radio" name="' + esc(name) + '" value="local" checked> Keep this device</label>' +
            '<label class="btn btn--sm btn--secondary"><input type="radio" name="' + esc(name) + '" value="cloud"> Keep cloud</label>' +
            (c.canKeepBoth ? '<label class="btn btn--sm btn--secondary"><input type="radio" name="' + esc(name) + '" value="both"> Keep both</label>' : '') +
          '</div>' +
        '</div>';
      }).join("");

      modal.innerHTML =
        '<div class="modal-dialog">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px">' +
            '<h2 id="csConflictTitle" style="font-size:1.25rem">Review sync changes</h2>' +
            '<button type="button" id="csConflictCloseBtn" class="btn btn--sm btn--secondary" aria-label="Cancel sync conflict review">Esc</button>' +
          '</div>' +
          '<p class="muted" style="font-size:0.9375rem">Another device updated the same items while offline. Choose which version to keep before saving.</p>' +
          '<div class="stack" id="csConflictList">' + itemsHtml + '</div>' +
          '<div class="row-wrap" style="justify-content:flex-end">' +
            '<button type="button" id="csConflictCancelBtn" class="btn btn--secondary">Keep Merged Defaults</button>' +
            '<button type="button" id="csConflictApplyBtn" class="btn btn--primary">Apply Choices &amp; Save</button>' +
          '</div>' +
        '</div>';

      function finish(resolvedPayload) {
        modal.classList.remove("open");
        document.removeEventListener("keydown", onKey);
        if (prevFocus && typeof prevFocus.focus === "function") prevFocus.focus();
        if (typeof onResolved === "function") onResolved(resolvedPayload);
        resolve(resolvedPayload);
      }

      function onKey(e) {
        if (!modal.classList.contains("open")) return;
        if (e.key === "Escape") {
          e.preventDefault();
          finish(mergeProgress(localRaw, remoteRaw));
          return;
        }
        if (e.key === "Tab") {
          const focusables = Array.from(modal.querySelectorAll('button, input, [tabindex]:not([tabindex="-1"])')).filter(function (el) {
            return !el.disabled && el.offsetParent !== null;
          });
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }

      document.addEventListener("keydown", onKey);
      modal.classList.add("open");

      document.getElementById("csConflictCloseBtn").addEventListener("click", function () {
        finish(mergeProgress(localRaw, remoteRaw));
      });
      document.getElementById("csConflictCancelBtn").addEventListener("click", function () {
        finish(mergeProgress(localRaw, remoteRaw));
      });
      document.getElementById("csConflictApplyBtn").addEventListener("click", function () {
        const choices = {};
        list.forEach(function (c, idx) {
          const sel = modal.querySelector('input[name="cs_conflict_' + idx + '"]:checked');
          choices[c.id] = sel ? sel.value : "local";
        });
        finish(applyConflictChoices(localRaw, remoteRaw, choices));
      });
      setTimeout(function () {
        const applyBtn = document.getElementById("csConflictApplyBtn");
        if (applyBtn) applyBtn.focus();
      }, 20);
    });
  }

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
      pill.title = st.lastSyncedAt ? ("Last synced: " + st.lastSyncedAt) : "Cloud sync active";
      pill.className = "icon-btn hide-xs";
    }
  }

  function loadConfig() {
    if (cloudConfig) return Promise.resolve(cloudConfig);
    if (location.protocol === "file:") {
      cloudConfig = { cloudEnabled: false };
      return Promise.resolve(cloudConfig);
    }
    const root = window.CS ? window.CS.getRootPrefix() : "";
    return fetch(root + "api/config").then(function (r) {
      if (!r.ok) return { cloudEnabled: false };
      return r.json();
    }).then(function (cfg) {
      cloudConfig = cfg && cfg.cloudEnabled ? cfg : { cloudEnabled: false };
      return cloudConfig;
    }).catch(function () {
      cloudConfig = { cloudEnabled: false };
      return cloudConfig;
    });
  }

  function refreshTokenIfNeeded() {
    const sess = getSession();
    if (!sess || !sess.refresh_token) return Promise.resolve(null);
    return loadConfig().then(function (cfg) {
      if (!cfg.cloudEnabled) return null;
      return fetch(cfg.supabaseUrl + "/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        headers: {
          apikey: cfg.supabaseAnonKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ refresh_token: sess.refresh_token })
      }).then(function (r) {
        if (!r.ok) return null;
        return r.json();
      }).then(function (next) {
        if (!next || !next.access_token) return null;
        const updated = {
          access_token: next.access_token,
          refresh_token: next.refresh_token || sess.refresh_token,
          expires_at: Date.now() + (Number(next.expires_in || 3600) * 1000),
          user: next.user || sess.user
        };
        saveSession(updated);
        return updated;
      }).catch(function () { return null; });
    });
  }

  function pushSync(keepalive, conflictDepth) {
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
      }).then(function (r) {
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
              return openConflictReview(payload, remotePayload, conflicts, nextStep).then(function (ok) { return ok; });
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
      }).catch(function (err) {
        if (window.CS && window.CS.reportError) window.CS.reportError("cloud-sync:push", err);
        const failed = getSyncMeta();
        failed.pendingSync = true;
        failed.status = "error";
        saveSyncMeta(failed);
        notify();
        const delays = [2000, 5000, 15000];
        if (retryAttempt < delays.length && !keepalive) {
          const wait = delays[retryAttempt++];
          setTimeout(function () { pushSync(false, 0); }, wait);
        }
        return false;
      });
    });
  }

  function pullAndMergeOnStartup() {
    const sess = getSession();
    if (!sess || !sess.access_token || location.protocol === "file:" || !navigator.onLine) return Promise.resolve(false);
    return loadConfig().then(function (cfg) {
      if (!cfg.cloudEnabled) return false;
      const root = window.CS ? window.CS.getRootPrefix() : "";
      return fetch(root + "api/progress/sync", {
        headers: { Authorization: "Bearer " + sess.access_token }
      }).then(function (r) {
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
              return openConflictReview(local, remotePayload, conflicts, finishPull).then(function (ok) { return ok; });
            }
            return finishPull(mergeProgress(local, remotePayload));
          }
          return finishPull(local);
        });
      }).catch(function (err) {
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
    debounceHandle = setTimeout(function () { pushSync(false); }, 1500);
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
    onStateChange: function (fn) { listeners.push(fn); }
  };

  if (typeof window !== "undefined" && window.CSFeatures) {
    window.CSFeatures.register({
      id: "cloud-sync",
      title: "Student Cloud Autosave Pill",
      pages: ["all"],
      platforms: ["all"],
      priority: 20,
      mount: function () { return !!document.getElementById("cloudSyncPill"); }
    });
    window.CSFeatures.register({
      id: "sync-conflict-review",
      title: "Sync Conflict Review Dialog (NEW-5)",
      pages: ["all"],
      platforms: ["all"],
      priority: 22,
      mount: function () { return typeof window.CS_SYNC.openConflictReview === "function"; }
    });
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", initSync);
  }
})();
