import { buildAutoDrillPool, computeWeakUnits, scoreQuizSubmission, shuffleArray } from "../logic/quiz-engine.js";
import { CHECK_SVG, CROSS_SVG } from "./subject-overview.js";

/**
 * Render the Weak-Unit Auto-Drill callout banner when any unit averages below 60%.
 * @param {string} code
 * @param {Record<string, any>} unitData
 * @returns {string}
 */
export function renderWeakDrillCalloutHtml(code, unitData) {
  const esc = window.CS.escapeHtml;
  const weak = computeWeakUnits(code, unitData.units, window.CS.getProgress());
  if (!weak.length) return "";
  const summary = weak
    .map(function (w) {
      return "Unit " + w.unit + " (" + w.avg + "%)";
    })
    .join(" · ");
  return (
    '<div class="callout callout--warn" style="margin-top:12px">' +
    "<strong>Weak Units Below 60%: " +
    esc(summary) +
    "</strong>" +
    '<p style="margin-top:4px;font-size:0.9375rem">Targeted 10-question quiz assembled from your lowest-scoring units.</p>' +
    '<div class="row-wrap" style="margin-top:8px">' +
    '<button type="button" class="btn btn--sm btn--primary" data-launch-autodrill="1">Drill your weakest 3 units</button>' +
    "</div>" +
    "</div>"
  );
}

/**
 * Mount the interactive MCQ Quiz tab (unit selector, custom builder, keyboard nav,
 * confidence mode, scoring, mistake vault capture, and weak-unit auto-drill).
 * @param {HTMLElement|null} mcqPanel
 * @param {string} code
 * @param {Record<string, any>} course
 * @param {Record<string, any>} unitData
 * @param {Record<string, any>|undefined} mcqData
 * @returns {(() => void)|null} launchAutoDrill callback
 */
