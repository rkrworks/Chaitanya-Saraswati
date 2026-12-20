import { getCourseShort, getScrollBehavior } from "../core/search.js";

/**
 * Render branch selector cards and syllabus comparison table on the Home page.
 * @param {{ data: Record<string, any>, activeBranch: string, branchGrid: HTMLElement|null, onSelectBranch: (id: string) => void }} opts
 * @returns {void}
 */
export function renderBranchesSection(opts) {
  const esc = window.CS.escapeHtml;
  const { data, activeBranch, branchGrid, onSelectBranch } = opts;
  if (!branchGrid) return;

  branchGrid.innerHTML = data.courses.branches
    .map(function (/** @type {Record<string, any>} */ b) {
      const isSelected = b.id === activeBranch;
      const badgeClass = b.status === "loaded" ? "badge--ok" : "badge--warn";
      return (
        '<button type="button" class="card ' +
        (isSelected ? "is-selected" : "") +
        '" data-branch="' +
        esc(b.id) +
        '" aria-pressed="' +
        (isSelected ? "true" : "false") +
        '">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%">' +
        '<span class="mono" style="font-size:1.125rem;font-weight:600">' +
        esc(b.short) +
        "</span>" +
        '<span class="badge ' +
        badgeClass +
        '">' +
        esc(b.statusLabel) +
        "</span>" +
        "</div>" +
        '<p style="font-weight:500">' +
        esc(b.name) +
        "</p>" +
        '<p class="muted" style="font-size:0.875rem">Open Semester-1 course list</p>' +
        "</button>"
      );
    })
    .join("");

  branchGrid.querySelectorAll("button[data-branch]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      const chosen = btn.getAttribute("data-branch") || "IT";
      const p = window.CS.getProgress();
      p.selectedBranch = chosen;
      window.CS.saveProgress(p);
      onSelectBranch(chosen);
      const target = document.getElementById("courses");
      if (target) target.scrollIntoView({ behavior: getScrollBehavior() });
    });
  });

  const cmpHost = document.getElementById("branchComparisonHost");
  if (cmpHost) {
    const branches = data.courses.branches;
    const rows = data.courses.courses
      .map(function (/** @type {Record<string, any>} */ c) {
        const cShort = getCourseShort(c);
        return (
          '<tr><th scope="row" class="mono">' +
          esc(c.code) +
          ' <span class="subject-short">' +
          esc(cShort) +
          "</span></th><td>" +
          esc(c.title) +
          "</td>" +
          branches
            .map(function (/** @type {Record<string, any>} */ b) {
              const ok = b.status === "loaded" && c.branches.indexOf(b.id) !== -1;
              return '<td class="num">' + (ok ? "Loaded" : "[Scheme pending upload]") + "</td>";
            })
            .join("") +
          "</tr>"
        );
      })
      .join("");
    cmpHost.innerHTML =
      '<details class="card">' +
      '<summary style="cursor:pointer;font-weight:600">Branch Syllabus Comparison Matrix (CSE / IT / CIC / CSM / CSE-IoT / AI&amp;DS)</summary>' +
      '<div class="table-wrap" style="margin-top:12px"><table><caption>R26 Semester-1 Branch Course Mapping</caption><thead><tr><th scope="col">Code</th><th scope="col">Course</th>' +
      branches
        .map(function (/** @type {Record<string, any>} */ b) {
          return '<th scope="col" class="num">' + esc(b.short) + "</th>";
        })
        .join("") +
      "</tr></thead><tbody>" +
      rows +
      "</tbody></table></div>" +
      "</details>";
  }
}

/** @param {Record<string, any>} c */
function courseCardHtml(c) {
  const esc = window.CS.escapeHtml;
  const comp = window.CS.getCourseCompletion(c.code);
  const ready = window.CS.getCourseReadiness(c.code);
  const hrs = c.type === "Theory" ? c.L + "L hrs/wk" : (c.P || c.D) + (c.D ? "D" : "P") + " hrs/wk";
  const cShort = getCourseShort(c);
  return (
    '<a class="card" href="pages/' +
    esc(c.code) +
    '.html">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
    '<span class="row-wrap" style="gap:6px"><span class="subject-short">' +
    esc(cShort) +
    '</span><span class="mono badge badge--accent">' +
    esc(c.code) +
    "</span></span>" +
    '<span class="badge ' +
    (ready.score >= 70 ? "badge--ok" : "badge--neutral") +
    ' mono">Ready ' +
    ready.score +
    "%</span>" +
    '<span class="mono muted" style="font-size:0.875rem">' +
    esc(c.credits) +
    " cr</span>" +
    "</div>" +
    "<h3>" +
    esc(c.title) +
    "</h3>" +
    '<div class="meta-row">' +
    "<span>" +
    esc(hrs) +
    "</span>" +
    "<span>CIE " +
    esc(c.cie) +
    " / SEE " +
    esc(c.see) +
    "</span>" +
    "</div>" +
    '<div style="margin-top:auto;padding-top:8px">' +
    '<div style="display:flex;justify-content:space-between;font-size:0.8125rem;margin-bottom:4px">' +
    '<span class="muted">Units</span>' +
    '<span class="mono">' +
    comp.done +
    "/" +
    comp.total +
    " (" +
    comp.pct +
    "%)</span>" +
    "</div>" +
    '<div class="progress-track"><div class="progress-fill" style="width:' +
    comp.pct +
    '%"></div></div>' +
    "</div>" +
    "</a>"
  );
}

/**
 * Render branch banner and theory/practical course cards on Home page.
 * @param {Record<string, any>} data
 * @param {string} activeBranch
 * @param {HTMLElement|null} branchBanner
 * @param {HTMLElement|null} theoryGrid
 * @param {HTMLElement|null} practicalGrid
 * @returns {void}
 */
