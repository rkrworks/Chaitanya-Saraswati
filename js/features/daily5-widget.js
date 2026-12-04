import { getLocalDateKey, seededRand } from "../logic/daily-review.js";

/**
 * Render the Daily 5 Cross-Subject Micro-Challenge widget on the home page.
 * @param {() => void} [onStreakUpdated]
 * @returns {void}
 */
export function renderDaily5(onStreakUpdated) {
  const esc = window.CS.escapeHtml;
  const host = document.getElementById("daily5Host");
  if (!host) return;
  const today = getLocalDateKey();
  const theoryCodes = ["26MTC01", "26PYC01", "26CSC01", "26EGC01", "26ECC40"];
  Promise.all(
    theoryCodes.map(function (c) {
      return window.CS.ensureMcqLoaded(c);
    })
  )
    .then(function (pools) {
      const rand = seededRand("CS-DAILY5-" + today);
      /** @type {Array<Record<string, any>>} */
      const dailyQs = [];
      pools.forEach(function (pool, idx) {
        const list = (pool && pool.questions) || [];
        if (!list.length) return;
        const pick = list[Math.floor(rand() * list.length)];
        dailyQs.push(Object.assign({ course: theoryCodes[idx] }, pick));
      });
      if (!dailyQs.length) return;

      const p = window.CS.getProgress();
      const saved = p.daily5 && p.daily5[today];
      let html =
        '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
        "<div>" +
        '<div class="eyebrow" style="margin-bottom:2px">Synced Calendar Seed · ' +
        esc(today) +
        "</div>" +
        "<h3>Daily 5 Cross-Subject Micro-Challenge</h3>" +
        "</div>" +
        '<span class="badge badge--accent mono">5 Theory Subjects</span>' +
        "</div>";

      if (saved) {
        html +=
          '<div class="callout callout--ok">' +
          "<strong>Today's Daily 5 Completed: " +
          saved.score +
          " / " +
          saved.total +
          " " +
          esc(saved.squares) +
          "</strong>" +
          '<div class="row-wrap" style="margin-top:10px">' +
          '<button type="button" id="d5CopyShareBtn" class="btn btn--sm btn--primary">Copy Score for WhatsApp</button>' +
          "</div>" +
          "</div>" +
          "</div>";
        host.innerHTML = html;
        const shareBtn = document.getElementById("d5CopyShareBtn");
        if (shareBtn) {
          shareBtn.addEventListener("click", function () {
            const msg =
              "Chaitanya Saraswati Daily 5 · " + today + " · " + saved.score + "/" + saved.total + " " + saved.squares;
            window.CS.copyText(msg, "Daily 5 Score");
          });
        }
        return;
      }

      html +=
        '<form id="daily5Form" class="stack">' +
        dailyQs
          .map(function (q, qi) {
            return (
              '<div class="quiz-card" style="margin-bottom:0">' +
              '<div class="mono muted" style="font-size:0.8125rem;margin-bottom:6px">Q' +
              (qi + 1) +
              " · " +
              esc(q.course) +
              " · Unit " +
              q.unit +
              "</div>" +
              '<p style="font-weight:500">' +
              window.CS.formatMath(q.question, q.course) +
              "</p>" +
              '<div class="quiz-options">' +
              q.options
                .map(function (/** @type {string} */ opt, /** @type {number} */ oi) {
                  return (
                    '<label class="quiz-opt"><input type="radio" name="d5_' +
                    qi +
                    '" value="' +
                    oi +
                    '"><span>' +
                    window.CS.formatMath(opt, q.course) +
                    "</span></label>"
                  );
                })
                .join("") +
              "</div>" +
              '<div class="quiz-exp" id="d5Exp-' +
              qi +
              '" hidden></div>' +
              "</div>"
            );
          })
          .join("") +
        '<div class="row-wrap"><button type="submit" class="btn btn--primary">Submit Daily 5</button></div>' +
        "</form>" +
        '<div id="daily5Result"></div></div>';
      host.innerHTML = html;

      const formEl = document.getElementById("daily5Form");
      if (formEl) {
        formEl.addEventListener("submit", function (e) {
          e.preventDefault();
          let score = 0;
          let squares = "";
          dailyQs.forEach(function (q, qi) {
            const checked = /** @type {HTMLInputElement|null} */ (
              host.querySelector('input[name="d5_' + qi + '"]:checked')
            );
            const chosen = checked ? Number(checked.value) : -1;
            const exp = document.getElementById("d5Exp-" + qi);
            const ok = chosen === q.answer;
            if (ok) {
              score++;
              squares += "\uD83D\uDFE9";
              if (exp) {
                exp.hidden = false;
                exp.innerHTML =
                  '<div><strong style="color:var(--ok)">Correct.</strong> ' +
                  window.CS.formatMath(q.explanation, q.course) +
                  "</div>";
              }
            } else {
              squares += "\uD83D\uDFE5";
              if (window.CS.recordMistake) window.CS.recordMistake(q);
              if (exp) {
                exp.hidden = false;
                exp.innerHTML =
                  '<div><strong style="color:var(--err)">Incorrect.</strong> Answer: <strong>' +
                  window.CS.formatMath(q.options[q.answer], q.course) +
                  "</strong>. " +
                  window.CS.formatMath(q.explanation, q.course) +
                  "</div>";
              }
            }
          });
          const pr = window.CS.getProgress();
          pr.daily5[today] = { score: score, total: dailyQs.length, squares: squares, ts: new Date().toISOString() };
          pr.streak = pr.streak || { current: 0, longest: 0, lastDate: "", dailyGoal: 2, dailyLog: {} };
          pr.streak.dailyLog[today] = (pr.streak.dailyLog[today] || 0) + 1;
          if (pr.streak.lastDate !== today) {
            pr.streak.current = (pr.streak.current || 0) + 1;
            if (pr.streak.current > (pr.streak.longest || 0)) pr.streak.longest = pr.streak.current;
            pr.streak.lastDate = today;
          }
          window.CS.saveProgress(pr);
          const shareTxt =
            "Chaitanya Saraswati Daily 5 · " + today + " · " + score + "/" + dailyQs.length + " " + squares;
          const resEl = document.getElementById("daily5Result");
          if (resEl) {
            resEl.innerHTML =
              '<div class="callout callout--ok" style="margin-top:12px">' +
              "<strong>Score: " +
              score +
              " / " +
              dailyQs.length +
              " " +
              esc(squares) +
              " (Daily streak credited!)</strong>" +
              '<div class="row-wrap" style="margin-top:10px">' +
              '<button type="button" id="d5ShareLiveBtn" class="btn btn--sm btn--primary">Copy Score for WhatsApp</button>' +
              "</div>" +
              "</div>";
            const liveBtn = document.getElementById("d5ShareLiveBtn");
            if (liveBtn)
              liveBtn.addEventListener("click", function () {
                window.CS.copyText(shareTxt, "Daily 5 Score");
              });
          }
          if (typeof onStreakUpdated === "function") onStreakUpdated();
        });
      }
    })
    .catch(function (err) {
      if (window.CS && window.CS.reportError) window.CS.reportError("home:daily5-load", err);
    });
}
