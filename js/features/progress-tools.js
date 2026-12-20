import { getCourseShort } from "../core/search.js";
import { computeAttendanceTarget } from "../logic/analytics.js";

/**
 * Render the R26 Grade Target & 75% Attendance Safe-Zone calculator on Progress page.
 * @param {Record<string, any>} data
 * @returns {void}
 */
export function renderMarksAndAttendance(data) {
  const esc = window.CS.escapeHtml;
  const maHost = document.getElementById("marksAttHost");
  if (!maHost) return;
  const courses = data.courses.courses;
  let selCode = courses[0].code;
  let cieVal = 30;
  let clsHeld = 40;
  let clsAttended = 32;

  function drawMA() {
    if (!maHost) return;
    const c =
      courses.find(function (/** @type {Record<string, any>} */ x) {
        return x.code === selCode;
      }) || courses[0];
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
    let attHtml;
    if (attStats.pct >= 75) {
      attHtml =
        '<div class="callout callout--ok"><strong>Safe Zone: ' +
        attStats.pct.toFixed(1) +
        "% Attendance</strong><br>You can safely miss up to <strong>" +
        attStats.safeBunk +
        " consecutive class(es)</strong> and stay &ge; 75%.</div>";
    } else {
      attHtml =
        '<div class="callout ' +
        (attStats.pct >= 65 ? "callout--warn" : "callout--err") +
        '"><strong>' +
        attStats.pct.toFixed(1) +
        "% Attendance (Below 75%)</strong><br>" +
        "Attend <strong>" +
        attStats.need75 +
        " consecutive class(es)</strong> with zero misses to reach 75%." +
        (attStats.need65 > 0
          ? "<br>Need <strong>" + attStats.need65 + " class(es)</strong> to cross the 65% medical condonation line."
          : "<br>Above 65% condonation threshold.") +
        "</div>";
    }

    maHost.innerHTML =
      '<div class="grid-2">' +
      '<div class="stack">' +
      "<h3>R26 Grade Target Calculator (" +
      esc(getCourseShort(c)) +
      " · " +
      esc(c.code) +
      ": " +
      maxCie +
      " CIE + " +
      maxSee +
      " SEE)</h3>" +
      '<div class="grid-2">' +
      '<div><label for="maCourseSel" class="muted" style="font-size:0.8125rem">Course</label>' +
      '<select id="maCourseSel" class="select-input" style="width:100%">' +
      courses
        .map(function (/** @type {Record<string, any>} */ x) {
          return (
            '<option value="' +
            esc(x.code) +
            '"' +
            (x.code === selCode ? " selected" : "") +
            ">" +
            esc(getCourseShort(x)) +
            " · " +
            esc(x.code) +
            " (" +
            x.cie +
            "+" +
            x.see +
            ")</option>"
          );
        })
        .join("") +
      "</select></div>" +
      '<div><label for="maCieInput" class="muted" style="font-size:0.8125rem">Current CIE Marks (0–' +
      maxCie +
      ")</label>" +
      '<input id="maCieInput" type="number" min="0" max="' +
      maxCie +
      '" value="' +
      curCie +
      '" class="text-input mono"></div>' +
      "</div>" +
      '<div class="table-wrap"><table><caption>SEE Marks Required Out of ' +
      maxSee +
      '</caption><thead><tr><th scope="col">Target Grade</th><th scope="col" class="num">Min Total</th><th scope="col" class="num">Needed in SEE</th></tr></thead><tbody>' +
      targets
        .map(function (t) {
          const req = Math.max(t.minTotal === 40 ? minSeePass : 0, t.minTotal - curCie);
          const txt =
            req > maxSee ? "Max Possible (" + (curCie + maxSee) + ")" : req <= 0 ? "Secured" : req + " / " + maxSee;
          return (
            "<tr><td>" +
            esc(t.grade) +
            '</td><td class="num">' +
            t.minTotal +
            '</td><td class="num">' +
            esc(txt) +
            "</td></tr>"
          );
        })
        .join("") +
      "</tbody></table></div>" +
      "</div>" +
      '<div class="stack">' +
      "<h3>75% Attendance Safe-Zone Calculator</h3>" +
      '<div class="grid-2">' +
      '<div><label for="attHeldInp" class="muted" style="font-size:0.8125rem">Classes Held</label>' +
      '<input id="attHeldInp" type="number" min="1" max="500" value="' +
      attStats.held +
      '" class="text-input mono"></div>' +
      '<div><label for="attAttInp" class="muted" style="font-size:0.8125rem">Classes Attended</label>' +
      '<input id="attAttInp" type="number" min="0" max="' +
      attStats.held +
      '" value="' +
      attStats.att +
      '" class="text-input mono"></div>' +
      "</div>" +
      attHtml +
      "</div>" +
      "</div>";

    const mcEl = /** @type {HTMLSelectElement|null} */ (document.getElementById("maCourseSel"));
    const mCieEl = /** @type {HTMLInputElement|null} */ (document.getElementById("maCieInput"));
    const ahEl = /** @type {HTMLInputElement|null} */ (document.getElementById("attHeldInp"));
    const aaEl = /** @type {HTMLInputElement|null} */ (document.getElementById("attAttInp"));
    if (mcEl)
      mcEl.addEventListener("change", function () {
        selCode = mcEl.value;
        drawMA();
      });
    if (mCieEl)
      mCieEl.addEventListener("input", function () {
        cieVal = Number(mCieEl.value);
        drawMA();
      });
    if (ahEl)
      ahEl.addEventListener("input", function () {
        clsHeld = Number(ahEl.value);
        drawMA();
      });
    if (aaEl)
      aaEl.addEventListener("input", function () {
        clsAttended = Number(aaEl.value);
        drawMA();
      });
  }
  drawMA();
}

