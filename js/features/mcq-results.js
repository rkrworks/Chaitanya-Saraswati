import { computeWeakUnits, shuffleArray } from "../logic/quiz-engine.js";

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
 * Filter and optionally shuffle display questions & option ordering.
 * @param {Array<Record<string, any>>} allQuestions
 * @param {Array<Record<string, any>>|null} customPool
 * @param {boolean} onlyBookmarked
 * @param {string} selectedUnit
 * @param {boolean} shuffleMode
 * @returns {Array<{ id: string, unit: number, topic: string, difficulty: string, question: string, options: string[], answer: number, explanation: string }>}
 */
export function buildDisplayQuestions(allQuestions, customPool, onlyBookmarked, selectedUnit, shuffleMode) {
  let base = customPool
    ? customPool.slice()
    : allQuestions.filter(function (/** @type {Record<string, any>} */ q) {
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

/**
 * Render the post-submit MCQ score card and wire auto-drill, share, and retry handlers.
 * @param {{ resEl: HTMLElement|null, panelEl: HTMLElement, code: string, course: Record<string, any>, unitData: Record<string, any>, scored: Record<string, any>, qsLen: number, elapsed: number, confidenceMode: boolean, wrongOriginals: Array<Record<string, any>>, onAutoDrill: () => void, onRetryWrong: (wrong: Array<Record<string, any>>) => void }} opts
 * @returns {void}
 */
export function renderMcqResultPanel(opts) {
  const {
    resEl,
    panelEl,
    code,
    course,
    unitData,
    scored,
    qsLen,
    elapsed,
    confidenceMode,
    wrongOriginals,
    onAutoDrill,
    onRetryWrong
  } = opts;
  if (!resEl) return;

  resEl.innerHTML =
    '<div class="callout ' +
    (scored.pct >= 70 ? "callout--ok" : "callout--warn") +
    '">' +
    "<h3>Score: " +
    scored.score +
    " / " +
    qsLen +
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
      onAutoDrill();
      panelEl.scrollIntoView({ behavior: "smooth" });
    });
  }
  const shareMcqBtn = document.getElementById("shareMcqCardBtn");
  if (shareMcqBtn && window.CS_TOOLS && window.CS_TOOLS.shareStudyCard) {
    shareMcqBtn.addEventListener("click", function () {
      window.CS_TOOLS.shareStudyCard({
        badge: code + " MCQ QUIZ",
        title: course.title,
        highlight: scored.score + "/" + qsLen + " (" + scored.pct + "%)",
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
      onRetryWrong(wrongOriginals);
    });
  }
  resEl.scrollIntoView({ behavior: "smooth" });
}
