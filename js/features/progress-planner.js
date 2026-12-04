/**
 * Render the 7-day / 14-day interactive study planner inside `#plannerHost`.
 * @param {Array<Record<string, any>>} courses
 * @param {() => void} onPlanChange
 * @returns {void}
 */
export function renderStudyPlanner(courses, onPlanChange) {
  const esc = window.CS.escapeHtml;
  const planHost = document.getElementById("plannerHost");
  if (!planHost) return;

  function renderPlanItems() {
    const cur = window.CS.getProgress().studyPlan;
    if (!cur.items || !cur.items.length) {
      return '<p class="muted">Click "Generate 7-Day Plan" or "Generate 14-Day Plan" to distribute incomplete units across days.</p>';
    }
    return (
      '<ul class="concept-list" style="list-style:none;padding-left:0">' +
      cur.items
        .map(function (/** @type {Record<string, any>} */ it, /** @type {number} */ idx) {
          return (
            '<li style="margin-bottom:8px"><label class="row-wrap" style="cursor:pointer"><input type="checkbox" class="plan-chk" data-plan-idx="' +
            idx +
            '"' +
            (it.done ? " checked" : "") +
            "><span><strong>Day " +
            it.day +
            ":</strong> " +
            esc(it.course) +
            " — " +
            esc(it.label) +
            "</span></label></li>"
          );
        })
        .join("") +
      "</ul>"
    );
  }

  planHost.innerHTML =
    '<div class="row-wrap" style="margin-bottom:12px">' +
    '<button type="button" id="genPlan7Btn" class="btn btn--sm btn--primary">Generate 7-Day Plan</button>' +
    '<button type="button" id="genPlan14Btn" class="btn btn--sm btn--secondary">Generate 14-Day Plan</button>' +
    "</div>" +
    '<div id="planListHost">' +
    renderPlanItems() +
    "</div>";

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
    if (!tasks.length) {
      tasks.push({ course: "ALL", label: "Full-Syllabus Revision Tests & Quick Glance", done: false });
    }
    const items = tasks
      .map(function (t, i) {
        return { day: (i % days) + 1, course: t.course, label: t.label, done: false };
      })
      .sort(function (a, b) {
        return a.day - b.day;
      });
    const pr = window.CS.getProgress();
    pr.studyPlan = { days: days, created: new Date().toISOString(), items: items };
    window.CS.saveProgress(pr);
    onPlanChange();
    window.CS.toast("Generated " + days + "-day study plan");
  }

  const p7 = document.getElementById("genPlan7Btn");
  const p14 = document.getElementById("genPlan14Btn");
  if (p7) {
    p7.addEventListener("click", function () {
      buildPlan(7);
    });
  }
  if (p14) {
    p14.addEventListener("click", function () {
      buildPlan(14);
    });
  }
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

/**
 * Render the Offline Course Packs storage box inside the backup card.
 * @returns {void}
 */
export function renderOfflineCacheBox() {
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
  const box = document.getElementById("offlineCacheHost");
  if (!box || !window.CS_OFFLINE) return;
  const sum = window.CS_OFFLINE.getOfflineSummary();
  const mb = (sum.bytes / 1048576).toFixed(1);
  box.innerHTML =
    '<span class="muted" style="font-size:0.875rem"><strong>Offline Course Packs:</strong> ' +
    (sum.courses.length
      ? sum.courses.length + " course(s), " + sum.files + " files · " + mb + " MB"
      : "None saved yet") +
    "</span>" +
    '<button type="button" id="clearOfflinePacksBtn" class="btn btn--sm btn--secondary"' +
    (sum.courses.length ? "" : " disabled") +
    ">Clear Cached PDFs</button>";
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