export function initMcqPanel(mcqPanel, code, course, unitData, mcqData) {
  if (!mcqPanel || !mcqData) return null;
  const panelEl = mcqPanel;
  const dataObj = mcqData;
  const esc = window.CS.escapeHtml;
  const fmt = function (/** @type {string} */ s) {
    return window.CS.formatMath(s, code);
  };

  let selectedUnit = String(unitData.units[0].unit);
  let shuffleMode = false;
  let confidenceMode = false;
  let onlyBookmarked = false;
  /** @type {Array<Record<string, any>>|null} */
  let customPool = null;
  let customLabel = "";
  let kbFocusIdx = 0;
  let quizStart = Date.now();

  function launchAutoDrill() {
    const weak = computeWeakUnits(code, unitData.units, window.CS.getProgress());
    const targets = weak.length
      ? weak
      : unitData.units.slice(0, 3).map(function (/** @type {Record<string, any>} */ u) {
          return { unit: Number(u.unit), title: u.title, avg: 0, attempts: 0 };
        });
    customPool = buildAutoDrillPool(dataObj.questions, targets);
    customLabel = weak.length
      ? "Weak-Unit Auto-Drill: " +
        weak
          .map(function (w) {
            return "U" + w.unit + " (" + w.avg + "%)";
          })
          .join(", ")
      : "Starter Auto-Drill (10 MCQs)";
    onlyBookmarked = false;
    renderQuiz();
  }

  function buildDisplayQuestions() {
    let base = customPool
      ? customPool.slice()
      : dataObj.questions.filter(function (/** @type {Record<string, any>} */ q) {
          if (onlyBookmarked) return window.CS.isBookmarked("mcq:" + q.id);
          return String(q.unit) === selectedUnit;
        });
    if (shuffleMode) base = shuffleArray(base);
    return base.map(function (/** @type {Record<string, any>} */ q) {
      const indexed = q.options.map(function (/** @type {string} */ text, /** @type {number} */ origIdx) {
        return { text: text, isAns: origIdx === q.answer };
      });
      const opts = shuffleMode ? shuffleArray(indexed) : indexed;
      const trueIdx = opts.findIndex(function (/** @type {{ isAns: boolean }} */ o) {
        return o.isAns;
      });
      return {
        id: q.id,
        unit: Number(q.unit),
        topic: q.topic,
        difficulty: q.difficulty,
        question: q.question,
        options: opts.map(function (/** @type {{ text: string }} */ o) {
          return o.text;
        }),
        answer: trueIdx,
        explanation: q.explanation
      };
    });
  }

  function renderQuiz() {
    const qs = buildDisplayQuestions();
    quizStart = Date.now();
    kbFocusIdx = 0;
    const p = window.CS.getProgress();

    const unitButtons = unitData.units
      .map(function (/** @type {Record<string, any>} */ u) {
        const active = !customPool && !onlyBookmarked && String(u.unit) === selectedUnit;
        return (
          '<button type="button" class="btn btn--sm ' +
          (active ? "btn--primary" : "btn--secondary") +
          '" data-q-unit="' +
          u.unit +
          '">Unit ' +
          u.unit +
          "</button>"
        );
      })
      .join("");

    const unitCheckboxes = unitData.units
      .map(function (/** @type {Record<string, any>} */ u) {
        return (
          '<label class="row-wrap"><input type="checkbox" name="cbUnit" value="' +
          u.unit +
          '" checked><span>Unit ' +
          u.unit +
          "</span></label>"
        );
      })
      .join("");

    panelEl.innerHTML =
      '<div class="stack">' +
      '<div class="filter-bar" style="margin-bottom:0">' +
      unitButtons +
      '<button type="button" id="mcqStarBtn" class="btn btn--sm ' +
      (onlyBookmarked && !customPool ? "btn--primary" : "btn--secondary") +
      '">Bookmarked</button>' +
      '<button type="button" id="autoDrillTopBtn" class="btn btn--sm btn--secondary">Drill Weakest Units</button>' +
      '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="mcqShuffleChk"' +
      (shuffleMode ? " checked" : "") +
      "><span>Shuffle Qs &amp; Options</span></label>" +
      '<label class="row-wrap" style="cursor:pointer"><input type="checkbox" id="mcqConfChk"' +
      (confidenceMode ? " checked" : "") +
      "><span>Confidence Mode (Sure/Guess)</span></label>" +
      '<span class="muted mono" style="font-size:0.875rem">' +
      (customLabel ? esc(customLabel) + " · " : "") +
      qs.length +
      " MCQs</span>" +
      "</div>" +
      '<details class="card">' +
      '<summary style="cursor:pointer;font-weight:600">Custom Multi-Unit Quiz Builder (10–40 Questions)</summary>' +
      '<div class="stack" style="margin-top:12px">' +
      '<div class="row-wrap">' +
      unitCheckboxes +
      "</div>" +
      '<div class="row-wrap">' +
      '<label for="cbDiffSel" class="muted">Difficulty:</label>' +
      '<select id="cbDiffSel" class="select-input"><option value="all">All</option><option value="Easy">Easy</option><option value="Medium">Medium</option><option value="Hard">Hard</option></select>' +
      '<label for="cbCountSel" class="muted">Count:</label>' +
      '<select id="cbCountSel" class="select-input"><option value="10">10</option><option value="15">15</option><option value="20" selected>20</option><option value="30">30</option><option value="40">40</option></select>' +
      '<button type="button" id="buildCustomQuizBtn" class="btn btn--sm btn--primary">Build Custom Quiz</button>' +
      (customPool
        ? '<button type="button" id="exitCustomQuizBtn" class="btn btn--sm btn--secondary">Exit Custom Mode</button>'
        : "") +
      "</div>" +
      "</div>" +
      "</details>" +
      '<p class="muted" style="font-size:0.8125rem">Keyboard: 1–4 pick option · J/K next/prev question · Ctrl+Enter submit</p>' +
      (qs.length
        ? '<form id="mcqForm">' +
          qs
            .map(function (q, idx) {
              const bmKey = "mcq:" + q.id;
              const starred = window.CS.isBookmarked(bmKey);
              const flagged = !!p.flaggedMcqs[q.id];
              return (
                '<div class="quiz-card' +
                (idx === 0 ? " is-kb-focus" : "") +
                '" id="mcq-' +
                esc(q.id) +
                '" data-qid="' +
                esc(q.id) +
                '" data-qidx="' +
                idx +
                '">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px">' +
                '<span class="mono muted" style="font-size:0.8125rem">Q' +
                (idx + 1) +
                " · U" +
                q.unit +
                " · " +
                esc(q.topic) +
                "</span>" +
                '<div class="row-wrap">' +
                '<span class="badge badge--neutral">' +
                esc(q.difficulty) +
                "</span>" +
                '<button type="button" class="btn btn--sm btn--secondary" data-mcq-bm="' +
                esc(bmKey) +
                '">' +
                (starred ? "Starred" : "Star") +
                "</button>" +
                '<button type="button" class="btn btn--sm btn--secondary" data-mcq-flag="' +
                esc(q.id) +
                '" data-mcq-unit="' +
                q.unit +
                '">' +
                (flagged ? "Flagged" : "Flag") +
                "</button>" +
                "</div>" +
                "</div>" +
                '<p style="font-weight:500">' +
                fmt(q.question) +
                "</p>" +
                '<div class="quiz-options">' +
                q.options
                  .map(function (/** @type {string} */ opt, /** @type {number} */ oi) {
                    return (
                      '<label class="quiz-opt"><input type="radio" name="q_' +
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
                (confidenceMode
                  ? '<div class="row-wrap" style="margin-top:10px"><span class="muted" style="font-size:0.875rem">Confidence:</span><label class="row-wrap"><input type="radio" name="conf_' +
                    idx +
                    '" value="sure" checked><span>Sure</span></label><label class="row-wrap"><input type="radio" name="conf_' +
                    idx +
                    '" value="guess"><span>Guess</span></label></div>'
                  : "") +
                '<div class="quiz-exp" hidden></div>' +
                "</div>"
              );
            })
            .join("") +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px">' +
          '<button type="submit" class="btn btn--primary">Submit Quiz</button>' +
          '<button type="button" id="resetQuizBtn" class="btn btn--secondary">Reset</button>' +
          "</div>" +
          "</form>"
        : '<div class="callout callout--warn"><strong>No MCQs match this filter.</strong><div style="margin-top:10px"><button type="button" id="mcqClearFilterBtn" class="btn btn--sm btn--secondary">Show Unit 1 MCQs</button></div></div>') +
      '<div id="mcqResult" style="margin-top:16px"></div>' +
      "</div>";

    panelEl.querySelectorAll("button[data-q-unit]").forEach(function (b) {
      b.addEventListener("click", function () {
        customPool = null;
        customLabel = "";
        onlyBookmarked = false;
        selectedUnit = b.getAttribute("data-q-unit") || "1";
        renderQuiz();
      });
    });
    const starBtn = document.getElementById("mcqStarBtn");
    if (starBtn) {
      starBtn.addEventListener("click", function () {
        customPool = null;
        customLabel = "Bookmarked MCQs";
        onlyBookmarked = !onlyBookmarked;
        if (!onlyBookmarked) customLabel = "";
        renderQuiz();
      });
    }
    const shufChk = /** @type {HTMLInputElement|null} */ (document.getElementById("mcqShuffleChk"));
    const confChk = /** @type {HTMLInputElement|null} */ (document.getElementById("mcqConfChk"));
    if (shufChk)
      shufChk.addEventListener("change", function () {
        shuffleMode = shufChk.checked;
        renderQuiz();
      });
    if (confChk)
      confChk.addEventListener("change", function () {
        confidenceMode = confChk.checked;
        renderQuiz();
      });

    const clrBtn = document.getElementById("mcqClearFilterBtn");
    if (clrBtn)
      clrBtn.addEventListener("click", function () {
        onlyBookmarked = false;
        customPool = null;
        customLabel = "";
        selectedUnit = String(unitData.units[0].unit);
        renderQuiz();
      });

    const exitCustom = document.getElementById("exitCustomQuizBtn");
    if (exitCustom)
      exitCustom.addEventListener("click", function () {
        customPool = null;
        customLabel = "";
        renderQuiz();
      });

    const topAutoBtn = document.getElementById("autoDrillTopBtn");
    if (topAutoBtn) topAutoBtn.addEventListener("click", launchAutoDrill);

    const buildBtn = document.getElementById("buildCustomQuizBtn");
    if (buildBtn) {
      buildBtn.addEventListener("click", function () {
        const units = Array.from(panelEl.querySelectorAll('input[name="cbUnit"]:checked')).map(function (c) {
          return Number(/** @type {HTMLInputElement} */ (c).value);
        });
        const diffEl = /** @type {HTMLSelectElement|null} */ (document.getElementById("cbDiffSel"));
        const cntEl = /** @type {HTMLSelectElement|null} */ (document.getElementById("cbCountSel"));
        const diff = diffEl ? diffEl.value : "all";
        const count = Number(cntEl ? cntEl.value : 20);
        const matched = dataObj.questions.filter(function (/** @type {Record<string, any>} */ q) {
          return units.indexOf(Number(q.unit)) !== -1 && (diff === "all" || q.difficulty === diff);
        });
        customPool = shuffleArray(matched).slice(0, count);
        customLabel = "Custom (" + customPool.length + " Qs)";
        onlyBookmarked = false;
        renderQuiz();
      });
    }

    panelEl.querySelectorAll("[data-mcq-bm]").forEach(function (b) {
      b.addEventListener("click", function () {
        const active = window.CS.toggleBookmark(b.getAttribute("data-mcq-bm") || "");
        b.textContent = active ? "Starred" : "Star";
      });
    });
    panelEl.querySelectorAll("[data-mcq-flag]").forEach(function (b) {
      b.addEventListener("click", function () {
        const qid = b.getAttribute("data-mcq-flag") || "";
        const u = Number(b.getAttribute("data-mcq-unit"));
        const pr = window.CS.getProgress();
        if (pr.flaggedMcqs[qid]) {
          delete pr.flaggedMcqs[qid];
          b.textContent = "Flag";
          window.CS.toast("Unflagged " + qid);
        } else {
          pr.flaggedMcqs[qid] = { id: qid, course: code, unit: u, date: new Date().toISOString() };
          b.textContent = "Flagged";
          window.CS.toast("Flagged " + qid + " for review");
        }
        window.CS.saveProgress(pr);
      });
    });

    const resetBtn = document.getElementById("resetQuizBtn");
    if (resetBtn) resetBtn.addEventListener("click", renderQuiz);

    const form = /** @type {HTMLFormElement|null} */ (document.getElementById("mcqForm"));
    if (form) {
      const formEl = form;
      formEl.addEventListener("keydown", function (e) {
        const cards = Array.from(formEl.querySelectorAll(".quiz-card"));
        if (!cards.length) return;
        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
          e.preventDefault();
          formEl.requestSubmit();
          return;
        }
        const k = e.key.toLowerCase();
        if (k === "j" || k === "k") {
          e.preventDefault();
          cards[kbFocusIdx].classList.remove("is-kb-focus");
          kbFocusIdx = k === "j" ? Math.min(cards.length - 1, kbFocusIdx + 1) : Math.max(0, kbFocusIdx - 1);
          cards[kbFocusIdx].classList.add("is-kb-focus");
          cards[kbFocusIdx].scrollIntoView({ block: "center" });
        } else if (e.key >= "1" && e.key <= "4") {
          const oi = Number(e.key) - 1;
          const radio = /** @type {HTMLInputElement|null} */ (
            cards[kbFocusIdx].querySelector('input[type="radio"][name="q_' + kbFocusIdx + '"][value="' + oi + '"]')
          );
          if (radio) radio.checked = true;
        }
      });

      formEl.addEventListener("submit", function (e) {
        e.preventDefault();
        const elapsed = Math.max(1, Math.round((Date.now() - quizStart) / 1000));
        /** @type {Record<number, number>} */
        const chosenByIdx = {};
        /** @type {Record<number, string>} */
        const confByIdx = {};
        qs.forEach(function (q, idx) {
          const card = panelEl.querySelector('[data-qid="' + q.id + '"]');
          if (!card) return;
          const checked = /** @type {HTMLInputElement|null} */ (
            card.querySelector('input[name="q_' + idx + '"]:checked')
          );
          chosenByIdx[idx] = checked ? Number(checked.value) : -1;
          const confEl = /** @type {HTMLInputElement|null} */ (
            card.querySelector('input[name="conf_' + idx + '"]:checked')
          );
          confByIdx[idx] = confEl ? confEl.value : "sure";
        });

        const scored = scoreQuizSubmission(qs, chosenByIdx, confByIdx, confidenceMode);
        /** @type {Array<Record<string, any>>} */
        const wrongOriginals = [];

        qs.forEach(function (q, idx) {
          const card = panelEl.querySelector('[data-qid="' + q.id + '"]');
          if (!card) return;
          const chosen = chosenByIdx[idx];
          card.querySelectorAll(".quiz-opt").forEach(function (l, oi) {
            l.classList.remove("is-correct", "is-wrong");
            if (oi === q.answer) l.classList.add("is-correct");
            else if (oi === chosen) l.classList.add("is-wrong");
          });
          const expEl = /** @type {HTMLElement|null} */ (card.querySelector(".quiz-exp"));
          if (expEl) {
            expEl.hidden = false;
            if (chosen === q.answer) {
              expEl.innerHTML =
                '<span style="color:var(--ok)">' +
                CHECK_SVG +
                '</span><div><strong style="color:var(--ok)">Correct.</strong> ' +
                fmt(q.explanation) +
                "</div>";
            } else {
              const orig = dataObj.questions.find(function (/** @type {Record<string, any>} */ m) {
                return m.id === q.id;
              });
              if (orig) {
                wrongOriginals.push(orig);
                if (window.CS.recordMistake) window.CS.recordMistake(Object.assign({ course: code }, orig));
              }
              expEl.innerHTML =
                '<span style="color:var(--err)">' +
                CROSS_SVG +
                '</span><div><strong style="color:var(--err)">Incorrect.</strong> Correct answer: <strong>' +
                fmt(q.options[q.answer]) +
                "</strong>. " +
                fmt(q.explanation) +
                "</div>";
            }
          }
        });

        window.CS.recordQuizAttempt({
          course: code,
          unit: customPool ? 0 : Number(selectedUnit),
          score: scored.score,
          total: qs.length,
          pct: scored.pct,
          seconds: elapsed,
          unitBreakdown: scored.unitStats,
          wrongTopics: scored.wrongTopics,
          date: new Date().toISOString()
        });
        window.CS.announce("Quiz scored " + scored.score + " out of " + qs.length + ", " + scored.pct + " percent.");
        if (window.CSPlatform && window.CSPlatform.haptic) {
          window.CSPlatform.haptic("success");
        }

        const resEl = document.getElementById("mcqResult");
        if (resEl) {
          resEl.innerHTML =
            '<div class="callout ' +
            (scored.pct >= 70 ? "callout--ok" : "callout--warn") +
            '">' +
            "<h3>Score: " +
            scored.score +
            " / " +
            qs.length +
            " (" +
            scored.pct +
            "%) · Time: " +
            window.CS.formatDuration(elapsed) +
            "</h3>" +
            (confidenceMode
              ? '<p style="margin-top:8px">Confidence breakdown: <strong>' +
                scored.confidentMistakes.length +
                " Confident Mistakes</strong> · <strong>" +
                scored.luckyGuesses.length +
                " Lucky Guesses</strong>.</p>"
              : "") +
            '<div class="row-wrap" style="margin-top:10px">' +
            (wrongOriginals.length
              ? '<button type="button" id="retryMissedMcqBtn" class="btn btn--sm btn--primary">Retry Missed Questions (' +
                wrongOriginals.length +
                ")</button>"
              : "<span>All answers correct. Saved to Progress Dashboard.</span>") +
            '<button type="button" id="shareMcqCardBtn" class="btn btn--sm btn--secondary">Share Score Card</button>' +
            "</div>" +
            "</div>" +
            renderWeakDrillCalloutHtml(code, unitData);

          const autoBtn = resEl.querySelector("[data-launch-autodrill]");
          if (autoBtn) {
            autoBtn.addEventListener("click", function () {
              launchAutoDrill();
              panelEl.scrollIntoView({ behavior: "smooth" });
            });
          }
          const shareMcqBtn = document.getElementById("shareMcqCardBtn");
          if (shareMcqBtn && window.CS_TOOLS && window.CS_TOOLS.shareStudyCard) {
            shareMcqBtn.addEventListener("click", function () {
              window.CS_TOOLS.shareStudyCard({
                badge: code + " MCQ QUIZ",
                title: course.title,
                highlight: scored.score + "/" + qs.length + " (" + scored.pct + "%)",
                lines: [
                  "Duration: " + window.CS.formatDuration(elapsed),
                  wrongOriginals.length
                    ? "Mistake Vault updated: " + wrongOriginals.length + " item(s)"
                    : "Zero mistakes recorded!"
                ],
                url: location.href,
                filename: code + "-mcq-score"
              });
            });
          }
          const retryBtn = document.getElementById("retryMissedMcqBtn");
          if (retryBtn) {
            retryBtn.addEventListener("click", function () {
              customPool = wrongOriginals;
              customLabel = "Missed Questions Retake";
              renderQuiz();
            });
          }
          resEl.scrollIntoView({ behavior: "smooth" });
        }
      });
    }
  }
  renderQuiz();
  return launchAutoDrill;
}
