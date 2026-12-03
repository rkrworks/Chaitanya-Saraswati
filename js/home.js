(function () {
  function initHome() {
    if (!window.CS_DATA) return;
    const data = window.CS_DATA;
    const esc = window.CS.escapeHtml;
    const prog = window.CS.getProgress();
    let activeBranch = prog.selectedBranch || "IT";

    const branchGrid = document.getElementById("branchGrid");
    const branchBanner = document.getElementById("branchBanner");
    const theoryGrid = document.getElementById("theoryGrid");
    const practicalGrid = document.getElementById("practicalGrid");
    const pyqPreview = document.getElementById("homePyqGrid");
    const searchInput = document.getElementById("globalSearch");
    const searchResults = document.getElementById("searchResults");

    function renderBranches() {
      if (!branchGrid) return;
      branchGrid.innerHTML = data.courses.branches.map(function (b) {
        const isSelected = b.id === activeBranch;
        const badgeClass = b.status === "loaded" ? "badge--ok" : "badge--warn";
        return '<button type="button" class="card ' + (isSelected ? "is-selected" : "") + '" data-branch="' + esc(b.id) + '" aria-pressed="' + (isSelected ? "true" : "false") + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%">' +
            '<span class="mono" style="font-size:1.125rem;font-weight:600">' + esc(b.short) + '</span>' +
            '<span class="badge ' + badgeClass + '">' + esc(b.statusLabel) + '</span>' +
          '</div>' +
          '<p style="font-weight:500">' + esc(b.name) + '</p>' +
          '<p class="muted" style="font-size:0.875rem">Open Semester-1 course list</p>' +
        '</button>';
      }).join("");

      branchGrid.querySelectorAll("button[data-branch]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          activeBranch = btn.getAttribute("data-branch");
          const p = window.CS.getProgress();
          p.selectedBranch = activeBranch;
          window.CS.saveProgress(p);
          renderBranches();
          renderCourses();
          const target = document.getElementById("courses");
          if (target) target.scrollIntoView({ behavior: "smooth" });
        });
      });
    }

    function courseCardHtml(c) {
      const comp = window.CS.getCourseCompletion(c.code);
      const hrs = c.type === "Theory" ? (c.L + "L hrs/wk") : ((c.P || c.D) + (c.D ? "D" : "P") + " hrs/wk");
      return '<a class="card" href="pages/' + esc(c.code) + '.html">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
          '<span class="mono badge badge--accent">' + esc(c.code) + '</span>' +
          '<span class="mono muted" style="font-size:0.875rem">' + esc(c.credits) + ' cr</span>' +
        '</div>' +
        '<h3>' + esc(c.title) + '</h3>' +
        '<div class="meta-row">' +
          '<span>' + esc(hrs) + '</span>' +
          '<span>CIE ' + esc(c.cie) + ' / SEE ' + esc(c.see) + '</span>' +
        '</div>' +
        '<div style="margin-top:auto;padding-top:8px">' +
          '<div style="display:flex;justify-content:space-between;font-size:0.8125rem;margin-bottom:4px">' +
            '<span class="muted">Progress</span>' +
            '<span class="mono">' + comp.done + '/' + comp.total + ' (' + comp.pct + '%)</span>' +
          '</div>' +
          '<div class="progress-track"><div class="progress-fill" style="width:' + comp.pct + '%"></div></div>' +
        '</div>' +
      '</a>';
    }

    function renderCourses() {
      const bObj = data.courses.branches.find(function (b) { return b.id === activeBranch; }) || data.courses.branches[0];
      if (branchBanner) {
        const cls = bObj.status === "loaded" ? "callout callout--ok" : "callout callout--warn";
        branchBanner.className = cls;
        branchBanner.innerHTML = '<strong>' + esc(bObj.name) + ' (' + esc(bObj.short) + ') — ' + esc(bObj.statusLabel) + '</strong><p style="margin-top:4px;font-size:0.9375rem">' + esc(bObj.note) + '</p>';
      }
      const list = data.courses.courses;
      if (theoryGrid) {
        theoryGrid.innerHTML = list.filter(function (c) { return c.type === "Theory"; }).map(courseCardHtml).join("");
      }
      if (practicalGrid) {
        practicalGrid.innerHTML = list.filter(function (c) { return c.type === "Practical"; }).map(courseCardHtml).join("");
      }
    }

    function renderPyqPreview() {
      if (!pyqPreview) return;
      const official = data.pyq.officialPapers.slice(0, 4);
      const samples = data.pyq.samplePapers.slice(0, 2);
      const cards = official.map(function (p) {
        return '<a class="card" href="' + esc(p.file) + '" target="_blank" rel="noopener">' +
          '<div style="display:flex;justify-content:space-between;gap:8px">' +
            '<span class="mono badge badge--ok">' + esc(p.course) + '</span>' +
            '<span class="badge badge--neutral">' + esc(p.regulation) + ' · ' + esc(p.session) + '</span>' +
          '</div>' +
          '<h3>' + esc(p.title) + '</h3>' +
          '<p class="muted" style="font-size:0.875rem">Legacy code ' + esc(p.legacyCode) + ' · ' + esc(p.mappedUnits) + '</p>' +
        '</a>';
      }).concat(samples.map(function (s) {
        return '<a class="card" href="pages/pyq.html#' + esc(s.id) + '">' +
          '<div style="display:flex;justify-content:space-between;gap:8px">' +
            '<span class="mono badge badge--warn">' + esc(s.course) + '</span>' +
            '<span class="badge badge--warn">Sample (not official PYQ)</span>' +
          '</div>' +
          '<h3>' + esc(s.title) + '</h3>' +
          '<p class="muted" style="font-size:0.875rem">' + esc(s.label) + '</p>' +
        '</a>';
      }));
      pyqPreview.innerHTML = cards.join("");
    }

    function buildSearchIndex() {
      const items = [];
      data.courses.courses.forEach(function (c) {
        items.push({
          kind: "Course",
          code: c.code,
          title: c.code + " — " + c.title,
          text: (c.code + " " + c.title + " " + c.objectives.join(" ")).toLowerCase(),
          href: "pages/" + c.code + ".html"
        });
        const uData = data.units[c.code];
        if (uData && uData.units) {
          uData.units.forEach(function (u) {
            items.push({
              kind: "Unit",
              code: c.code,
              title: c.code + " · " + u.title,
              text: (c.code + " " + u.title + " " + u.syllabusTopics + " " + u.summary).toLowerCase(),
              href: "pages/" + c.code + ".html#units"
            });
            (u.questionBank || []).forEach(function (q) {
              items.push({
                kind: "Question",
                code: c.code,
                title: q.question,
                text: (c.code + " " + q.question + " " + q.hint).toLowerCase(),
                href: "pages/" + c.code + ".html#qb"
              });
            });
          });
        }
        const mData = data.mcq[c.code];
        if (mData && mData.questions) {
          mData.questions.forEach(function (q) {
            items.push({
              kind: "MCQ",
              code: c.code,
              title: q.question,
              text: (c.code + " " + q.topic + " " + q.question + " " + q.explanation).toLowerCase(),
              href: "pages/" + c.code + ".html#mcq"
            });
          });
        }
      });
      return items;
    }

    if (searchInput && searchResults) {
      const index = buildSearchIndex();
      searchInput.addEventListener("input", function () {
        const q = searchInput.value.trim().toLowerCase();
        if (q.length < 2) {
          searchResults.classList.remove("active");
          searchResults.innerHTML = "";
          return;
        }
        const hits = index.filter(function (it) { return it.text.indexOf(q) !== -1; }).slice(0, 14);
        if (!hits.length) {
          searchResults.innerHTML = '<div class="search-hit"><span class="muted">No matching courses, units, or questions found for "' + esc(searchInput.value) + '".</span></div>';
        } else {
          searchResults.innerHTML = hits.map(function (h) {
            return '<a class="search-hit" href="' + esc(h.href) + '">' +
              '<span><strong>' + esc(h.code) + '</strong> · ' + esc(h.title.length > 95 ? h.title.slice(0, 95) + "..." : h.title) + '</span>' +
              '<span class="badge badge--neutral">' + esc(h.kind) + '</span>' +
            '</a>';
          }).join("");
        }
        searchResults.classList.add("active");
      });
    }

    renderBranches();
    renderCourses();
    renderPyqPreview();
  }

  document.addEventListener("DOMContentLoaded", initHome);
})();