/**
 * Render the Mistake Vault spaced re-test queue on Progress page.
 * @returns {void}
 */
export function renderMistakeVault() {
  const esc = window.CS.escapeHtml;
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
    const filtered = items.filter(function (/** @type {Record<string, any>} */ it) {
      return tagFilter === "all" || it.tag === tagFilter;
    });
    const dueItems = filtered.filter(function (/** @type {Record<string, any>} */ it) {
      return (it.nextDueTs || 0) <= now;
    });

    if (!items.length) {
      hostEl.innerHTML =
        '<div class="callout">Your Mistake Vault is empty. Any missed question from MCQ Quizzes, Revision Tests, or Daily 5 automatically lands here with 1d/3d/7d spaced re-testing.</div>';
      return;
    }

    if (retestIdx >= 0 && retestIdx < filtered.length) {
      const cur = filtered[retestIdx];
      hostEl.innerHTML =
        '<div class="stack">' +
        '<div class="row-wrap" style="justify-content:space-between">' +
        '<span class="badge badge--accent mono">Vault Re-Test ' +
        (retestIdx + 1) +
        "/" +
        filtered.length +
        " · Streak " +
        (cur.streak || 0) +
        "/2 to Graduate</span>" +
        '<button type="button" id="mvExitRetestBtn" class="btn btn--sm btn--secondary">Back to Vault List</button>' +
        "</div>" +
        '<div class="quiz-card" style="margin-bottom:0">' +
        '<div class="mono muted" style="font-size:0.8125rem;margin-bottom:6px">' +
        esc(cur.course) +
        " · U" +
        esc(cur.unit) +
        " · Tag: " +
        esc(cur.tag) +
        "</div>" +
        '<p style="font-weight:600">' +
        window.CS.formatMath(cur.question, cur.course) +
        "</p>" +
        '<div class="quiz-options">' +
        (cur.options || [])
          .map(function (/** @type {string} */ opt, /** @type {number} */ oi) {
            return (
              '<label class="quiz-opt"><input type="radio" name="mv_ans" value="' +
              oi +
              '"><span>' +
              window.CS.formatMath(opt, cur.course) +
              "</span></label>"
            );
          })
          .join("") +
        "</div>" +
        '<div class="row-wrap" style="margin-top:12px">' +
        '<button type="button" id="mvSubmitRetestBtn" class="btn btn--sm btn--primary">Check Answer</button>' +
        "</div>" +
        '<div id="mvRetestFeedback" class="quiz-exp" hidden></div>' +
        "</div>" +
        "</div>";
      const exitBtn = document.getElementById("mvExitRetestBtn");
      if (exitBtn)
        exitBtn.addEventListener("click", function () {
          retestIdx = -1;
          drawVault();
        });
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
              ? '<strong style="color:var(--ok)">' +
                (res.graduated ? "2x Correct — Graduated from Vault!" : "Correct (Streak 1/2)! Rescheduled.") +
                "</strong> " +
                window.CS.formatMath(cur.explanation, cur.course)
              : '<strong style="color:var(--err)">Missed again — reset to 1-day interval.</strong> ' +
                window.CS.formatMath(cur.explanation, cur.course);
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
      '<option value="all"' +
      (tagFilter === "all" ? " selected" : "") +
      ">All Tags (" +
      items.length +
      ")</option>" +
      '<option value="Formula"' +
      (tagFilter === "Formula" ? " selected" : "") +
      ">Formula</option>" +
      '<option value="Concept"' +
      (tagFilter === "Concept" ? " selected" : "") +
      ">Concept</option>" +
      '<option value="Silly Mistake"' +
      (tagFilter === "Silly Mistake" ? " selected" : "") +
      ">Silly Mistake</option>" +
      "</select>" +
      '<select id="mvScheduleSel" class="select-input" aria-label="Re-test interval on pass">' +
      '<option value="1"' +
      (intervalChoice === 1 ? " selected" : "") +
      ">Next Re-Test: 1-Day</option>" +
      '<option value="3"' +
      (intervalChoice === 3 ? " selected" : "") +
      ">Next Re-Test: 3-Day</option>" +
      '<option value="7"' +
      (intervalChoice === 7 ? " selected" : "") +
      ">Next Re-Test: 7-Day</option>" +
      "</select>" +
      "</div>" +
      '<button type="button" id="mvStartRetestBtn" class="btn btn--sm btn--primary"' +
      (filtered.length ? "" : " disabled") +
      ">Start Re-Test (" +
      dueItems.length +
      " due / " +
      filtered.length +
      " total)</button>" +
      "</div>" +
      '<div class="stack">' +
      filtered
        .slice(0, 12)
        .map(function (/** @type {Record<string, any>} */ it) {
          const dueInDays = Math.max(0, Math.ceil(((it.nextDueTs || now) - now) / 86400000));
          return (
            '<div class="glance-box">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:6px">' +
            '<div class="row-wrap"><span class="subject-short">' +
            esc(getCourseShort(it.course)) +
            '</span><span class="mono badge badge--accent">' +
            esc(it.course) +
            " U" +
            esc(it.unit) +
            '</span><span class="badge badge--warn">Streak ' +
            (it.streak || 0) +
            '/2</span><span class="badge badge--neutral">' +
            (dueInDays === 0 ? "Due Now" : "Due in " + dueInDays + "d") +
            "</span></div>" +
            '<select class="select-input mv-item-tag" data-mv-id="' +
            esc(it.id) +
            '" aria-label="Tag mistake">' +
            ["Concept", "Formula", "Silly Mistake"]
              .map(function (t) {
                return '<option value="' + t + '"' + (it.tag === t ? " selected" : "") + ">" + t + "</option>";
              })
              .join("") +
            "</select>" +
            "</div>" +
            '<p style="font-weight:500">' +
            window.CS.formatMath(it.question, it.course) +
            "</p>" +
            "</div>"
          );
        })
        .join("") +
      "</div>";

    const tf = /** @type {HTMLSelectElement|null} */ (document.getElementById("mvTagFilter"));
    const sch = /** @type {HTMLSelectElement|null} */ (document.getElementById("mvScheduleSel"));
    const stBtn = document.getElementById("mvStartRetestBtn");
    if (tf)
      tf.addEventListener("change", function () {
        tagFilter = tf.value;
        drawVault();
      });
    if (sch)
      sch.addEventListener("change", function () {
        intervalChoice = Number(sch.value);
      });
    if (stBtn)
      stBtn.addEventListener("click", function () {
        retestIdx = 0;
        drawVault();
      });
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
