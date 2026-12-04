import { escapeHtml } from "../core/escape.js";
import { buildWeeklyMetrics } from "../logic/analytics.js";

/**
 * Render the 7-day weekly study report card with SVG charts and PNG/text export.
 * @param {HTMLElement} weeklyHost
 * @param {Array<Record<string, any>>} courses
 * @param {Record<string, any>} p
 * @returns {void}
 */
export function renderWeeklyReport(weeklyHost, courses, p) {
  const esc = escapeHtml;
  const metrics = buildWeeklyMetrics(p, courses);
  const days = metrics.days;
  const barList = metrics.barList;

  const barSvgRows = barList
    .map(function (b, idx) {
      const y = 16 + idx * 32;
      const barW = b.minutes > 0 ? Math.max(10, Math.round((b.minutes / metrics.maxBar) * 260)) : 4;
      return (
        "<g>" +
        '<text x="0" y="' +
        (y + 14) +
        '">' +
        esc(b.code) +
        "</text>" +
        '<rect class="cs-bar-bg" x="88" y="' +
        y +
        '" width="260" height="18" rx="4"></rect>' +
        '<rect class="' +
        (b.minutes > 0 ? "cs-bar-fill" : "cs-bar-empty") +
        '" x="88" y="' +
        y +
        '" width="' +
        barW +
        '" height="18" rx="4"></rect>' +
        '<text x="358" y="' +
        (y + 14) +
        '">' +
        b.minutes +
        "m</text>" +
        "</g>"
      );
    })
    .join("");

  /** @type {string[]} */
  const pts = [];
  /** @type {string[]} */
  const dotEls = [];
  /** @type {string[]} */
  const dayLabels = [];
  days.forEach(function (d, i) {
    const px = 34 + i * 58;
    dayLabels.push('<text x="' + (px - 12) + '" y="146">' + esc(d.shortLabel) + "</text>");
    if (d.accuracy !== null) {
      const py = 114 - Math.round((d.accuracy / 100) * 92);
      pts.push(px + "," + py);
      dotEls.push('<circle class="cs-line-dot" cx="' + px + '" cy="' + py + '" r="4.5"></circle>');
      dotEls.push('<text x="' + (px - 10) + '" y="' + Math.max(12, py - 9) + '">' + d.accuracy + "%</text>");
    }
  });
  const lineSvg =
    '<svg class="cs-report-svg" viewBox="0 0 420 156" role="img" aria-label="7-day quiz accuracy line chart">' +
    '<line class="cs-line-axis" x1="24" y1="22" x2="24" y2="120"></line>' +
    '<line class="cs-line-axis" x1="24" y1="120" x2="396" y2="120"></line>' +
    '<text x="0" y="26">100%</text>' +
    '<text x="4" y="122">0%</text>' +
    (pts.length > 1 ? '<polyline class="cs-line-path" points="' + pts.join(" ") + '"></polyline>' : "") +
    dotEls.join("") +
    dayLabels.join("") +
    "</svg>";

  const reportTextSummary = [
    "Chaitanya Saraswati — This Week (" + days[0].iso + " to " + days[6].iso + ")",
    "Focus time: " + metrics.weekMinutesTotal + " min across " + metrics.activeDaysCount + "/7 active days",
    "Quizzes completed: " +
      metrics.weekQuizCount +
      (metrics.weekAvgAcc !== null ? " (Avg accuracy: " + metrics.weekAvgAcc + "%)" : ""),
    "Streak: " + (p.streak ? p.streak.current : 0) + "d current (Best: " + (p.streak ? p.streak.longest : 0) + "d)",
    "Top courses: " +
      barList
        .slice(0, 4)
        .map(function (b) {
          return b.code + " " + b.minutes + "m";
        })
        .join(", ")
  ].join("\n");

  weeklyHost.innerHTML =
    '<article class="card" aria-labelledby="weeklyReportHeading">' +
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">' +
    "<div>" +
    '<span class="badge badge--accent mono">' +
    esc(days[0].iso) +
    " &ndash; " +
    esc(days[6].iso) +
    "</span>" +
    '<h2 id="weeklyReportHeading" style="margin-top:6px">This week</h2>' +
    '<p class="muted" style="font-size:0.9375rem">' +
    metrics.weekMinutesTotal +
    " focus mins · " +
    metrics.weekQuizCount +
    " quizzes (" +
    (metrics.weekAvgAcc !== null ? metrics.weekAvgAcc + "% avg accuracy" : "no quizzes logged yet") +
    ") · Streak " +
    (p.streak ? p.streak.current : 0) +
    "d (" +
    metrics.activeDaysCount +
    "/7 days active)" +
    "</p>" +
    "</div>" +
    '<div class="row-wrap no-print">' +
    '<button type="button" id="copyWeeklyReportBtn" class="btn btn--sm btn--secondary">Copy as text</button>' +
    '<button type="button" id="saveWeeklyReportPngBtn" class="btn btn--sm btn--primary">Save as PNG</button>' +
    "</div>" +
    "</div>" +
    '<div class="grid-2" style="margin-top:14px">' +
    '<div class="card" style="padding:14px">' +
    '<h3 style="font-size:1rem;margin-bottom:8px">Study Time per Course (min)</h3>' +
    '<svg class="cs-report-svg" viewBox="0 0 420 ' +
    (24 + barList.length * 32) +
    '" role="img" aria-label="Study minutes per course bar chart">' +
    barSvgRows +
    "</svg>" +
    "</div>" +
    '<div class="card" style="padding:14px">' +
    '<h3 style="font-size:1rem;margin-bottom:8px">7-Day Quiz Accuracy Trend</h3>' +
    lineSvg +
    "</div>" +
    "</div>" +
    '<table class="sr-only"><caption>Weekly Study Report Data</caption>' +
    '<thead><tr><th scope="col">Metric</th><th scope="col">Value</th></tr></thead>' +
    "<tbody>" +
    barList
      .map(function (b) {
        return '<tr><th scope="row">' + esc(b.code) + " Focus Minutes</th><td>" + b.minutes + " min</td></tr>";
      })
      .join("") +
    days
      .map(function (d) {
        return (
          '<tr><th scope="row">' +
          esc(d.iso) +
          " Accuracy</th><td>" +
          (d.accuracy !== null ? d.accuracy + "%" : "No quizzes") +
          "</td></tr>"
        );
      })
      .join("") +
    "</tbody>" +
    "</table>" +
    "</article>";

  const copyBtn = document.getElementById("copyWeeklyReportBtn");
  if (copyBtn)
    copyBtn.addEventListener("click", function () {
      window.CS.copyText(reportTextSummary, "Weekly report");
    });
  const pngBtn = document.getElementById("saveWeeklyReportPngBtn");
  if (pngBtn) {
    pngBtn.addEventListener("click", function () {
      if (window.CS_TOOLS && window.CS_TOOLS.renderStudyReportPng) {
        window.CS_TOOLS.renderStudyReportPng({
          title: "This week at a glance",
          subtitle: days[0].iso + " to " + days[6].iso + " · CBIT R26",
          kpis: [
            { value: metrics.weekMinutesTotal + "m", label: "Focus Minutes" },
            { value: metrics.weekAvgAcc !== null ? metrics.weekAvgAcc + "%" : "—", label: "7-Day Accuracy" },
            { value: ((p.streak && p.streak.current) || 0) + "d", label: "Current Streak" }
          ],
          bars: barList,
          days: days,
          footer: location.href
        });
      } else {
        window.CS.copyText(reportTextSummary, "Weekly report");
      }
    });
  }
}
