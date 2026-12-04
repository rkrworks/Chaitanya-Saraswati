import { assembleReviewQueue, getLocalDateKey, rankStudyUnits } from "../logic/daily-review.js";

const REVIEW_QUEUE_STORAGE_KEY = "cs_review_queue_v1";
/** @type {ReturnType<typeof setInterval>|null} */
let reviewTimerId = null;

/**
 * @returns {Record<string, any>|null}
 */
function readSavedReviewSession() {
  try {
    const raw = localStorage.getItem(REVIEW_QUEUE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.schema_version !== 1 || parsed.date !== getLocalDateKey()) return null;
    return parsed;
  } catch (err) {
    if (window.CS && window.CS.reportError) window.CS.reportError("review-queue:read", err);
    return null;
  }
}

/**
 * @param {Record<string, any>|null} sess
 * @returns {void}
 */
function saveReviewSession(sess) {
  try {
    if (!sess) localStorage.removeItem(REVIEW_QUEUE_STORAGE_KEY);
    else localStorage.setItem(REVIEW_QUEUE_STORAGE_KEY, JSON.stringify(sess));
  } catch (err) {
    if (window.CS && window.CS.reportError) window.CS.reportError("review-queue:save", err);
    if (window.CS && window.CS.showStorageWarning)
      window.CS.showStorageWarning("Could not save daily review session state.");
  }
}

/**
 * @param {Record<string, any>} data
 * @returns {Promise<{ queue: Array<Record<string, any>>, counts: { mistakes: number, flashcards: number, weakUnits: number } }>}
 */
function buildDailyReviewPlan(data) {
  const prog = window.CS.getProgress();
  const theoryCourses = data.courses.courses.filter(function (/** @type {Record<string, any>} */ c) {
    return c.type === "Theory";
  });
  return Promise.all(
    theoryCourses.map(function (/** @type {Record<string, any>} */ c) {
      return window.CS.ensureUnitLoaded ? window.CS.ensureUnitLoaded(c.code) : Promise.resolve(data.units[c.code]);
    })
  ).then(function () {
    const rankedUnits = rankStudyUnits(theoryCourses, data.units, prog);
    /** @type {string[]} */
    const topWeakCodes = [];
    rankedUnits.slice(0, 6).forEach(function (ru) {
      if (topWeakCodes.indexOf(ru.course) === -1) topWeakCodes.push(ru.course);
    });
    const coursesToLoad = topWeakCodes.slice(0, 3);
    return Promise.all(
      coursesToLoad.map(function (c) {
        return window.CS.ensureMcqLoaded(c);
      })
    ).then(function (pools) {
      /** @type {Record<string, any>} */
      const mcqMap = {};
      pools.forEach(function (pool, idx) {
        mcqMap[coursesToLoad[idx]] = pool;
      });
      return assembleReviewQueue(rankedUnits, prog, mcqMap, Date.now());
    });
  });
}

/**
 * @param {HTMLElement} host
 * @param {Record<string, any>} sess
 * @param {Record<string, any>} data
 * @returns {void}
 */