export function renderCoursesSection(data, activeBranch, branchBanner, theoryGrid, practicalGrid) {
  const esc = window.CS.escapeHtml;
  const bObj =
    data.courses.branches.find(function (/** @type {Record<string, any>} */ b) {
      return b.id === activeBranch;
    }) || data.courses.branches[0];
  if (branchBanner) {
    const cls = bObj.status === "loaded" ? "callout callout--ok" : "callout callout--warn";
    branchBanner.className = cls;
    branchBanner.innerHTML =
      "<strong>" +
      esc(bObj.name) +
      " (" +
      esc(bObj.short) +
      ") — " +
      esc(bObj.statusLabel) +
      '</strong><p style="margin-top:4px;font-size:0.9375rem">' +
      esc(bObj.note) +
      "</p>";
  }
  const list = data.courses.courses;
  if (theoryGrid) {
    theoryGrid.innerHTML = list
      .filter(function (/** @type {Record<string, any>} */ c) {
        return c.type === "Theory";
      })
      .map(courseCardHtml)
      .join("");
  }
  if (practicalGrid) {
    practicalGrid.innerHTML = list
      .filter(function (/** @type {Record<string, any>} */ c) {
        return c.type === "Practical";
      })
      .map(courseCardHtml)
      .join("");
  }
}

/**
 * Render preview cards for official PYQs & model papers on Home page.
 * @param {Record<string, any>} data
 * @param {HTMLElement|null} pyqPreview
 * @returns {void}
 */
export function renderPyqPreviewSection(data, pyqPreview) {
  if (!pyqPreview || !data.pyq) return;
  const esc = window.CS.escapeHtml;
  const official = data.pyq.officialPapers.slice(0, 4);
  const samples = data.pyq.samplePapers.slice(0, 2);
  const allCourses = data.courses && data.courses.courses;
  const cards = official
    .map(function (/** @type {Record<string, any>} */ p) {
      const pShort = getCourseShort(p.course, allCourses);
      return (
        '<a class="card" href="' +
        esc(p.file) +
        '" target="_blank" rel="noopener">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
        '<span class="row-wrap" style="gap:6px">' +
        (pShort ? '<span class="subject-short">' + esc(pShort) + "</span>" : "") +
        '<span class="mono badge badge--ok">' +
        esc(p.course) +
        "</span></span>" +
        '<span class="badge badge--neutral">' +
        esc(p.regulation) +
        " · " +
        esc(p.session) +
        "</span>" +
        "</div>" +
        "<h3>" +
        esc(p.title) +
        "</h3>" +
        '<p class="muted" style="font-size:0.875rem">Legacy code ' +
        esc(p.legacyCode) +
        " · " +
        esc(p.mappedUnits) +
        "</p>" +
        "</a>"
      );
    })
    .concat(
      samples.map(function (/** @type {Record<string, any>} */ s) {
        const sShort = getCourseShort(s.course, allCourses);
        return (
          '<a class="card" href="pages/pyq.html#' +
          esc(s.id) +
          '">' +
          '<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
          '<span class="row-wrap" style="gap:6px">' +
          (sShort ? '<span class="subject-short">' + esc(sShort) + "</span>" : "") +
          '<span class="mono badge badge--warn">' +
          esc(s.course) +
          "</span></span>" +
          '<span class="badge badge--warn">Sample (not official PYQ)</span>' +
          "</div>" +
          "<h3>" +
          esc(s.title) +
          "</h3>" +
          '<p class="muted" style="font-size:0.875rem">' +
          esc(s.label) +
          "</p>" +
          "</a>"
        );
      })
    );
  pyqPreview.innerHTML = cards.join("");
}

/**
 * Render the OS-aware native download CTA banner on Home page.
 */
export function renderDownloadStripSection() {
  const esc = window.CS.escapeHtml;
  const host = document.getElementById("homeDownloadStrip");
  if (!host) return;
  const os = window.CSPlatform && window.CSPlatform.getOS ? window.CSPlatform.getOS() : "web";
  /** @type {Record<string, { title: string, btn: string }>} */
  const labels = {
    windows: { title: "Windows PC App (.exe / .msi)", btn: "Get Windows Installer" },
    macos: { title: "macOS Universal App (.dmg)", btn: "Get macOS App" },
    linux: { title: "Linux App (.AppImage / .deb / .rpm)", btn: "Get Linux Package" },
    android: { title: "Android App (.apk & Play Store)", btn: "Get Android App" },
    ios: { title: "iOS & iPadOS App + Safari Offline", btn: "Get iOS / PWA Guide" },
    web: { title: "Desktop & Mobile Native Apps", btn: "Download PC & Mobile Apps" }
  };
  const rec = labels[os] || labels.web;
  host.innerHTML =
    '<div class="download-strip">' +
    '<div class="stack" style="gap:4px">' +
    '<div class="row-wrap"><span class="badge badge--accent">' +
    esc(rec.title) +
    '</span><span class="muted" style="font-size:0.875rem">Windows · macOS · Linux · Android · iOS</span></div>' +
    "<strong>Study 100% offline anywhere with all 10 courses, 400 MCQs, and 186 files.</strong>" +
    "</div>" +
    '<div class="os-pill-row">' +
    '<a class="btn btn--primary" href="pages/downloads.html">' +
    esc(rec.btn) +
    "</a>" +
    '<a class="btn btn--secondary" href="pages/quick-glance.html">Open Quick Glance</a>' +
    "</div>" +
    "</div>";
}
