import { computeAttendanceTarget, marksToGradePoint } from "../logic/analytics.js";
import { renderWeeklyReport } from "../render/weekly-report.js";

/**
 * Render the Progress Dashboard, Weekly Report, SGPA/Attendance calculators,
 * Study Planner, Sync Code / JSON Backup, and Mistake Vault.
 * @param {Record<string, any>} data
 * @returns {void}
 */
export function renderProgressPage(data) {
  const esc = window.CS.escapeHtml;

  function renderProgress() {
    const p = window.CS.getProgress();
    const courses = data.courses.courses;
    let totalUnits = 0;
    let doneUnits = 0;
    courses.forEach(function (/** @type {Record<string, any>} */ c) {
      const comp = window.CS.getCourseCompletion(c.code);
      totalUnits += comp.total;
      doneUnits += comp.done;
    });
    const overallPct = totalUnits ? Math.round((doneUnits / totalUnits) * 100) : 0;
    const avgQuiz = p.quizAttempts.length
      ? Math.round(p.quizAttempts.reduce(function (/** @type {number} */ a, /** @type {Record<string, any>} */ b) { return a + b.pct; }, 0) / p.quizAttempts.length)
      : 0;
    const pomoMins = (p.pomodoro && p.pomodoro.totalMinutes) || 0;

    const sumEl = document.getElementById("progSummary");
    if (sumEl) {
      sumEl.innerHTML =
        '<div class="card"><div class="stat-val">' + overallPct + '%</div><div class="stat-label">Unit Completion (' + doneUnits + '/' + totalUnits + ')</div></div>' +
        '<div class="card"><div class="stat-val">' + p.quizAttempts.length + '</div><div class="stat-label">MCQ Quizzes (' + avgQuiz + '% avg)</div></div>' +
        '<div class="card"><div class="stat-val">' + (p.streak ? p.streak.current : 0) + 'd</div><div class="stat-label">Streak (Best: ' + (p.streak ? p.streak.longest : 0) + 'd)</div></div>' +
        '<div class="card"><div class="stat-val">' + pomoMins + 'm</div><div class="stat-label">Pomodoro Focus Minutes</div></div>';
    }

    const weeklyHost = document.getElementById("weeklyReportHost");
    if (weeklyHost) renderWeeklyReport(weeklyHost, courses, p);

    const coursesEl = document.getElementById("progCourses");
    if (coursesEl) {
      coursesEl.innerHTML = courses.map(function (/** @type {Record<string, any>} */ c) {
        const comp = window.CS.getCourseCompletion(c.code);
        const ready = window.CS.getCourseReadiness(c.code);
        const mins = (p.pomodoro && p.pomodoro.byCourse && p.pomodoro.byCourse[c.code]) || 0;
        return '<a class="card" href="' + esc(c.code) + '.html">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="mono badge badge--accent">' + esc(c.code) + '</span><span class="mono">' + comp.done + '/' + comp.total + ' (' + comp.pct + '%)</span></div>' +
          '<h3>' + esc(c.title) + '</h3>' +
          '<div class="meta-row"><span>Readiness: ' + ready.score + '/100</span><span>Focus: ' + mins + 'm</span></div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + comp.pct + '%"></div></div>' +
        '</a>';
      }).join("");
    }

    const hmHost = document.getElementById("progHeatmap");
    if (hmHost) {
      /** @type {string[]} */
      const cells = [];
      courses.forEach(function (/** @type {Record<string, any>} */ c) {
        const count = c.unitCount || (c.type === "Theory" ? 5 : 2);
        for (let u = 1; u <= count; u++) {
          const attempts = p.quizAttempts.filter(function (/** @type {Record<string, any>} */ a) { return a.course === c.code && Number(a.unit) === u; });
          const avg = attempts.length
            ? Math.round(attempts.reduce(function (/** @type {number} */ s, /** @type {Record<string, any>} */ a) { return s + a.pct; }, 0) / attempts.length)
            : null;
          const cls = avg === null ? "hm-none" : (avg >= 75 ? "hm-high" : (avg >= 50 ? "hm-mid" : "hm-low"));
          cells.push('<div class="heatmap-cell ' + cls + '"><span class="mono" style="font-size:0.8125rem;font-weight:600">' + esc(c.code) + ' U' + u + '</span><span class="mono" style="font-size:1.125rem;font-weight:600">' + (avg === null ? "—" : avg + "%") + '</span></div>');
        }
      });
      hmHost.innerHTML = '<div class="heatmap-grid">' + cells.join("") + '</div>';
    }

    const sgpaHost = document.getElementById("sgpaHost");
    if (sgpaHost) {
      const hostEl = sgpaHost;
      hostEl.innerHTML =
        '<div class="table-wrap"><table><caption>CBIT R26 Semester-1 SGPA Estimator (20.5 Credits)</caption><thead><tr><th scope="col">Course</th><th scope="col" class="num">Credits</th><th scope="col">CIE (Max)</th><th scope="col">SEE (Max)</th><th scope="col" class="num">Grade</th></tr></thead><tbody>' +
          courses.map(function (/** @type {Record<string, any>} */ c) {
            return '<tr><th scope="row" class="mono">' + esc(c.code) + '</th><td class="num">' + c.credits + '</td>' +
              '<td><input type="number" class="text-input sgpa-cie" data-code="' + esc(c.code) + '" min="0" max="' + c.cie + '" value="' + Math.round(c.cie * 0.85) + '" aria-label="' + esc(c.code) + ' CIE"></td>' +
              '<td><input type="number" class="text-input sgpa-see" data-code="' + esc(c.code) + '" min="0" max="' + c.see + '" value="' + Math.round(c.see * 0.8) + '" aria-label="' + esc(c.code) + ' SEE"></td>' +
              '<td class="num mono" id="sgpaGrade-' + esc(c.code) + '">—</td></tr>';
          }).join("") +
        '</tbody></table></div>' +
        '<div id="sgpaResult" class="callout callout--ok" style="margin-top:12px"></div>';

      function calcSgpa() {
        let totalPts = 0;
        let totalCr = 0;
        courses.forEach(function (/** @type {Record<string, any>} */ c) {
          const cieEl = /** @type {HTMLInputElement|null} */ (hostEl.querySelector('.sgpa-cie[data-code="' + c.code + '"]'));
          const seeEl = /** @type {HTMLInputElement|null} */ (hostEl.querySelector('.sgpa-see[data-code="' + c.code + '"]'));
          const cie = Math.min(c.cie, Math.max(0, Number(cieEl ? cieEl.value : 0) || 0));
          const see = Math.min(c.see, Math.max(0, Number(seeEl ? seeEl.value : 0) || 0));
          const g = marksToGradePoint(cie + see);
          totalPts += g.gp * c.credits;
          totalCr += c.credits;
          const gCell = document.getElementById("sgpaGrade-" + c.code);
          if (gCell) gCell.textContent = g.letter + " (" + g.gp + ")";
        });
        const sgpa = totalCr ? (totalPts / totalCr).toFixed(2) : "0.00";
        const resOut = document.getElementById("sgpaResult");
        if (resOut) resOut.innerHTML = '<strong>Estimated Semester-1 SGPA: ' + sgpa + ' / 10.00</strong> (Total Credits: ' + totalCr + ')';
      }
      hostEl.querySelectorAll("input").forEach(function (inp) { inp.addEventListener("input", calcSgpa); });
      calcSgpa();
    }

    const planHost = document.getElementById("plannerHost");
    if (planHost) {
      function renderPlanItems() {
        const cur = window.CS.getProgress().studyPlan;
        if (!cur.items || !cur.items.length) {
          return '<p class="muted">Click "Generate 7-Day Plan" or "Generate 14-Day Plan" to distribute incomplete units across days.</p>';
        }
        return '<ul class="concept-list" style="list-style:none;padding-left:0">' + cur.items.map(function (/** @type {Record<string, any>} */ it, /** @type {number} */ idx) {
          return '<li style="margin-bottom:8px"><label class="row-wrap" style="cursor:pointer"><input type="checkbox" class="plan-chk" data-plan-idx="' + idx + '"' + (it.done ? " checked" : "") + '><span><strong>Day ' + it.day + ':</strong> ' + esc(it.course) + ' — ' + esc(it.label) + '</span></label></li>';
        }).join("") + '</ul>';
      }
      planHost.innerHTML =
        '<div class="row-wrap" style="margin-bottom:12px">' +
          '<button type="button" id="genPlan7Btn" class="btn btn--sm btn--primary">Generate 7-Day Plan</button>' +
          '<button type="button" id="genPlan14Btn" class="btn btn--sm btn--secondary">Generate 14-Day Plan</button>' +
        '</div>' +
        '<div id="planListHost">' + renderPlanItems() + '</div>';

      /** @param {number} days */
      function buildPlan(days) {
        /** @type {Array<{ course: string, label: string, done: boolean }>} */
        const tasks = [];
        courses.forEach(function (/** @type {Record<string, any>} */ c) {
          const count = c.unitCount || (c.type === "Theory" ? 5 : 2);
          for (let u = 1; u <= count; u++) {
            if (!window.CS.isUnitComplete(c.code, u)) {
              tasks.push({ course: c.code, label: "Unit " + u + " notes & MCQ quiz", done: false });
            }
          }
        });
        if (!tasks.length) tasks.push({ course: "ALL", label: "Full-Syllabus Revision Tests & Quick Glance", done: false });
        const items = tasks.map(function (t, i) {
          return { day: (i % days) + 1, course: t.course, label: t.label, done: false };
        }).sort(function (a, b) { return a.day - b.day; });
        const pr = window.CS.getProgress();
        pr.studyPlan = { days: days, created: new Date().toISOString(), items: items };
        window.CS.saveProgress(pr);
        renderProgress();
        window.CS.toast("Generated " + days + "-day study plan");
      }
      const p7 = document.getElementById("genPlan7Btn");
      const p14 = document.getElementById("genPlan14Btn");
      if (p7) p7.addEventListener("click", function () { buildPlan(7); });
      if (p14) p14.addEventListener("click", function () { buildPlan(14); });
      planHost.querySelectorAll(".plan-chk").forEach(function (chkEl) {
        chkEl.addEventListener("change", function () {
          const chk = /** @type {HTMLInputElement} */ (chkEl);
          const pr = window.CS.getProgress();
          const i = Number(chk.getAttribute("data-plan-idx"));
          if (pr.studyPlan.items[i]) pr.studyPlan.items[i].done = chk.checked;
          window.CS.saveProgress(pr);
        });
      });
    }

    const bmHost = document.getElementById("progBookmarks");
    if (bmHost) {
      const bms = Object.keys(p.bookmarks || {});
      const flags = Object.values(p.flaggedMcqs || {});
      bmHost.innerHTML =
        '<div class="stack">' +
          '<div><strong>Starred Items (' + bms.length + '):</strong> ' + (bms.length ? bms.map(function (b) { return '<span class="badge badge--accent mono" style="margin:2px">' + esc(b) + '</span>'; }).join("") : '<span class="muted">None yet</span>') + '</div>' +
          '<div><strong>Flagged MCQs (' + flags.length + '):</strong> ' + (flags.length ? flags.map(function (/** @type {Record<string, any>} */ f) { return '<span class="badge badge--warn mono" style="margin:2px">' + esc(f.id) + '</span>'; }).join("") : '<span class="muted">None flagged</span>') +
          (flags.length ? ' <button type="button" id="exportFlagsBtn" class="btn btn--sm btn--secondary">Export Flagged JSON</button>' : '') + '</div>' +
        '</div>';
      const efBtn = document.getElementById("exportFlagsBtn");
      if (efBtn) {
        efBtn.addEventListener("click", function () {
          const blob = new Blob([JSON.stringify(flags, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = "chaitanya-saraswati-flagged-mcqs.json";
          a.click();
          URL.revokeObjectURL(url);
        });
      }
    }

    const syncInput = /** @type {HTMLInputElement|null} */ (document.getElementById("syncCodeDisplay"));
    if (syncInput) syncInput.value = window.CS.encodeSyncCode();

    const goalInp = /** @type {HTMLInputElement|null} */ (document.getElementById("dailyGoalInput"));
    if (goalInp) goalInp.value = String((p.streak && p.streak.dailyGoal) || 2);

    /** @type {Record<string, number>} */
    const weakCounts = {};
    p.quizAttempts.forEach(function (/** @type {Record<string, any>} */ a) {
      (a.wrongTopics || []).forEach(function (/** @type {string} */ t) {
        const k = a.course + " · Unit " + a.unit + " · " + t;
        weakCounts[k] = (weakCounts[k] || 0) + 1;
      });
    });
    p.revisionAttempts.forEach(function (/** @type {Record<string, any>} */ a) {
      (a.weakTopics || []).forEach(function (/** @type {string} */ t) {
        const k = a.course + " · " + t;
        weakCounts[k] = (weakCounts[k] || 0) + 1;
      });
    });
    const weakKeys = Object.keys(weakCounts).sort(function (a, b) { return weakCounts[b] - weakCounts[a]; }).slice(0, 12);
    const weakEl = document.getElementById("progWeak");
    if (weakEl) {
      weakEl.innerHTML = weakKeys.length
        ? '<ul class="concept-list">' + weakKeys.map(function (k) { return '<li><strong>' + esc(k) + '</strong> (' + weakCounts[k] + ' missed)</li>'; }).join("") + '</ul>'
        : '<p class="muted">No weak topics recorded yet. Take an MCQ quiz or Revision Test in any subject.</p>';
    }

    const historyEl = document.getElementById("progHistory");
    const combined = p.quizAttempts.map(function (/** @type {Record<string, any>} */ a) {
      return { kind: (a.unit ? "Unit " + a.unit : "Custom") + " Quiz", course: a.course, score: a.score + "/" + a.total + " (" + a.pct + "%)", time: window.CS.formatDuration(a.seconds), date: a.date };
    }).concat(p.revisionAttempts.map(function (/** @type {Record<string, any>} */ a) {
      return { kind: "Revision Test", course: a.course, score: a.score + "/" + a.total + " (" + a.pct + "%)", time: window.CS.formatDuration(a.seconds), date: a.date };
    })).sort(function (/** @type {{ date: string }} */ a, /** @type {{ date: string }} */ b) { return b.date.localeCompare(a.date); }).slice(0, 20);

    if (historyEl) {
      historyEl.innerHTML = combined.length
        ? '<div class="table-wrap"><table><caption>Recent Quiz &amp; Revision Attempts</caption><thead><tr><th scope="col">Course</th><th scope="col">Activity</th><th scope="col">Score</th><th scope="col">Time</th><th scope="col">Date</th></tr></thead><tbody>' +
          combined.map(function (/** @type {{ course: string, kind: string, score: string, time: string, date: string }} */ r) {
            return '<tr><td class="mono">' + esc(r.course) + '</td><td>' + esc(r.kind) + '</td><td class="mono">' + esc(r.score) + '</td><td class="mono">' + esc(r.time) + '</td><td class="muted">' + esc(r.date.slice(0, 10)) + '</td></tr>';
          }).join("") + '</tbody></table></div>'
        : '<p class="muted">No attempts recorded yet.</p>';
    }
  }

  const exportBtn = document.getElementById("exportProgBtn");
  if (exportBtn) {
    exportBtn.addEventListener("click", function () {
      const p = window.CS.getProgress();
      p.lastBackupAt = new Date().toISOString();
      window.CS.saveProgress(p);
      const blob = new Blob([JSON.stringify(p, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "chaitanya-saraswati-progress.json";
      a.click();
      URL.revokeObjectURL(url);
      window.CS.toast("Exported progress & notes JSON");
    });
  }

  const impInput = /** @type {HTMLInputElement|null} */ (document.getElementById("importProgInput"));
  if (impInput) {
    impInput.addEventListener("change", function () {
      const file = impInput.files && impInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          if (!parsed || typeof parsed !== "object" || (!parsed.completedUnits && !parsed.quizAttempts)) {
            window.CS.toast("Invalid progress JSON schema");
            return;
          }
          const modeSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("importModeSel"));
          const mode = modeSel ? modeSel.value : "merge";
          if (mode === "replace") {
            window.CS.saveProgress(parsed);
          } else {
            const cur = window.CS.getProgress();
            Object.assign(cur.completedUnits, parsed.completedUnits || {});
            Object.assign(cur.notes, parsed.notes || {});
            Object.assign(cur.bookmarks, parsed.bookmarks || {});
            cur.quizAttempts = (parsed.quizAttempts || []).concat(cur.quizAttempts).slice(0, 120);
            cur.revisionAttempts = (parsed.revisionAttempts || []).concat(cur.revisionAttempts).slice(0, 60);
            window.CS.saveProgress(cur);
          }
          renderProgress();
          window.CS.toast("Progress imported (" + mode + ")");
        } catch (e) {
          window.CS.toast("Malformed JSON file rejected");
        }
      };
      reader.readAsText(file);
    });
  }

  const applySyncBtn = document.getElementById("applySyncCodeBtn");
  if (applySyncBtn) {
    applySyncBtn.addEventListener("click", function () {
      const scInp = /** @type {HTMLInputElement|null} */ (document.getElementById("syncCodeInput"));
      const slots = window.CS.decodeSyncCode(scInp ? scInp.value : "");
      if (!slots) {
        window.CS.toast("Invalid sync code format (expected CS1-...)");
        return;
      }
      const pr = window.CS.getProgress();
      slots.forEach(function (/** @type {string} */ k) {
        if (!pr.completedUnits[k]) pr.completedUnits[k] = new Date().toISOString();
      });
      window.CS.saveProgress(pr);
      renderProgress();
      window.CS.toast("Restored " + slots.length + " unit completions from sync code");
    });
  }

  const copySyncBtn = document.getElementById("copySyncCodeBtn");
  if (copySyncBtn) {
    copySyncBtn.addEventListener("click", function () {
      const disp = /** @type {HTMLInputElement|null} */ (document.getElementById("syncCodeDisplay"));
      if (disp) window.CS.copyText(disp.value, "Sync code");
    });
  }

  const saveGoalBtn = document.getElementById("saveGoalBtn");
  if (saveGoalBtn) {
    saveGoalBtn.addEventListener("click", function () {
      const gEl = /** @type {HTMLInputElement|null} */ (document.getElementById("dailyGoalInput"));
      const g = Math.max(1, Math.min(20, Number(gEl ? gEl.value : 2) || 2));
      const pr = window.CS.getProgress();
      pr.streak.dailyGoal = g;
      window.CS.saveProgress(pr);
      renderProgress();
      window.CS.toast("Daily goal updated to " + g);
    });
  }

  const resetProgBtn = document.getElementById("resetProgBtn");
  if (resetProgBtn) {
    resetProgBtn.addEventListener("click", function () {
      if (confirm("Reset all saved unit completions and quiz scores in this browser?")) {
        localStorage.removeItem(window.CS.STORAGE_KEY);
        renderProgress();
      }
    });
  }

  window.addEventListener("cs:storage-sync", renderProgress);
  const goalInpEl = document.getElementById("dailyGoalInput");
  const backupCard = goalInpEl ? goalInpEl.closest(".card") : null;
  if (backupCard && !document.getElementById("offlineCacheHost")) {
    const offDiv = document.createElement("div");
    offDiv.id = "offlineCacheHost";
    offDiv.className = "row-wrap";
    offDiv.style.borderTop = "1px solid var(--line)";
    offDiv.style.paddingTop = "10px";
    offDiv.style.justifyContent = "space-between";
    backupCard.appendChild(offDiv);
  }
  function renderOfflineCacheBox() {
    const box = document.getElementById("offlineCacheHost");
    if (!box || !window.CS_OFFLINE) return;
    const sum = window.CS_OFFLINE.getOfflineSummary();
    const mb = (sum.bytes / 1048576).toFixed(1);
    box.innerHTML =
      '<span class="muted" style="font-size:0.875rem"><strong>Offline Course Packs:</strong> ' + (sum.courses.length ? (sum.courses.length + " course(s), " + sum.files + " files · " + mb + " MB") : "None saved yet") + '</span>' +
      '<button type="button" id="clearOfflinePacksBtn" class="btn btn--sm btn--secondary"' + (sum.courses.length ? "" : " disabled") + '>Clear Cached PDFs</button>';
    const clrOffBtn = document.getElementById("clearOfflinePacksBtn");
    if (clrOffBtn) {
      clrOffBtn.addEventListener("click", function () {
        window.CS_OFFLINE.clearOfflinePacks().then(function () {
          renderOfflineCacheBox();
          window.CS.toast("Cleared cached offline course PDFs");
        });
      });
    }
  }
  renderOfflineCacheBox();

  function renderMarksAndAttendance() {
    const maHost = document.getElementById("marksAttHost");
    if (!maHost) return;
    const courses = data.courses.courses;
    let selCode = courses[0].code;
    let cieVal = 30;
    let clsHeld = 40;
    let clsAttended = 32;

    function drawMA() {
      if (!maHost) return;
      const c = courses.find(function (/** @type {Record<string, any>} */ x) { return x.code === selCode; }) || courses[0];
      const maxCie = c.cie || (c.type === "Practical" ? 50 : 40);
      const maxSee = c.see || (c.type === "Practical" ? 50 : 60);
      const curCie = Math.max(0, Math.min(maxCie, Number(cieVal) || 0));
      const targets = [
        { grade: "S (Outstanding · GP 10)", minTotal: 90 },
        { grade: "A (Excellent · GP 9)", minTotal: 80 },
        { grade: "B (Very Good · GP 8)", minTotal: 70 },
        { grade: "C (Good · GP 7)", minTotal: 60 },
        { grade: "D (Average · GP 6)", minTotal: 50 },
        { grade: "P (Pass · GP 4)", minTotal: 40 }
      ];
      const minSeePass = Math.ceil(maxSee * 0.35);
      const attStats = computeAttendanceTarget(clsHeld, clsAttended);
      let attHtml = "";
      if (attStats.pct >= 75) {
        attHtml = '<div class="callout callout--ok"><strong>Safe Zone: ' + attStats.pct.toFixed(1) + '% Attendance</strong><br>You can safely miss up to <strong>' + attStats.safeBunk + ' consecutive class(es)</strong> and stay &ge; 75%.</div>';
      } else {
        attHtml = '<div class="callout ' + (attStats.pct >= 65 ? "callout--warn" : "callout--err") + '"><strong>' + attStats.pct.toFixed(1) + '% Attendance (Below 75%)</strong><br>' +
          'Attend <strong>' + attStats.need75 + ' consecutive class(es)</strong> with zero misses to reach 75%.' +
          (attStats.need65 > 0 ? '<br>Need <strong>' + attStats.need65 + ' class(es)</strong> to cross the 65% medical condonation line.' : '<br>Above 65% condonation threshold.') +
        '</div>';
      }

      maHost.innerHTML =
        '<div class="grid-2">' +
          '<div class="stack">' +
            '<h3>R26 Grade Target Calculator (' + esc(c.code) + ': ' + maxCie + ' CIE + ' + maxSee + ' SEE)</h3>' +
            '<div class="grid-2">' +
              '<div><label for="maCourseSel" class="muted" style="font-size:0.8125rem">Course</label>' +
                '<select id="maCourseSel" class="select-input" style="width:100%">' +
                  courses.map(function (/** @type {Record<string, any>} */ x) { return '<option value="' + esc(x.code) + '"' + (x.code === selCode ? " selected" : "") + '>' + esc(x.code) + ' (' + x.cie + '+' + x.see + ')</option>'; }).join("") +
                '</select></div>' +
              '<div><label for="maCieInput" class="muted" style="font-size:0.8125rem">Current CIE Marks (0–' + maxCie + ')</label>' +
                '<input id="maCieInput" type="number" min="0" max="' + maxCie + '" value="' + curCie + '" class="text-input mono"></div>' +
            '</div>' +
            '<div class="table-wrap"><table><caption>SEE Marks Required Out of ' + maxSee + '</caption><thead><tr><th scope="col">Target Grade</th><th scope="col" class="num">Min Total</th><th scope="col" class="num">Needed in SEE</th></tr></thead><tbody>' +
              targets.map(function (t) {
                const req = Math.max(t.minTotal === 40 ? minSeePass : 0, t.minTotal - curCie);
                const txt = req > maxSee ? ("Max Possible (" + (curCie + maxSee) + ")") : (req <= 0 ? "Secured" : (req + " / " + maxSee));
                return '<tr><td>' + esc(t.grade) + '</td><td class="num">' + t.minTotal + '</td><td class="num">' + esc(txt) + '</td></tr>';
              }).join("") +
            '</tbody></table></div>' +
          '</div>' +
          '<div class="stack">' +
            '<h3>75% Attendance Safe-Zone Calculator</h3>' +
            '<div class="grid-2">' +
              '<div><label for="attHeldInp" class="muted" style="font-size:0.8125rem">Classes Held</label>' +
                '<input id="attHeldInp" type="number" min="1" max="500" value="' + attStats.held + '" class="text-input mono"></div>' +
              '<div><label for="attAttInp" class="muted" style="font-size:0.8125rem">Classes Attended</label>' +
                '<input id="attAttInp" type="number" min="0" max="' + attStats.held + '" value="' + attStats.att + '" class="text-input mono"></div>' +
            '</div>' +
            attHtml +
          '</div>' +
        '</div>';

      const mcEl = /** @type {HTMLSelectElement|null} */ (document.getElementById("maCourseSel"));
      const mCieEl = /** @type {HTMLInputElement|null} */ (document.getElementById("maCieInput"));
      const ahEl = /** @type {HTMLInputElement|null} */ (document.getElementById("attHeldInp"));
      const aaEl = /** @type {HTMLInputElement|null} */ (document.getElementById("attAttInp"));
      if (mcEl) mcEl.addEventListener("change", function () { selCode = mcEl.value; drawMA(); });
      if (mCieEl) mCieEl.addEventListener("input", function () { cieVal = Number(mCieEl.value); drawMA(); });
      if (ahEl) ahEl.addEventListener("input", function () { clsHeld = Number(ahEl.value); drawMA(); });
      if (aaEl) aaEl.addEventListener("input", function () { clsAttended = Number(aaEl.value); drawMA(); });
    }
    drawMA();
  }

  function renderMistakeVault() {
    const vHost = document.getElementById("mistakeVaultHost");
    if (!vHost) return;
    const hostEl = vHost;
    let tagFilter = "all";
    let intervalChoice = 3;
    let retestIdx = -1;

    function drawVault() {
      const pr = window.CS.getProgress();
      const items = Object.values(pr.mistakeVault || {});
      const now = Date.now();
      const filtered = items.filter(function (/** @type {Record<string, any>} */ it) { return tagFilter === "all" || it.tag === tagFilter; });
      const dueItems = filtered.filter(function (/** @type {Record<string, any>} */ it) { return (it.nextDueTs || 0) <= now; });

      if (!items.length) {
        hostEl.innerHTML = '<div class="callout">Your Mistake Vault is empty. Any missed question from MCQ Quizzes, Revision Tests, or Daily 5 automatically lands here with 1d/3d/7d spaced re-testing.</div>';
        return;
      }

      if (retestIdx >= 0 && retestIdx < filtered.length) {
        const cur = filtered[retestIdx];
        hostEl.innerHTML =
          '<div class="stack">' +
            '<div class="row-wrap" style="justify-content:space-between">' +
              '<span class="badge badge--accent mono">Vault Re-Test ' + (retestIdx + 1) + '/' + filtered.length + ' · Streak ' + (cur.streak || 0) + '/2 to Graduate</span>' +
              '<button type="button" id="mvExitRetestBtn" class="btn btn--sm btn--secondary">Back to Vault List</button>' +
            '</div>' +
            '<div class="quiz-card" style="margin-bottom:0">' +
              '<div class="mono muted" style="font-size:0.8125rem;margin-bottom:6px">' + esc(cur.course) + ' · U' + esc(cur.unit) + ' · Tag: ' + esc(cur.tag) + '</div>' +
              '<p style="font-weight:600">' + window.CS.formatMath(cur.question, cur.course) + '</p>' +
              '<div class="quiz-options">' +
                (cur.options || []).map(function (/** @type {string} */ opt, /** @type {number} */ oi) {
                  return '<label class="quiz-opt"><input type="radio" name="mv_ans" value="' + oi + '"><span>' + window.CS.formatMath(opt, cur.course) + '</span></label>';
                }).join("") +
              '</div>' +
              '<div class="row-wrap" style="margin-top:12px">' +
                '<button type="button" id="mvSubmitRetestBtn" class="btn btn--sm btn--primary">Check Answer</button>' +
              '</div>' +
              '<div id="mvRetestFeedback" class="quiz-exp" hidden></div>' +
            '</div>' +
          '</div>';
        const exitBtn = document.getElementById("mvExitRetestBtn");
        if (exitBtn) exitBtn.addEventListener("click", function () { retestIdx = -1; drawVault(); });
        const subBtn = document.getElementById("mvSubmitRetestBtn");
        if (subBtn) {
          subBtn.addEventListener("click", function () {
            const sel = /** @type {HTMLInputElement|null} */ (hostEl.querySelector('input[name="mv_ans"]:checked'));
            if (!sel) return;
            const correct = Number(sel.value) === Number(cur.answer);
            const res = window.CS.reviewMistake(cur.id, correct, intervalChoice);
            const fb = document.getElementById("mvRetestFeedback");
            if (fb) {
              fb.hidden = false;
              fb.innerHTML = correct
                ? ('<strong style="color:var(--ok)">' + (res.graduated ? "2x Correct — Graduated from Vault!" : "Correct (Streak 1/2)! Rescheduled.") + '</strong> ' + window.CS.formatMath(cur.explanation, cur.course))
                : ('<strong style="color:var(--err)">Missed again — reset to 1-day interval.</strong> ' + window.CS.formatMath(cur.explanation, cur.course));
            }
            setTimeout(function () {
              if (res.graduated || retestIdx + 1 >= filtered.length) retestIdx = -1;
              else retestIdx++;
              drawVault();
            }, 900);
          });
        }
        return;
      }

      hostEl.innerHTML =
        '<div class="filter-bar" style="justify-content:space-between;margin-bottom:12px">' +
          '<div class="row-wrap">' +
            '<select id="mvTagFilter" class="select-input" aria-label="Filter mistake vault by tag">' +
              '<option value="all"' + (tagFilter === "all" ? " selected" : "") + '>All Tags (' + items.length + ')</option>' +
              '<option value="Formula"' + (tagFilter === "Formula" ? " selected" : "") + '>Formula</option>' +
              '<option value="Concept"' + (tagFilter === "Concept" ? " selected" : "") + '>Concept</option>' +
              '<option value="Silly Mistake"' + (tagFilter === "Silly Mistake" ? " selected" : "") + '>Silly Mistake</option>' +
            '</select>' +
            '<select id="mvScheduleSel" class="select-input" aria-label="Re-test interval on pass">' +
              '<option value="1"' + (intervalChoice === 1 ? " selected" : "") + '>Next Re-Test: 1-Day</option>' +
              '<option value="3"' + (intervalChoice === 3 ? " selected" : "") + '>Next Re-Test: 3-Day</option>' +
              '<option value="7"' + (intervalChoice === 7 ? " selected" : "") + '>Next Re-Test: 7-Day</option>' +
            '</select>' +
          '</div>' +
          '<button type="button" id="mvStartRetestBtn" class="btn btn--sm btn--primary"' + (filtered.length ? "" : " disabled") + '>Start Re-Test (' + dueItems.length + ' due / ' + filtered.length + ' total)</button>' +
        '</div>' +
        '<div class="stack">' +
          filtered.slice(0, 12).map(function (/** @type {Record<string, any>} */ it) {
            const dueInDays = Math.max(0, Math.ceil(((it.nextDueTs || now) - now) / 86400000));
            return '<div class="glance-box">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px">' +
                '<div class="row-wrap"><span class="mono badge badge--accent">' + esc(it.course) + ' U' + esc(it.unit) + '</span><span class="badge badge--warn">Streak ' + (it.streak || 0) + '/2</span><span class="badge badge--neutral">' + (dueInDays === 0 ? "Due Now" : ("Due in " + dueInDays + "d")) + '</span></div>' +
                '<select class="select-input mv-item-tag" data-mv-id="' + esc(it.id) + '" aria-label="Tag mistake">' +
                  ["Concept", "Formula", "Silly Mistake"].map(function (t) { return '<option value="' + t + '"' + (it.tag === t ? " selected" : "") + '>' + t + '</option>'; }).join("") +
                '</select>' +
              '</div>' +
              '<p style="font-weight:500">' + window.CS.formatMath(it.question, it.course) + '</p>' +
            '</div>';
          }).join("") +
        '</div>';

      const tf = /** @type {HTMLSelectElement|null} */ (document.getElementById("mvTagFilter"));
      const sch = /** @type {HTMLSelectElement|null} */ (document.getElementById("mvScheduleSel"));
      const stBtn = document.getElementById("mvStartRetestBtn");
      if (tf) tf.addEventListener("change", function () { tagFilter = tf.value; drawVault(); });
      if (sch) sch.addEventListener("change", function () { intervalChoice = Number(sch.value); });
      if (stBtn) stBtn.addEventListener("click", function () { retestIdx = 0; drawVault(); });
      hostEl.querySelectorAll(".mv-item-tag").forEach(function (selEl) {
        selEl.addEventListener("change", function () {
          const sel = /** @type {HTMLSelectElement} */ (selEl);
          window.CS.tagMistake(sel.getAttribute("data-mv-id") || "", sel.value);
          window.CS.toast("Updated mistake tag");
        });
      });
    }
    drawVault();
  }

  renderMarksAndAttendance();
  renderMistakeVault();
  renderProgress();
}