function renderActiveReviewRunner(host, sess, data) {
  const esc = window.CS.escapeHtml;
  if (reviewTimerId) {
    clearInterval(reviewTimerId);
    reviewTimerId = null;
  }
  let revealed = false;
  let answered = false;

  /** @param {number} sec */
  function formatClock(sec) {
    const s = Math.max(0, sec);
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }

  function drawItem() {
    if (sess.index >= sess.queue.length || sess.remainingSec <= 0) {
      if (reviewTimerId) {
        clearInterval(reviewTimerId);
        reviewTimerId = null;
      }
      sess.active = false;
      sess.completed = true;
      saveReviewSession(sess);
      host.innerHTML =
        '<div class="card">' +
        '<div class="callout callout--ok">' +
        "<h3>Review Session Complete</h3>" +
        '<p style="margin-top:6px">Completed ' +
        sess.index +
        " of " +
        sess.queue.length +
        " items (" +
        sess.correctCount +
        " marked known).</p>" +
        '<div class="row-wrap" style="margin-top:12px">' +
        '<button type="button" id="closeDailyReviewDoneBtn" class="btn btn--primary">Back to Overview</button>' +
        '<a class="btn btn--secondary" href="pages/progress.html">View Progress Report</a>' +
        "</div>" +
        "</div>" +
        "</div>";
      const doneBtn = document.getElementById("closeDailyReviewDoneBtn");
      if (doneBtn)
        doneBtn.addEventListener("click", function () {
          renderDailyReviewQueue(data);
        });
      return;
    }

    const item = sess.queue[sess.index];
    const pct = Math.round(((sess.index + 1) / Math.max(1, sess.queue.length)) * 100);
    host.innerHTML =
      '<div class="card" role="region" aria-label="Active Daily Review Session">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      '<div class="row-wrap">' +
      '<span class="badge badge--accent">' +
      esc(item.source) +
      "</span>" +
      '<span class="mono muted" style="font-size:0.875rem">' +
      esc(item.course) +
      " · Unit " +
      esc(item.unit) +
      " · Item " +
      (sess.index + 1) +
      " of " +
      sess.queue.length +
      "</span>" +
      "</div>" +
      '<div class="row-wrap">' +
      '<span id="dailyReviewClock" class="badge badge--neutral mono" aria-live="off">' +
      formatClock(sess.remainingSec) +
      "</span>" +
      '<button type="button" id="exitDailyReviewBtn" class="btn btn--sm btn--secondary">Save &amp; Exit</button>' +
      "</div>" +
      "</div>" +
      '<div class="progress-track" style="margin-top:10px"><div class="progress-fill" style="width:' +
      pct +
      '%"></div></div>' +
      '<div class="stack" style="margin-top:14px">' +
      '<p style="font-size:1.0625rem;font-weight:600">' +
      window.CS.formatMath(item.prompt, item.course) +
      "</p>" +
      (item.kind === "mcq" && item.options.length
        ? '<div id="drMcqOpts" class="quiz-options">' +
          item.options
            .map(function (/** @type {string} */ opt, /** @type {number} */ oi) {
              return (
                '<label class="quiz-opt"><input type="radio" name="drOpt" value="' +
                oi +
                '"><span>' +
                window.CS.formatMath(opt, item.course) +
                "</span></label>"
              );
            })
            .join("") +
          "</div>" +
          '<div id="drMcqFeedback" class="quiz-exp" hidden></div>' +
          '<div class="row-wrap">' +
          '<button type="button" id="drCheckMcqBtn" class="btn btn--primary">Check Answer</button>' +
          '<button type="button" id="drNextBtn" class="btn btn--secondary" disabled>Next Item</button>' +
          "</div>"
        : revealed
          ? '<div class="callout callout--accent"><p>' +
            window.CS.formatMath(item.back, item.course) +
            "</p></div>" +
            '<div class="row-wrap">' +
            '<button type="button" id="drAgainBtn" class="btn btn--secondary">Needs Review</button>' +
            '<button type="button" id="drKnownBtn" class="btn btn--primary">Got It</button>' +
            "</div>"
          : '<div class="row-wrap">' +
            '<button type="button" id="drRevealBtn" class="btn btn--primary">Show Answer</button>' +
            '<button type="button" id="drSkipCardBtn" class="btn btn--secondary">Skip</button>' +
            "</div>") +
      "</div>" +
      "</div>";

    const exitBtn = document.getElementById("exitDailyReviewBtn");
    if (exitBtn)
      exitBtn.addEventListener("click", function () {
        if (reviewTimerId) {
          clearInterval(reviewTimerId);
          reviewTimerId = null;
        }
        sess.active = false;
        saveReviewSession(sess);
        renderDailyReviewQueue(data);
      });

    if (item.kind === "mcq" && item.options.length) {
      const checkBtn = /** @type {HTMLButtonElement|null} */ (document.getElementById("drCheckMcqBtn"));
      const nextBtn = /** @type {HTMLButtonElement|null} */ (document.getElementById("drNextBtn"));
      if (checkBtn)
        checkBtn.addEventListener("click", function () {
          if (answered) return;
          const checked = /** @type {HTMLInputElement|null} */ (host.querySelector('input[name="drOpt"]:checked'));
          if (!checked) {
            window.CS.toast("Select an option first.");
            return;
          }
          answered = true;
          const chosen = Number(checked.value);
          const ok = chosen === item.answer;
          if (ok) sess.correctCount += 1;
          if (item.source === "Mistake Vault" && window.CS.reviewMistake) {
            window.CS.reviewMistake(item.sourceId, ok);
          } else if (!ok && window.CS.recordMistake) {
            window.CS.recordMistake({
              id: item.sourceId,
              course: item.course,
              unit: item.unit,
              question: item.prompt,
              options: item.options,
              answer: item.answer,
              explanation: item.explanation
            });
          }
          const fb = document.getElementById("drMcqFeedback");
          if (fb) {
            fb.hidden = false;
            fb.innerHTML = ok
              ? '<strong style="color:var(--ok)">Correct.</strong> ' +
                window.CS.formatMath(item.explanation, item.course)
              : '<strong style="color:var(--err)">Incorrect.</strong> Answer: <strong>' +
                window.CS.formatMath(item.options[item.answer], item.course) +
                "</strong>. " +
                window.CS.formatMath(item.explanation, item.course);
          }
          checkBtn.disabled = true;
          if (nextBtn) nextBtn.disabled = false;
          saveReviewSession(sess);
        });
      if (nextBtn)
        nextBtn.addEventListener("click", function () {
          sess.index += 1;
          revealed = false;
          answered = false;
          saveReviewSession(sess);
          drawItem();
        });
    } else {
      const revBtn = document.getElementById("drRevealBtn");
      if (revBtn)
        revBtn.addEventListener("click", function () {
          revealed = true;
          drawItem();
        });
      const skipBtn = document.getElementById("drSkipCardBtn");
      if (skipBtn)
        skipBtn.addEventListener("click", function () {
          sess.index += 1;
          revealed = false;
          saveReviewSession(sess);
          drawItem();
        });
      /** @param {boolean} known */
      const rateCard = function (known) {
        if (known) sess.correctCount += 1;
        const p = window.CS.getProgress();
        const curBox = (p.flashcards[item.sourceId] && p.flashcards[item.sourceId].box) || 1;
        const nextBox = known ? Math.min(5, curBox + 1) : 1;
        const hours = [0, 0.02, 12, 48, 120, 240][nextBox];
        p.flashcards[item.sourceId] = { box: nextBox, due: Date.now() + hours * 3600000 };
        window.CS.saveProgress(p);
        sess.index += 1;
        revealed = false;
        saveReviewSession(sess);
        drawItem();
      };
      const knownBtn = document.getElementById("drKnownBtn");
      const againBtn = document.getElementById("drAgainBtn");
      if (knownBtn)
        knownBtn.addEventListener("click", function () {
          rateCard(true);
        });
      if (againBtn)
        againBtn.addEventListener("click", function () {
          rateCard(false);
        });
    }
  }

  drawItem();
  reviewTimerId = setInterval(function () {
    if (sess.remainingSec <= 0) {
      drawItem();
      return;
    }
    sess.remainingSec -= 1;
    const clk = document.getElementById("dailyReviewClock");
    if (clk) clk.textContent = formatClock(sess.remainingSec);
    if (sess.remainingSec % 15 === 0) saveReviewSession(sess);
  }, 1000);
}

