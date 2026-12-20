import { getCourseShort } from "../core/search.js";

/**
 * Render the printable Quick Glance exam sheet across selected or all courses.
 * @param {Record<string, any>} data
 * @returns {void}
 */
export function renderQuickGlance(data) {
  const esc = window.CS.escapeHtml;
  const fmt = window.CS.formatMath;
  const sel = /** @type {HTMLSelectElement|null} */ (document.getElementById("qgCourseFilter"));
  const container = document.getElementById("qgContainer");
  const printBtn = document.getElementById("qgPrintBtn");
  if (printBtn)
    printBtn.addEventListener("click", function () {
      window.print();
    });
  if (sel) {
    sel.innerHTML =
      '<option value="all">All 10 Semester-1 Courses</option>' +
      data.courses.courses
        .map(function (/** @type {Record<string, any>} */ c) {
          return (
            '<option value="' +
            esc(c.code) +
            '">' +
            esc(getCourseShort(c)) +
            " · " +
            esc(c.code) +
            " — " +
            esc(c.title) +
            "</option>"
          );
        })
        .join("");
    sel.addEventListener("change", renderQg);
  }

  function renderQg() {
    if (!container) return;
    const filter = sel ? sel.value : "all";
    const prof = window.CS.getProgress().studentProfile || { name: "", roll: "" };
    const list = data.courses.courses.filter(function (/** @type {Record<string, any>} */ c) {
      return filter === "all" || c.code === filter;
    });
    const headBanner =
      prof.name || prof.roll
        ? '<div class="print-only callout" style="margin-bottom:16px"><strong>CBIT R26 Semester-1 Quick Glance</strong> · Student: ' +
          esc(prof.name || "—") +
          " · Roll No: " +
          esc(prof.roll || "—") +
          "</div>"
        : "";
    container.innerHTML =
      headBanner +
      list
        .map(function (/** @type {Record<string, any>} */ c) {
          const uData = data.units[c.code];
          if (!uData) return "";
          const cShort = getCourseShort(c);
          const orderedUnits = (uData.units || [])
            .slice()
            .sort(function (/** @type {Record<string, any>} */ a, /** @type {Record<string, any>} */ b) {
              return Number(a.unit) - Number(b.unit);
            });
          return (
            '<section class="card" style="margin-bottom:24px">' +
            '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:12px;border-bottom:1px solid var(--line);padding-bottom:12px">' +
            '<div><span class="subject-short">' +
            esc(cShort) +
            '</span> <span class="mono badge badge--accent">' +
            esc(c.code) +
            '</span> <h2 style="display:inline;margin-left:8px;font-size:1.35rem">' +
            esc(c.title) +
            "</h2></div>" +
            '<div class="row-wrap no-print">' +
            '<button type="button" class="btn btn--sm btn--secondary" data-qg-share="' +
            esc(c.code) +
            '">Share PNG</button>' +
            '<a class="btn btn--sm btn--secondary" href="' +
            esc(c.code) +
            '.html">Open full subject</a>' +
            "</div>" +
            "</div>" +
            '<div id="qgAudio-' +
            esc(c.code) +
            '" class="no-print" style="margin-top:8px"></div>' +
            '<div class="grid-2" style="margin-top:8px">' +
            orderedUnits
              .map(function (/** @type {Record<string, any>} */ u) {
                return (
                  '<div class="glance-box"><h4>' +
                  esc(u.title) +
                  "</h4><ul>" +
                  u.quickGlance
                    .map(function (/** @type {string} */ g) {
                      return "<li>" + fmt(g, c.code) + "</li>";
                    })
                    .join("") +
                  "</ul></div>"
                );
              })
              .join("") +
            "</div>" +
            "</section>"
          );
        })
        .join("");

    list.forEach(function (/** @type {Record<string, any>} */ c) {
      const uData = data.units[c.code];
      const aHost = document.getElementById("qgAudio-" + c.code);
      if (aHost && uData && window.CS_TOOLS && window.CS_TOOLS.renderAudioBar) {
        /** @type {string[]} */
        const segs = [];
        uData.units.forEach(function (/** @type {Record<string, any>} */ u) {
          segs.push(u.title + ". " + (u.quickGlance || []).join(". "));
        });
        window.CS_TOOLS.renderAudioBar(aHost, segs, { label: "Listen " + getCourseShort(c) });
      }
    });

    container.querySelectorAll("[data-qg-share]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const cc = btn.getAttribute("data-qg-share") || "";
        const cObj = data.courses.courses.find(function (/** @type {Record<string, any>} */ x) {
          return x.code === cc;
        });
        const uData = data.units[cc];
        if (!cObj || !uData || !window.CS_TOOLS || !window.CS_TOOLS.shareStudyCard) return;
        const pts = uData.units.map(function (/** @type {Record<string, any>} */ u) {
          return "U" + u.unit + ": " + ((u.quickGlance && u.quickGlance[0]) || u.title);
        });
        window.CS_TOOLS.shareStudyCard({
          badge: getCourseShort(cObj) + " · " + cc + " QUICK GLANCE",
          title: cObj.title,
          lines: pts.slice(0, 6),
          url: location.href.split("?")[0].replace("quick-glance.html", cc + ".html"),
          filename: cc + "-quick-glance"
        });
      });
    });
  }
  renderQg();
}
