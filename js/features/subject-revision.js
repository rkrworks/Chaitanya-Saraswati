import { renderWeakDrillCalloutHtml } from "./subject-mcq.js";
import { CHECK_SVG, CROSS_SVG } from "./subject-overview.js";

/**
 * Mount the Timed Revision Test and Strict Exam Simulation tab.
 * @param {HTMLElement|null} revPanel
 * @param {string} code
 * @param {Record<string, any>} course
 * @param {Record<string, any>} unitData
 * @param {Record<string, any>|undefined} revData
 * @param {(() => void)|null} launchAutoDrill
 * @param {(tabName: string, shouldFocus: boolean) => void} activateTab
 * @returns {void}
 */
export function initRevisionPanel(revPanel, code, course, unitData, revData, launchAutoDrill, activateTab) {
  if (!revPanel || !revData) return;
  const panelEl = revPanel;
  const revObj = revData;
  const esc = window.CS.escapeHtml;
  const fmt = function (/** @type {string} */ s) {
    return window.CS.formatMath(s, code);
  };
  /** @type {ReturnType<typeof setInterval>|null} */
  let timerHandle = null;
  /** @type {Array<Record<string, any>>|null} */
  let customRevPool = null;

  function renderRevisionIntro() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
    panelEl.innerHTML =
      '<div class="card">' +
      "<h3>" +
      esc(revObj.title) +
      "</h3>" +
      '<p class="muted measure">Mixed timed test drawing ' +
      revObj.questions.length +
      " questions across all units of " +
      esc(course.code) +
      ". Duration: " +
      revObj.durationMinutes +
      " minutes.</p>" +
      '<div class="row-wrap">' +
      '<button type="button" id="startRevBtn" class="btn btn--primary">Start Standard Revision Test</button>' +
      '<button type="button" id="startExamSimBtn" class="btn btn--secondary">Start Strict Exam Simulation (Palette + Locked Hints)</button>' +
      "</div>" +
      "</div>";
    const stdBtn = document.getElementById("startRevBtn");
    const simBtn = document.getElementById("startExamSimBtn");
    if (stdBtn)
      stdBtn.addEventListener("click", function () {
        customRevPool = null;
        startRevisionTest(false);
      });
    if (simBtn)
      simBtn.addEventListener("click", function () {
        customRevPool = null;
        startRevisionTest(true);
      });
  }

  /** @param {boolean} strictMode */
  function startRevisionTest(strictMode) {
    const qs = customRevPool ? customRevPool.slice() : revObj.questions;
    let remaining = revObj.durationMinutes * 60;
    const startTs = Date.now();
    let activeQ = 0;
    /** @type {Record<number, number>} */
    const answers = {};
    /** @type {Record<number, boolean>} */
    const marked = {};

    function renderPalette() {
      const pal = document.getElementById("examPalette");
      if (!pal) return;
      pal.innerHTML = qs
        .map(function (/** @type {Record<string, any>} */ _, /** @type {number} */ idx) {
          const cls = ["q-pal-btn"];
          if (answers[idx] !== undefined) cls.push("is-answered");
          if (marked[idx]) cls.push("is-marked");
          if (strictMode && idx === activeQ) cls.push("is-current");
          return (
            '<button type="button" class="' + cls.join(" ") + '" data-pal-idx="' + idx + '">' + (idx + 1) + "</button>"
          );
        })
        .join("");
      pal.querySelectorAll("[data-pal-idx]").forEach(function (b) {
        b.addEventListener("click", function () {
          activeQ = Number(b.getAttribute("data-pal-idx"));
          syncStrictVisibility();
          const sheet = document.getElementById("examPaletteSheet");
          if (sheet && window.innerWidth <= 720) sheet.hidden = true;
        });
      });
      const palToggle = document.getElementById("togglePaletteSheetBtn");
      if (palToggle) {
        palToggle.textContent = "Palette (" + Object.keys(answers).length + "/" + qs.length + ")";
      }
    }

    function syncStrictVisibility() {
      if (!strictMode) return;
      panelEl.querySelectorAll(".rev-q-card").forEach(function (el, i) {
        /** @type {HTMLElement} */ (el).hidden = i !== activeQ;
      });
      const sMark = document.getElementById("stickyMarkRevBtn");
      if (sMark) sMark.textContent = marked[activeQ] ? "Marked" : "Mark";
      renderPalette();
    }

    panelEl.innerHTML =
      '<div class="filter-bar" style="justify-content:space-between">' +
      "<strong>" +
      esc(revObj.title) +
      (strictMode ? " (Exam Simulation)" : "") +
      " (" +
      qs.length +
      " Qs)</strong>" +
      '<span id="revTimer" class="badge badge--accent mono" style="font-size:1rem">Time left: ' +
      window.CS.formatDuration(remaining) +
      "</span>" +
      "</div>" +
      (strictMode
        ? '<div id="examPaletteSheet" class="card exam-palette-sheet" style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px"><strong>Question Palette</strong><span class="muted" style="font-size:0.8125rem">Green = Answered · Amber = Marked</span></div><div id="examPalette" class="q-palette"></div></div>'
        : "") +
      '<form id="revForm">' +
      qs
        .map(function (/** @type {Record<string, any>} */ q, /** @type {number} */ idx) {
          return (
            '<div class="quiz-card rev-q-card" data-rqid="' +
            esc(q.id) +
            '">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">' +
            '<span class="mono muted" style="font-size:0.8125rem">Q' +
            (idx + 1) +
            " · Unit " +
            q.unit +
            " · " +
            esc(q.topic) +
            "</span>" +
            '<div class="row-wrap">' +
            '<span class="badge badge--neutral">' +
            esc(q.difficulty) +
            "</span>" +
            (strictMode
              ? '<button type="button" class="btn btn--sm btn--secondary mark-rev-btn" data-m-idx="' +
                idx +
                '">Mark for Review</button>'
              : "") +
            "</div>" +
            "</div>" +
            '<p style="font-weight:500">' +
            fmt(q.question) +
            "</p>" +
            '<div class="quiz-options">' +
            q.options
              .map(function (/** @type {string} */ opt, /** @type {number} */ oi) {
                return (
                  '<label class="quiz-opt"><input type="radio" name="rq_' +
                  idx +
                  '" value="' +
                  oi +
                  '"><span>' +
                  fmt(opt) +
                  "</span></label>"
                );
              })
              .join("") +
            "</div>" +
            '<div class="quiz-exp" hidden></div>' +
            "</div>"
          );
        })
        .join("") +
      (strictMode
        ? '<div id="examStickyBar" class="exam-sticky-bar no-print">' +
          '<button type="button" id="strictPrevBtn" class="btn btn--sm btn--secondary">Prev</button>' +
          '<button type="button" id="togglePaletteSheetBtn" class="btn btn--sm btn--secondary">Palette (0/' +
          qs.length +
          ")</button>" +
          '<button type="button" id="stickyMarkRevBtn" class="btn btn--sm btn--secondary">Mark</button>' +
          '<button type="button" id="strictNextBtn" class="btn btn--sm btn--secondary">Next</button>' +
          '<button type="submit" class="btn btn--sm btn--primary">Submit</button>' +
          "</div>"
        : '<div style="display:flex;gap:12px;flex-wrap:wrap"><button type="submit" class="btn btn--primary">Submit Revision Test</button><button type="button" id="cancelRevBtn" class="btn btn--secondary">Restart</button></div>') +
      (strictMode
        ? '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:8px"><button type="submit" class="btn btn--primary">Submit Revision Test</button><button type="button" id="cancelRevBtn" class="btn btn--secondary">Restart</button></div>'
        : "") +
      "</form>" +
      '<div id="revResult" style="margin-top:24px"></div>';

    if (strictMode) {
      const sheet = document.getElementById("examPaletteSheet");
      if (sheet && window.innerWidth <= 720) sheet.hidden = true;
      const sheetToggle = document.getElementById("togglePaletteSheetBtn");
      if (sheetToggle && sheet) {
        sheetToggle.addEventListener("click", function () {
          sheet.hidden = !sheet.hidden;
        });
      }
      const stickyMark = document.getElementById("stickyMarkRevBtn");
      if (stickyMark) {
        stickyMark.addEventListener("click", function () {
          marked[activeQ] = !marked[activeQ];
          const qBtn = panelEl.querySelector('.mark-rev-btn[data-m-idx="' + activeQ + '"]');
          if (qBtn) qBtn.textContent = marked[activeQ] ? "Marked" : "Mark for Review";
          syncStrictVisibility();
        });
      }
      panelEl.querySelectorAll('input[type="radio"]').forEach(function (el) {
        const r = /** @type {HTMLInputElement} */ (el);
        r.addEventListener("change", function () {
          const idx = Number(r.name.split("_")[1]);
          answers[idx] = Number(r.value);
          renderPalette();
        });
      });
      panelEl.querySelectorAll(".mark-rev-btn").forEach(function (b) {
        b.addEventListener("click", function () {
          const idx = Number(b.getAttribute("data-m-idx"));
          marked[idx] = !marked[idx];
          b.textContent = marked[idx] ? "Marked" : "Mark for Review";
          syncStrictVisibility();
        });
      });
      const prevBtn = document.getElementById("strictPrevBtn");
      const nextBtn = document.getElementById("strictNextBtn");
      if (prevBtn)
        prevBtn.addEventListener("click", function () {
          activeQ = Math.max(0, activeQ - 1);
          syncStrictVisibility();
        });
      if (nextBtn)
        nextBtn.addEventListener("click", function () {
          activeQ = Math.min(qs.length - 1, activeQ + 1);
          syncStrictVisibility();
        });
      syncStrictVisibility();
    }

    function submitRevision() {
      if (timerHandle) {
        clearInterval(timerHandle);
        timerHandle = null;
      }
      const elapsed = Math.max(1, Math.round((Date.now() - startTs) / 1000));
      let score = 0;
      /** @type {Record<string, number>} */
      const topicMiss = {};
      /** @type {Array<Record<string, any>>} */
      const missedQs = [];
      /** @type {Record<string, { correct: number, total: number }>} */
      const unitBreakdownRev = {};
      qs.forEach(function (/** @type {Record<string, any>} */ q, /** @type {number} */ idx) {
        const card = /** @type {HTMLElement|null} */ (panelEl.querySelector('[data-rqid="' + q.id + '"]'));
        if (!card) return;
        card.hidden = false;
        const checked = /** @type {HTMLInputElement|null} */ (
          card.querySelector('input[name="rq_' + idx + '"]:checked')
        );
        const chosen = checked ? Number(checked.value) : -1;
        const uKey = String(q.unit || 1);
        if (!unitBreakdownRev[uKey]) unitBreakdownRev[uKey] = { correct: 0, total: 0 };
        unitBreakdownRev[uKey].total += 1;
        card.querySelectorAll(".quiz-opt").forEach(function (l, oi) {
          l.classList.remove("is-correct", "is-wrong");
          if (oi === q.answer) l.classList.add("is-correct");
          else if (oi === chosen) l.classList.add("is-wrong");
        });
        const expEl = /** @type {HTMLElement|null} */ (card.querySelector(".quiz-exp"));
        if (expEl) {
          expEl.hidden = false;
          if (chosen === q.answer) {
            score++;
            unitBreakdownRev[uKey].correct += 1;
            expEl.innerHTML =
              '<span style="color:var(--ok)">' +
              CHECK_SVG +
              '</span><div><strong style="color:var(--ok)">Correct.</strong> ' +
              fmt(q.explanation) +
              "</div>";
          } else {
            missedQs.push(q);
            if (window.CS.recordMistake) window.CS.recordMistake(Object.assign({ course: code }, q));
            const key = "Unit " + q.unit + ": " + q.topic;
            topicMiss[key] = (topicMiss[key] || 0) + 1;
            expEl.innerHTML =
              '<span style="color:var(--err)">' +
              CROSS_SVG +
              '</span><div><strong style="color:var(--err)">Incorrect.</strong> Correct: <strong>' +
              fmt(q.options[q.answer]) +
              "</strong>. " +
              fmt(q.explanation) +
              "</div>";
          }
        }
      });
      const pct = Math.round((score / qs.length) * 100);
      const reviseTopics = Object.keys(topicMiss);
      window.CS.recordRevisionAttempt({
        course: code,
        score: score,
        total: qs.length,
        pct: pct,
        seconds: elapsed,
        unitBreakdown: unitBreakdownRev,
        weakTopics: reviseTopics,
        date: new Date().toISOString()
      });
      window.CS.announce("Revision test scored " + pct + " percent.");
      const resEl = document.getElementById("revResult");
      if (resEl) {
        resEl.innerHTML =
          '<div class="callout ' +
          (pct >= 70 ? "callout--ok" : "callout--warn") +
          '">' +
          "<h3>Revision Test Score: " +
          score +
          " / " +
          qs.length +
          " (" +
          pct +
          "%) · Time: " +
          window.CS.formatDuration(elapsed) +
          "</h3>" +
          (reviseTopics.length
            ? '<div style="margin-top:12px"><strong>Topics to Revise:</strong><ul class="concept-list" style="margin-top:6px">' +
              reviseTopics
                .map(function (t) {
                  return "<li>" + esc(t) + " (" + topicMiss[t] + " missed)</li>";
                })
                .join("") +
              "</ul></div>"
            : '<p style="margin-top:8px">Zero weak topics detected — strong full-syllabus command.</p>') +
          '<div class="row-wrap" style="margin-top:12px">' +
          (missedQs.length
            ? '<button type="button" id="retryRevMissedBtn" class="btn btn--sm btn--primary">Retry Missed Questions (' +
              missedQs.length +
              ")</button>"
            : "") +
          '<button type="button" id="shareRevCardBtn" class="btn btn--sm btn--secondary">Share Score Card</button>' +
          "</div>" +
          "</div>" +
          renderWeakDrillCalloutHtml(code, unitData);
        const revAutoBtn = resEl.querySelector("[data-launch-autodrill]");
        if (revAutoBtn && launchAutoDrill) {
          revAutoBtn.addEventListener("click", function () {
            launchAutoDrill();
            if (typeof activateTab === "function") activateTab("mcq", true);
          });
        }
        const shareRevBtn = document.getElementById("shareRevCardBtn");
        if (shareRevBtn && window.CS_TOOLS && window.CS_TOOLS.shareStudyCard) {
          shareRevBtn.addEventListener("click", function () {
            window.CS_TOOLS.shareStudyCard({
              badge: code + " REVISION TEST",
              title: revObj.title,
              highlight: score + "/" + qs.length + " (" + pct + "%)",
              lines: ["Duration: " + window.CS.formatDuration(elapsed)].concat(reviseTopics.slice(0, 4)),
              url: location.href,
              filename: code + "-revision-score"
            });
          });
        }
        const rBtn = document.getElementById("retryRevMissedBtn");
        if (rBtn) {
          rBtn.addEventListener("click", function () {
            customRevPool = missedQs;
            startRevisionTest(false);
          });
        }
        resEl.scrollIntoView({ behavior: "smooth" });
      }
    }

    timerHandle = setInterval(function () {
      remaining--;
      const el = document.getElementById("revTimer");
      if (el) el.textContent = "Time left: " + window.CS.formatDuration(Math.max(0, remaining));
      if (remaining <= 0) submitRevision();
    }, 1000);

    const cancelBtn = document.getElementById("cancelRevBtn");
    const revForm = document.getElementById("revForm");
    if (cancelBtn) cancelBtn.addEventListener("click", renderRevisionIntro);
    if (revForm) {
      revForm.addEventListener("submit", function (e) {
        e.preventDefault();
        submitRevision();
      });
    }
  }
  renderRevisionIntro();
}