/**
 * Render the Daily Review Queue card and active 20-minute session runner.
 * @param {Record<string, any>} data
 * @returns {void}
 */
export function renderDailyReviewQueue(data) {
  const esc = window.CS.escapeHtml;
  const host = document.getElementById("dailyReviewHost");
  if (!host) return;
  buildDailyReviewPlan(data)
    .then(function (plan) {
      const saved = readSavedReviewSession();
      if (saved && saved.active && !saved.completed) {
        renderActiveReviewRunner(host, saved, data);
        return;
      }
      const isDoneToday = !!(saved && saved.completed);
      const qLen = plan.queue.length;
      const statusMsg =
        plan.counts.mistakes === 0 && plan.counts.weakUnits === 0
          ? "Starter review pack ready (" + qLen + " curated cards and questions across Semester-1)."
          : plan.counts.mistakes +
            " Mistake Vault · " +
            Math.min(plan.counts.flashcards, 5) +
            " Due Flashcards · " +
            plan.counts.weakUnits +
            " Weak Units below 70%.";

      host.innerHTML =
        '<div class="card" aria-label="Today\'s Unified Review Queue">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">' +
        '<div class="stack" style="gap:4px">' +
        '<div class="row-wrap"><span class="badge badge--accent">Today\'s Review</span><span class="mono muted" style="font-size:0.875rem">' +
        esc(getLocalDateKey()) +
        " · " +
        qLen +
        " items queued</span></div>" +
        "<h3>Unified Daily Review Session</h3>" +
        '<p class="muted" style="font-size:0.9375rem">' +
        esc(statusMsg) +
        "</p>" +
        "</div>" +
        '<div class="row-wrap">' +
        '<button type="button" id="startDailyReviewBtn" class="btn btn--primary">' +
        (isDoneToday ? "Restart 20-minute session" : "Start 20-minute session") +
        "</button>" +
        '<a class="btn btn--secondary" href="#daily5Host">Jump to Daily 5</a>' +
        "</div>" +
        "</div>" +
        (isDoneToday
          ? '<div class="callout callout--ok" style="margin-top:12px"><strong>Today\'s review completed (' +
            saved.correctCount +
            "/" +
            saved.queue.length +
            " confident).</strong> Your Mistake Vault and Flashcard boxes are updated.</div>"
          : "") +
        "</div>";

      const startBtn = document.getElementById("startDailyReviewBtn");
      if (startBtn) {
        startBtn.addEventListener("click", function () {
          const newSess = {
            schema_version: 1,
            date: getLocalDateKey(),
            active: true,
            completed: false,
            index: 0,
            correctCount: 0,
            remainingSec: 20 * 60,
            queue: plan.queue
          };
          saveReviewSession(newSess);
          renderActiveReviewRunner(host, newSess, data);
        });
      }
    })
    .catch(function (err) {
      if (window.CS && window.CS.reportError) window.CS.reportError("home:daily-review", err);
    });
}
