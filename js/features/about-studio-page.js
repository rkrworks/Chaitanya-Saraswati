import { getCourseShort } from "../core/search.js";
import { tokenOverlap } from "../logic/analytics.js";

/**
 * Render feature module status diagnostics and syllabus source-gap tracker on About page.
 * @returns {void}
 */
export function renderAboutPage() {
  const esc = window.CS.escapeHtml;
  const statusHost = document.getElementById("featureStatusHost");
  if (statusHost && window.CSFeatures) {
    const feats = window.CSFeatures.list();
    const fails = window.CSFeatures.failures();
    const errs = window.CSDiagnostics && window.CSDiagnostics.getErrors ? window.CSDiagnostics.getErrors() : [];
    statusHost.innerHTML =
      '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">' +
      "<h3>Feature Status &amp; Runtime Diagnostics</h3>" +
      '<span class="badge ' +
      (fails.length === 0 ? "badge--ok" : "badge--warn") +
      ' mono">' +
      feats.length +
      " modules · " +
      fails.length +
      " mount failures · " +
      errs.length +
      " diagnostics</span>" +
      "</div>" +
      (feats.length
        ? '<div class="table-wrap"><table><caption>Registered Client Feature Modules</caption><thead><tr><th scope="col">Module</th><th scope="col">Pages</th><th scope="col">Status</th></tr></thead><tbody>' +
          feats
            .map(function (/** @type {Record<string, any>} */ f) {
              const stCls = f.failure ? "badge--err" : f.mounted ? "badge--ok" : "badge--neutral";
              const stLbl = f.failure ? "Failed" : f.mounted ? "Active" : "Standby";
              return (
                '<tr><th scope="row">' +
                esc(f.title) +
                ' <span class="mono muted" style="font-size:0.8125rem">(' +
                esc(f.id) +
                ')</span></th><td class="mono">' +
                esc(f.pages.join(", ")) +
                '</td><td><span class="badge ' +
                stCls +
                '">' +
                stLbl +
                "</span></td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>"
        : '<p class="muted">Modules initialize dynamically per visited route.</p>') +
      "</div>";
  }

  const host = document.getElementById("sourceGapTracker");
  if (!host) return;
  if (!document.getElementById("aboutInstallSlot") && host.parentNode) {
    const installDiv = document.createElement("div");
    installDiv.id = "aboutInstallSlot";
    installDiv.setAttribute("data-install-slot", "about");
    installDiv.hidden = true;
    host.parentNode.insertBefore(installDiv, host);
    if (window.CS && window.CS.renderInstallContainers) window.CS.renderInstallContainers();
  }
  const gaps = [
    {
      course: "26MTC01",
      item: "Units IV & V (Numerical Methods, Interpolation): Partial coverage — [Source needed] for official R26 PYQs & lecture notes",
      status: "Partial"
    },
    {
      course: "26PYC01",
      item: "Unit V (Quantum Computing): Partial coverage — [Source needed] for official R26 PYQs",
      status: "Partial"
    },
    {
      course: "26ECC40",
      item: "Units II & III dedicated slides + all R26 PYQs — [Source needed] (brand-new R26 course)",
      status: "Missing PYQs"
    },
    {
      course: "26ECC41",
      item: "Standalone R26 lab manual PDF — [Source needed] (note duplicate Exp #11 numbering in PDF p. 39)",
      status: "Partial"
    },
    {
      course: "26PYC02",
      item: "Online resource URLs listed by name only in R26 PDF p. 32 (PhET / NPTEL)",
      status: "Audit Note"
    },
    {
      course: "26EGC01",
      item: "Unit V reading task misnumbered as Reading Task IV in R26 PDF p. 28",
      status: "Audit Note"
    },
    { course: "26MEC02", item: "PSO1–PSO3 columns left blank in CO–PO matrix on R26 PDF p. 37", status: "Audit Note" }
  ];
  host.innerHTML =
    '<div class="card">' +
    "<h3>Syllabus Source-Gap Tracker (<code>docs/analysis_report.md</code>)</h3>" +
    '<div class="table-wrap"><table><caption>R26 Syllabus Gaps &amp; Source Audit Items</caption><thead><tr><th scope="col">Course</th><th scope="col">Gap / Audit Finding</th><th scope="col">Status</th></tr></thead><tbody>' +
    gaps
      .map(function (g) {
        return (
          '<tr><th scope="row"><a class="mono" href="' +
          esc(g.course) +
          '.html"><span class="subject-short">' +
          esc(getCourseShort(g.course)) +
          "</span> " +
          esc(g.course) +
          "</a></th><td>" +
          esc(g.item) +
          '</td><td><span class="badge badge--warn">' +
          esc(g.status) +
          "</span></td></tr>"
        );
      })
      .join("") +
    "</tbody></table></div>" +
    "</div>";
}

/**
 * Render the Local Authoring Studio tools (MCQ JSON builder, CSV converter, branch validator, duplicate scanner).
 * @param {Record<string, any>} data
 * @returns {void}
 */
export function renderStudioPage(data) {
  const esc = window.CS.escapeHtml;
  /** @type {Array<Record<string, any>>} */
  const allMcqs = [];
  Object.keys(data.mcq || {}).forEach(function (c) {
    (data.mcq[c].questions || []).forEach(function (/** @type {Record<string, any>} */ q) {
      allMcqs.push(q);
    });
  });

  const qCourseSel = /** @type {HTMLSelectElement|null} */ (document.getElementById("stCourse"));
  if (qCourseSel) {
    qCourseSel.innerHTML = data.courses.courses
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
  }

  /** @param {string} id */
  const valOf = function (id) {
    const el = /** @type {HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement|null} */ (document.getElementById(id));
    return el ? el.value : "";
  };

  const genBtn = document.getElementById("stGenerateBtn");
  if (genBtn) {
    genBtn.addEventListener("click", function () {
      const unit = Number(valOf("stUnit"));
      const id = valOf("stId").trim();
      const topic = valOf("stTopic").trim();
      const diff = valOf("stDiff");
      const question = valOf("stQuestion").trim();
      const opts = [valOf("stOpt0").trim(), valOf("stOpt1").trim(), valOf("stOpt2").trim(), valOf("stOpt3").trim()];
      const ans = Number(valOf("stAns"));
      const exp = valOf("stExp").trim();
      const errBox = document.getElementById("stErrorBox");

      /** @type {string[]} */
      const errs = [];
      if (!id) errs.push("ID is required.");
      if (
        allMcqs.some(function (m) {
          return m.id === id;
        })
      )
        errs.push("Duplicate MCQ ID already exists: " + id);
      if (!question) errs.push("Question text is required.");
      if (
        opts.some(function (o) {
          return !o;
        })
      )
        errs.push("All 4 options must be non-empty.");
      if (new Set(opts).size !== 4) errs.push("All 4 options must be unique.");
      if (isNaN(ans) || ans < 0 || ans > 3) errs.push("Answer index must be 0–3.");
      if (!exp) errs.push("Explanation is required.");

      const nearDup = allMcqs.find(function (m) {
        return tokenOverlap(m.question, question) > 0.85;
      });
      if (nearDup) errs.push("Near-duplicate detected (>85% token overlap) with " + nearDup.id);

      if (errs.length) {
        if (errBox) {
          errBox.className = "callout callout--err";
          errBox.innerHTML = errs.map(esc).join("<br>");
        }
        return;
      }
      if (errBox) {
        errBox.className = "callout callout--ok";
        errBox.textContent = "Valid MCQ JSON — zero schema or duplicate errors.";
      }
      const obj = {
        id: id,
        unit: unit,
        topic: topic || "General",
        difficulty: diff,
        source: "custom",
        question: question,
        options: opts,
        answer: ans,
        explanation: exp
      };
      const stOut = document.getElementById("stOutput");
      if (stOut) stOut.textContent = JSON.stringify(obj, null, 2);
    });
  }

  const csvBtn = document.getElementById("csvConvertBtn");
  if (csvBtn) {
    csvBtn.addEventListener("click", function () {
      const raw = valOf("csvInput").trim();
      const out = document.getElementById("csvOutput");
      const status = document.getElementById("csvStatus");
      if (!raw) return;
      const lines = raw.split(/\r?\n/);
      /** @type {Array<Record<string, any>>} */
      const results = [];
      /** @type {string[]} */
      const errors = [];
      lines.forEach(function (line, i) {
        if (!line.trim()) return;
        if (i === 0 && /^id,/i.test(line)) return;
        const cols = line.split(",").map(function (c) {
          return c.trim();
        });
        if (cols.length < 10) {
          errors.push("Line " + (i + 1) + ": expected 10 comma-separated columns, got " + cols.length);
          return;
        }
        const ans = Number(cols[8]);
        if (isNaN(ans) || ans < 0 || ans > 3 || !cols[9]) {
          errors.push("Line " + (i + 1) + ": invalid answer index (0-3) or empty explanation");
          return;
        }
        results.push({
          id: cols[0],
          unit: Number(cols[1]) || 1,
          topic: cols[2],
          difficulty: cols[3] || "Medium",
          source: "csv",
          question: cols[4],
          options: [cols[5], cols[6], cols[7], cols[7] === cols[8] ? "" : cols[8]],
          answer: ans,
          explanation: cols[9]
        });
      });
      if (lines.length && results.length) {
        results.length = 0;
        lines.forEach(function (line, i) {
          if (!line.trim() || (i === 0 && /^id,/i.test(line))) return;
          const cols = line.split(",").map(function (c) {
            return c.trim();
          });
          if (cols.length < 11) {
            if (cols.length < 10) return;
            const ans = Number(cols[8]);
            results.push({
              id: cols[0],
              unit: Number(cols[1]) || 1,
              topic: cols[2],
              difficulty: cols[3] || "Medium",
              source: "csv",
              question: cols[4],
              options: [cols[5], cols[6], cols[7], cols[7]],
              answer: ans,
              explanation: cols[9]
            });
            return;
          }
          const ans = Number(cols[9]);
          if (isNaN(ans) || ans < 0 || ans > 3 || !cols[10]) {
            errors.push("Line " + (i + 1) + ": invalid answer index (0-3) or empty explanation");
            return;
          }
          results.push({
            id: cols[0],
            unit: Number(cols[1]) || 1,
            topic: cols[2],
            difficulty: cols[3] || "Medium",
            source: "csv",
            question: cols[4],
            options: [cols[5], cols[6], cols[7], cols[8]],
            answer: ans,
            explanation: cols[10]
          });
        });
      }
      if (status) {
        if (errors.length) {
          status.className = "callout callout--err";
          status.innerHTML = errors.map(esc).join("<br>");
        } else {
          status.className = "callout callout--ok";
          status.textContent = "Converted " + results.length + " valid MCQ rows.";
        }
      }
      if (out)
        out.textContent = JSON.stringify({ course: qCourseSel ? qCourseSel.value : "", questions: results }, null, 2);
    });
  }

  const brBtn = document.getElementById("branchValidateBtn");
  if (brBtn) {
    brBtn.addEventListener("click", function () {
      const raw = valOf("branchJsonInput");
      const status = document.getElementById("branchValStatus");
      if (!status) return;
      try {
        const parsed = JSON.parse(raw);
        if (!parsed.id || !parsed.name || !Array.isArray(parsed.courses)) {
          status.className = "callout callout--err";
          status.textContent = "Branch JSON must contain id, name, and courses array.";
          return;
        }
        const crSum = parsed.courses.reduce(function (/** @type {number} */ s, /** @type {Record<string, any>} */ c) {
          return s + (Number(c.credits) || 0);
        }, 0);
        status.className = "callout callout--ok";
        status.textContent =
          "Valid branch schema for " + parsed.id + " (" + parsed.courses.length + " courses, " + crSum + " credits).";
      } catch (e) {
        status.className = "callout callout--err";
        status.textContent = "Invalid JSON syntax: " + (e instanceof Error ? e.message : String(e));
      }
    });
  }

  const dupBtn = document.getElementById("runDupScanBtn");
  if (dupBtn) {
    dupBtn.addEventListener("click", function () {
      /** @type {string[]} */
      const dups = [];
      for (let i = 0; i < allMcqs.length; i++) {
        for (let j = i + 1; j < allMcqs.length; j++) {
          const ov = tokenOverlap(allMcqs[i].question, allMcqs[j].question);
          if (ov > 0.85) dups.push(allMcqs[i].id + " <-> " + allMcqs[j].id + " (" + Math.round(ov * 100) + "%)");
        }
      }
      const out = document.getElementById("dupScanOut");
      if (out) {
        out.className = dups.length ? "callout callout--warn" : "callout callout--ok";
        out.innerHTML = dups.length
          ? dups.map(esc).join("<br>")
          : "Zero duplicate MCQs (>85% overlap) across all " + allMcqs.length + " questions.";
      }
    });
  }
}
