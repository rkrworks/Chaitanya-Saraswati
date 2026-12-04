(function () {
  function highlightCCode(src) {
    const esc = window.CS.escapeHtml;
    const kwSet = {
      "auto":1,"break":1,"case":1,"const":1,"continue":1,"default":1,"do":1,"else":1,
      "enum":1,"extern":1,"for":1,"goto":1,"if":1,"register":1,"return":1,"sizeof":1,
      "static":1,"struct":1,"switch":1,"typedef":1,"union":1,"volatile":1,"while":1
    };
    const typeSet = {
      "char":1,"double":1,"float":1,"int":1,"long":1,"short":1,"signed":1,"unsigned":1,"void":1,"FILE":1,"size_t":1
    };
    const rx = /(\/\*[\s\S]*?\*\/|^\s*#[a-zA-Z_]+[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;
    let out = "";
    let last = 0;
    String(src || "").replace(rx, function (m, tok, offset) {
      out += esc(src.slice(last, offset));
      if (m.indexOf("/*") === 0) {
        out += '<span class="tok-cmt">' + esc(m) + '</span>';
      } else if (m.trim().charAt(0) === "#") {
        out += '<span class="tok-pp">' + esc(m) + '</span>';
      } else if (m.charAt(0) === '"' || m.charAt(0) === "'") {
        out += '<span class="tok-str">' + esc(m) + '</span>';
      } else if (/^\d/.test(m)) {
        out += '<span class="tok-num">' + esc(m) + '</span>';
      } else if (kwSet[m]) {
        out += '<span class="tok-kw">' + esc(m) + '</span>';
      } else if (typeSet[m]) {
        out += '<span class="tok-type">' + esc(m) + '</span>';
      } else {
        out += esc(m);
      }
      last = offset + m.length;
      return m;
    });
    out += esc(String(src || "").slice(last));
    return out;
  }

  function renderFlashcards(host, code, unitData) {
    if (!host || !unitData) return;
    const esc = window.CS.escapeHtml;
    const fmt = function (s) { return window.CS.formatMath(s, code); };
    const cards = [];
    unitData.units.forEach(function (u) {
      (u.quickGlance || []).forEach(function (g, i) {
        cards.push({ id: code + "-U" + u.unit + "-QG-" + i, unit: u.unit, front: "Unit " + u.unit + " Recall Point #" + (i + 1), back: g });
      });
      (u.keyConcepts || []).forEach(function (k, i) {
        const splitIdx = k.indexOf(":");
        const front = splitIdx > 0 && splitIdx < 45 ? k.slice(0, splitIdx) : ("Unit " + u.unit + " Key Concept #" + (i + 1));
        const back = splitIdx > 0 && splitIdx < 45 ? k.slice(splitIdx + 1).trim() : k;
        cards.push({ id: code + "-U" + u.unit + "-KC-" + i, unit: u.unit, front: front, back: back });
      });
    });

    let activeUnit = "all";
    let flipped = false;
    let currentIdx = 0;

    function getDueCards() {
      const prog = window.CS.getProgress();
      const now = Date.now();
      return cards.filter(function (c) {
        if (activeUnit !== "all" && String(c.unit) !== activeUnit) return false;
        const st = prog.flashcards[c.id];
        return !st || !st.due || st.due <= now;
      });
    }

    function draw() {
      const prog = window.CS.getProgress();
      const filteredAll = cards.filter(function (c) { return activeUnit === "all" || String(c.unit) === activeUnit; });
      const due = getDueCards();
      const pool = due.length ? due : filteredAll;
      if (currentIdx >= pool.length) currentIdx = 0;
      const card = pool[currentIdx];
      const box = card && prog.flashcards[card.id] ? prog.flashcards[card.id].box : 1;

      const unitOpts = '<option value="all">All Units (' + cards.length + ' cards)</option>' +
        unitData.units.map(function (u) {
          return '<option value="' + u.unit + '"' + (activeUnit === String(u.unit) ? " selected" : "") + '>Unit ' + u.unit + '</option>';
        }).join("");

      host.innerHTML =
        '<div class="card">' +
          '<div class="section-head" style="margin-bottom:0">' +
            '<div><h3>Spaced-Repetition Flashcards (Leitner)</h3><p class="muted" style="font-size:0.875rem">' + due.length + ' due now · ' + filteredAll.length + ' total cards · Press Space to flip</p></div>' +
            '<select id="fcUnitSel" class="select-input" aria-label="Filter flashcards by unit">' + unitOpts + '</select>' +
          '</div>' +
          (card ? (
            '<div class="flashcard-wrap">' +
              '<button type="button" id="fcCardBtn" class="flashcard" aria-pressed="' + (flipped ? "true" : "false") + '">' +
                '<div class="row-wrap" style="justify-content:space-between;width:100%">' +
                  '<span class="badge badge--accent">Unit ' + card.unit + ' · Box ' + box + '/5</span>' +
                  '<span class="muted mono" style="font-size:0.8125rem">' + (flipped ? "Answer" : "Prompt (Click or Space)") + '</span>' +
                '</div>' +
                '<div style="font-weight:600;font-size:1.125rem">' + (flipped ? fmt(card.back) : fmt(card.front)) + '</div>' +
              '</button>' +
            '</div>' +
            '<div class="row-wrap" style="justify-content:space-between">' +
              '<div class="row-wrap">' +
                '<button type="button" class="btn btn--sm btn--secondary" data-rate="again">Again (1m)</button>' +
                '<button type="button" class="btn btn--sm btn--secondary" data-rate="good">Good (+1 box)</button>' +
                '<button type="button" class="btn btn--sm btn--primary" data-rate="easy">Easy (+2 boxes)</button>' +
              '</div>' +
              '<button type="button" id="fcNextBtn" class="btn btn--sm btn--secondary">Skip Card</button>' +
            '</div>'
          ) : '<p class="muted">No flashcards available for this filter.</p>') +
        '</div>';

      document.getElementById("fcUnitSel").addEventListener("change", function (e) {
        activeUnit = e.target.value;
        currentIdx = 0;
        flipped = false;
        draw();
      });

      function rateActiveCard(rate) {
        const p = window.CS.getProgress();
        const curBox = (p.flashcards[card.id] && p.flashcards[card.id].box) || 1;
        const nextBox = rate === "again" ? 1 : (rate === "good" ? Math.min(5, curBox + 1) : Math.min(5, curBox + 2));
        const hours = [0, 0.02, 12, 48, 120, 240][nextBox];
        p.flashcards[card.id] = { box: nextBox, due: Date.now() + hours * 3600000 };
        window.CS.saveProgress(p);
        flipped = false;
        currentIdx = (currentIdx + 1) % Math.max(1, pool.length);
        window.CS.toast("Card moved to Box " + nextBox);
        draw();
      }

      const fcBtn = document.getElementById("fcCardBtn");
      if (fcBtn) {
        let touchStartX = 0;
        let touchStartY = 0;
        let lastDx = 0;
        let swiped = false;
        const reduceMotion = document.documentElement.getAttribute("data-reduce-motion") === "true";

        fcBtn.addEventListener("touchstart", function (e) {
          if (!e.touches || !e.touches[0]) return;
          touchStartX = e.touches[0].clientX;
          touchStartY = e.touches[0].clientY;
          lastDx = 0;
          swiped = false;
        }, { passive: true });

        fcBtn.addEventListener("touchmove", function (e) {
          if (!e.touches || !e.touches[0]) return;
          const dx = e.touches[0].clientX - touchStartX;
          const dy = e.touches[0].clientY - touchStartY;
          if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 12) {
            lastDx = dx;
            fcBtn.classList.toggle("is-swiping-right", dx >= 60);
            fcBtn.classList.toggle("is-swiping-left", dx <= -60);
            if (!reduceMotion) {
              const clamp = Math.max(-90, Math.min(90, dx * 0.45));
              fcBtn.style.transform = "translateX(" + clamp + "px) rotate(" + (clamp * 0.05).toFixed(2) + "deg)";
            }
          }
        }, { passive: true });

        fcBtn.addEventListener("touchend", function () {
          fcBtn.classList.remove("is-swiping-right", "is-swiping-left");
          fcBtn.style.transform = "";
          if (lastDx >= 60) {
            swiped = true;
            rateActiveCard("good");
          } else if (lastDx <= -60) {
            swiped = true;
            rateActiveCard("again");
          }
          lastDx = 0;
        });

        fcBtn.addEventListener("click", function () {
          if (swiped) {
            swiped = false;
            return;
          }
          flipped = !flipped;
          draw();
        });
        fcBtn.addEventListener("keydown", function (e) {
          if (e.code === "Space") {
            e.preventDefault();
            flipped = !flipped;
            draw();
          }
        });
      }

      const nextBtn = document.getElementById("fcNextBtn");
      if (nextBtn) {
        nextBtn.addEventListener("click", function () {
          currentIdx = (currentIdx + 1) % pool.length;
          flipped = false;
          draw();
        });
      }

      host.querySelectorAll("[data-rate]").forEach(function (b) {
        b.addEventListener("click", function () {
          rateActiveCard(b.getAttribute("data-rate"));
        });
      });
    }
    draw();
  }

  function renderFormulaDrawer(host, code, unitData) {
    if (!host || (code !== "26MTC01" && code !== "26PYC01" && code !== "26ECC40")) return;
    const fmt = function (s) { return window.CS.formatMath(s, code); };
    const formulas = [];
    unitData.units.forEach(function (u) {
      u.keyConcepts.concat(u.quickGlance).forEach(function (item) {
        if (/[=<>\/^]|sqrt|lambda|theta|rho|hbar|alpha|beta|ohm|V_|I_|R_/i.test(item)) {
          formulas.push({ unit: u.unit, text: item });
        }
      });
    });

    let fUnit = "all";
    function draw() {
      const list = formulas.filter(function (f) { return fUnit === "all" || String(f.unit) === fUnit; });
      host.innerHTML =
        '<details class="card" open>' +
          '<summary style="cursor:pointer;font-weight:600;font-size:1.0625rem">Interactive Formula Sheet (' + list.length + ' items) — Filter &amp; One-Click Copy</summary>' +
          '<div class="filter-bar" style="margin-top:12px;margin-bottom:8px">' +
            '<label for="formulaUnitSel" class="muted">Filter Unit:</label>' +
            '<select id="formulaUnitSel" class="select-input">' +
              '<option value="all">All Units</option>' +
              unitData.units.map(function (u) {
                return '<option value="' + u.unit + '"' + (fUnit === String(u.unit) ? " selected" : "") + '>Unit ' + u.unit + '</option>';
              }).join("") +
            '</select>' +
          '</div>' +
          '<div class="stack" style="gap:8px">' +
            list.map(function (f, i) {
              return '<div class="glance-box" style="display:flex;justify-content:space-between;align-items:center;gap:12px">' +
                '<div><span class="badge badge--accent" style="margin-right:8px">U' + f.unit + '</span><span>' + fmt(f.text) + '</span></div>' +
                '<button type="button" class="btn btn--sm btn--secondary" data-copy-f="' + i + '">Copy</button>' +
              '</div>';
            }).join("") +
          '</div>' +
        '</details>';

      document.getElementById("formulaUnitSel").addEventListener("change", function (e) {
        fUnit = e.target.value;
        draw();
      });
      host.querySelectorAll("[data-copy-f]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const item = list[Number(btn.getAttribute("data-copy-f"))];
          if (item) window.CS.copyText(item.text, "Formula");
        });
      });
    }
    draw();
  }

  function renderCCodePlayground(host, code) {
    if (!host || (code !== "26CSC01" && code !== "26CSC02")) return;
    const snippets = [
      {
        title: "Binary Search & Pointer Swap (26CSC01 Units III–IV)",
        src: '#include <stdio.h>\n\nvoid swap(int *a, int *b) {\n    int tmp = *a;\n    *a = *b;\n    *b = tmp;\n}\n\nint main(void) {\n    int arr[5] = {10, 20, 30, 40, 50};\n    int key = 30, lo = 0, hi = 4;\n    while (lo <= hi) {\n        int mid = lo + (hi - lo) / 2;\n        if (arr[mid] == key) {\n            printf("Found at index %d\\n", mid);\n            return 0;\n        }\n        if (arr[mid] < key) lo = mid + 1;\n        else hi = mid - 1;\n    }\n    return 0;\n}'
      },
      {
        title: "Dynamic Array & File Copy Pattern (26CSC01 Units IV–V)",
        src: '#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    int n = 4;\n    int *p = (int *)calloc(n, sizeof(int));\n    if (p == NULL) return 1;\n    for (int i = 0; i < n; i++) p[i] = (i + 1) * 10;\n    printf("Sum element = %d\\n", p[3]);\n    free(p);\n    return 0;\n}'
      }
    ];
    host.innerHTML = '<div class="card">' +
      '<h3>C Syntax Reference Snippets</h3>' +
      snippets.map(function (sn) {
        return '<div class="stack" style="gap:8px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
            '<strong>' + window.CS.escapeHtml(sn.title) + '</strong>' +
            '<button type="button" class="btn btn--sm btn--secondary" data-copy-code="1">Copy C</button>' +
          '</div>' +
          '<pre class="code-block"><code>' + highlightCCode(sn.src) + '</code></pre>' +
        '</div>';
      }).join("") +
    '</div>';
    host.querySelectorAll("[data-copy-code]").forEach(function (b, i) {
      b.addEventListener("click", function () { window.CS.copyText(snippets[i].src, "C snippet"); });
    });
  }

  function renderAutocadLookup(host, code) {
    if (!host || code !== "26MEC02") return;
    const cmds = [
      { cmd: "LINE", alias: "L", cat: "Draw", desc: "Draw straight line segments between specified points" },
      { cmd: "CIRCLE", alias: "C", cat: "Draw", desc: "Create circles by center/radius, diameter, or 3 points" },
      { cmd: "ARC", alias: "A", cat: "Draw", desc: "Create arcs using 3 points, start-center-end, or radius" },
      { cmd: "POLYGON", alias: "POL", cat: "Draw", desc: "Create regular polygons (3 to 1024 sides, inscribed/circumscribed)" },
      { cmd: "ELLIPSE", alias: "EL", cat: "Draw", desc: "Draw ellipses or isometric circles (Isocircle option)" },
      { cmd: "OFFSET", alias: "O", cat: "Modify", desc: "Create concentric circles, parallel lines, and parallel curves" },
      { cmd: "TRIM", alias: "TR", cat: "Modify", desc: "Trim objects to meet the edges of other objects" },
      { cmd: "EXTEND", alias: "EX", cat: "Modify", desc: "Extend objects to meet the edges of other objects" },
      { cmd: "FILLET", alias: "F", cat: "Modify", desc: "Round and fillet the edges of two 2D objects" },
      { cmd: "CHAMFER", alias: "CHA", cat: "Modify", desc: "Bevel the edges of objects at specified distances/angles" },
      { cmd: "MIRROR", alias: "MI", cat: "Modify", desc: "Create a mirrored copy of selected objects across an axis" },
      { cmd: "ARRAY", alias: "AR", cat: "Modify", desc: "Distribute object copies in rectangular or polar patterns" },
      { cmd: "ISOPLANE", alias: "F5 / Ctrl+E", cat: "Isometric", desc: "Cycle current isometric plane (Left, Top, Right)" },
      { cmd: "OSNAP", alias: "F3", cat: "Precision", desc: "Toggle Object Snap (Endpoint, Midpoint, Center, Tangent)" },
      { cmd: "ORTHO", alias: "F8", cat: "Precision", desc: "Restrict cursor movement strictly to horizontal/vertical axes" },
      { cmd: "LIMITS", alias: "LIMITS", cat: "Setup", desc: "Set and control the drawing grid boundary (e.g. A4 297x210)" },
      { cmd: "UNITS", alias: "UN", cat: "Setup", desc: "Control coordinate and angle display formats and precision" },
      { cmd: "DIMLINEAR", alias: "DLI", cat: "Annotate", desc: "Create horizontal or vertical linear dimensions" },
      { cmd: "HATCH", alias: "H", cat: "Annotate", desc: "Fill an enclosed area with a section hatch pattern (ANSI31)" },
      { cmd: "LAYER", alias: "LA", cat: "Manage", desc: "Manage layers, lineweights (object vs construction), and linetypes" }
    ];
    host.innerHTML =
      '<div class="card">' +
        '<h3>AutoCAD Command &amp; Shortcut Cheat-Sheet</h3>' +
        '<label for="acadSearch" class="sr-only">Filter AutoCAD commands</label>' +
        '<input id="acadSearch" class="search-input" type="search" placeholder="Search command or shortcut (e.g. OFFSET, ISOPLANE, F3, TRIM)...">' +
        '<div id="acadTableWrap" class="table-wrap"></div>' +
      '</div>';
    const inp = document.getElementById("acadSearch");
    const wrap = document.getElementById("acadTableWrap");
    function draw() {
      const q = inp.value.trim().toLowerCase();
      const rows = cmds.filter(function (c) {
        return !q || (c.cmd + " " + c.alias + " " + c.cat + " " + c.desc).toLowerCase().indexOf(q) !== -1;
      });
      wrap.innerHTML = '<table><caption>26MEC02 AutoCAD Reference (' + rows.length + ' commands)</caption><thead><tr><th scope="col">Command</th><th scope="col">Shortcut</th><th scope="col">Group</th><th scope="col">Function</th></tr></thead><tbody>' +
        rows.map(function (r) {
          return '<tr><th scope="row" class="mono">' + r.cmd + '</th><td class="mono">' + r.alias + '</td><td>' + r.cat + '</td><td>' + r.desc + '</td></tr>';
        }).join("") + '</tbody></table>';
    }
    inp.addEventListener("input", draw);
    draw();
  }

  const COLOR_BANDS = [
    { name: "Black", digit: 0, mult: 1 },
    { name: "Brown", digit: 1, mult: 10, tol: "±1%" },
    { name: "Red", digit: 2, mult: 100, tol: "±2%" },
    { name: "Orange", digit: 3, mult: 1000 },
    { name: "Yellow", digit: 4, mult: 10000 },
    { name: "Green", digit: 5, mult: 100000, tol: "±0.5%" },
    { name: "Blue", digit: 6, mult: 1000000, tol: "±0.25%" },
    { name: "Slate-7", digit: 7, mult: 10000000 },
    { name: "Grey", digit: 8, mult: 1 },
    { name: "White", digit: 9, mult: 1 },
    { name: "Gold", digit: -1, mult: 0.1, tol: "±5%" },
    { name: "Silver", digit: -1, mult: 0.01, tol: "±10%" }
  ];

  function decodeResistor(b1, b2, multIdx, tolIdx) {
    const d1 = COLOR_BANDS[b1].digit;
    const d2 = COLOR_BANDS[b2].digit;
    const m = COLOR_BANDS[multIdx].mult;
    const tol = COLOR_BANDS[tolIdx].tol || "±20%";
    const ohms = (d1 * 10 + d2) * m;
    let formatted = ohms + " Ω";
    if (ohms >= 1e6) formatted = (ohms / 1e6).toFixed(2).replace(/\.00$/, "") + " MΩ";
    else if (ohms >= 1000) formatted = (ohms / 1000).toFixed(2).replace(/\.00$/, "") + " kΩ";
    return { ohms: ohms, formatted: formatted, tol: tol };
  }

  function renderElectronicsCalc(host, code) {
    if (!host || (code !== "26ECC40" && code !== "26ECC41")) return;
    const dOpts = COLOR_BANDS.filter(function (b) { return b.digit >= 0; }).map(function (b) {
      return '<option value="' + b.digit + '">' + b.name + ' (' + b.digit + ')</option>';
    }).join("");
    const mOpts = COLOR_BANDS.map(function (b, idx) {
      return '<option value="' + idx + '">' + b.name + ' (×' + b.mult + ')</option>';
    }).join("");
    const tOpts = COLOR_BANDS.map(function (b, idx) {
      return b.tol ? '<option value="' + idx + '">' + b.name + ' (' + b.tol + ')</option>' : "";
    }).join("");

    host.innerHTML =
      '<div class="grid-2">' +
        '<div class="card">' +
          '<h3>4-Band Resistor Color Decoder</h3>' +
          '<div class="grid-2">' +
            '<div><label for="resB1" class="muted">Band 1</label><select id="resB1" class="select-input" style="width:100%">' + dOpts + '</select></div>' +
            '<div><label for="resB2" class="muted">Band 2</label><select id="resB2" class="select-input" style="width:100%">' + dOpts + '</select></div>' +
            '<div><label for="resMult" class="muted">Multiplier</label><select id="resMult" class="select-input" style="width:100%">' + mOpts + '</select></div>' +
            '<div><label for="resTol" class="muted">Tolerance</label><select id="resTol" class="select-input" style="width:100%">' + tOpts + '</select></div>' +
          '</div>' +
          '<div id="resOut" class="callout callout--ok"><strong>1.0 kΩ ±5%</strong> (1000 Ω)</div>' +
        '</div>' +
        '<div class="card">' +
          '<h3>Zener Regulator Series-Resistor Calculator</h3>' +
          '<div class="grid-2">' +
            '<div><label for="zVin" class="muted">V_in (V)</label><input id="zVin" class="text-input" type="number" step="0.1" value="12"></div>' +
            '<div><label for="zVz" class="muted">V_z (V)</label><input id="zVz" class="text-input" type="number" step="0.1" value="5.1"></div>' +
            '<div><label for="zIL" class="muted">Max Load I_L (mA)</label><input id="zIL" class="text-input" type="number" step="1" value="20"></div>' +
            '<div><label for="zIz" class="muted">Min Zener I_z (mA)</label><input id="zIz" class="text-input" type="number" step="1" value="5"></div>' +
          '</div>' +
          '<div id="zOut" class="callout"></div>' +
        '</div>' +
      '</div>';

    document.getElementById("resB1").value = "1";
    document.getElementById("resB2").value = "0";
    document.getElementById("resMult").value = "2";
    document.getElementById("resTol").value = "10";

    function updateRes() {
      const r = decodeResistor(
        Number(document.getElementById("resB1").value),
        Number(document.getElementById("resB2").value),
        Number(document.getElementById("resMult").value),
        Number(document.getElementById("resTol").value)
      );
      document.getElementById("resOut").innerHTML = '<strong>' + r.formatted + ' ' + r.tol + '</strong> (' + r.ohms + ' Ω)';
    }
    ["resB1","resB2","resMult","resTol"].forEach(function (id) {
      document.getElementById(id).addEventListener("change", updateRes);
    });
    updateRes();

    function updateZener() {
      const vin = parseFloat(document.getElementById("zVin").value) || 0;
      const vz = parseFloat(document.getElementById("zVz").value) || 0;
      const il = parseFloat(document.getElementById("zIL").value) || 0;
      const iz = parseFloat(document.getElementById("zIz").value) || 0;
      const out = document.getElementById("zOut");
      if (vin <= vz || (il + iz) <= 0) {
        out.className = "callout callout--warn";
        out.textContent = "Ensure V_in > V_z and total current > 0 mA.";
        return;
      }
      const iTotalA = (il + iz) / 1000;
      const rs = (vin - vz) / iTotalA;
      const prs = (vin - vz) * iTotalA;
      const pzNoLoad = vz * ((vin - vz) / rs);
      out.className = "callout callout--ok";
      out.innerHTML = '<strong>Max R_s = ' + rs.toFixed(1) + ' Ω</strong> · Resistor Power: ' + (prs * 1000).toFixed(0) + ' mW · Zener No-Load Power: ' + (pzNoLoad * 1000).toFixed(0) + ' mW';
    }
    ["zVin","zVz","zIL","zIz"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", updateZener);
    });
    updateZener();
  }

  function renderWpmTimer(host, code) {
    if (!host || code !== "26EGC01") return;
    const passage = "Effective engineering communication bridges complex technical analysis and practical execution across multidisciplinary teams. When engineers read technical specifications, journal abstracts, or project feasibility reports, two distinct reading strategies govern comprehension efficiency: skimming and scanning. Skimming involves sweeping rapidly through headings, topic sentences, and concluding summaries to grasp the central thesis and organizational structure of a document without getting slowed down by granular numerical details. Scanning, in contrast, targets a specific piece of data such as a material tolerance, safety threshold, formula constant, or citation date by letting the eye move swiftly down the page until the target token stands out. Practicing active phrase chunking rather than word-by-word vocalization raises reading speed from an average of 180 words per minute to well over 300 words per minute while preserving high factual recall for university comprehension passages and technical documentation reviews.";
    const words = passage.trim().split(/\s+/).length;
    let startTs = 0;
    let timer = null;

    host.innerHTML =
      '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
          '<h3>Unit II Reading Speed (WPM) Practice Timer (' + words + ' words)</h3>' +
          '<span id="wpmClock" class="badge badge--accent mono">0.0s</span>' +
        '</div>' +
        '<p class="measure">' + window.CS.escapeHtml(passage) + '</p>' +
        '<div class="row-wrap">' +
          '<button type="button" id="wpmStartBtn" class="btn btn--sm btn--primary">Start Reading</button>' +
          '<button type="button" id="wpmStopBtn" class="btn btn--sm btn--secondary" disabled>Finished Reading</button>' +
        '</div>' +
        '<div id="wpmResult" class="callout" hidden></div>' +
      '</div>';

    const startBtn = document.getElementById("wpmStartBtn");
    const stopBtn = document.getElementById("wpmStopBtn");
    const clock = document.getElementById("wpmClock");
    const res = document.getElementById("wpmResult");

    startBtn.addEventListener("click", function () {
      startTs = Date.now();
      startBtn.disabled = true;
      stopBtn.disabled = false;
      res.hidden = true;
      if (timer) clearInterval(timer);
      timer = setInterval(function () {
        clock.textContent = ((Date.now() - startTs) / 1000).toFixed(1) + "s";
      }, 100);
    });

    stopBtn.addEventListener("click", function () {
      if (timer) { clearInterval(timer); timer = null; }
      const sec = Math.max(1, (Date.now() - startTs) / 1000);
      const wpm = Math.round((words / sec) * 60);
      startBtn.disabled = false;
      stopBtn.disabled = true;
      res.hidden = false;
      const tier = wpm >= 300 ? "Rapid Skimming / Scanning" : (wpm >= 200 ? "Fluent Academic Reading" : "Careful Intensive Reading");
      res.innerHTML = '<strong>' + wpm + ' WPM</strong> (' + sec.toFixed(1) + 's for ' + words + ' words) — Mode: <strong>' + tier + '</strong>.';
    });
  }

  function renderVivaDrill(host, code, unitData) {
    if (!host || !unitData || !unitData.isLab || !unitData.experiments) return;
    const fmt = function (s) { return window.CS.formatMath(s, code); };
    const items = [];
    unitData.experiments.forEach(function (ex) {
      (ex.viva || []).forEach(function (v) {
        items.push({ expNo: ex.no, expTitle: ex.title, q: v, points: ex.procedure + " Key columns: " + ex.observationTemplate });
      });
    });
    let idx = 0;
    let revealed = false;
    let passed = 0;
    let totalGraded = 0;

    function draw() {
      const it = items[idx];
      host.innerHTML =
        '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
            '<h3>Lab Viva Flash-Drill (' + (idx + 1) + ' / ' + items.length + ')</h3>' +
            '<span class="badge badge--neutral mono">Score: ' + passed + ' / ' + totalGraded + '</span>' +
          '</div>' +
          '<div class="badge badge--accent">Exp ' + window.CS.escapeHtml(it.expNo) + ': ' + fmt(it.expTitle) + '</div>' +
          '<p style="font-weight:600;font-size:1.0625rem">' + fmt(it.q) + '</p>' +
          (revealed ? '<div class="callout callout--ok"><strong>Expected Points:</strong> ' + fmt(it.points) + '</div>' : '') +
          '<div class="row-wrap">' +
            (!revealed ? '<button type="button" id="vivaRevealBtn" class="btn btn--sm btn--primary">Reveal Expected Points</button>' : (
              '<button type="button" id="vivaGotBtn" class="btn btn--sm btn--primary">Got It</button>' +
              '<button type="button" id="vivaMissBtn" class="btn btn--sm btn--secondary">Need Review</button>'
            )) +
            '<button type="button" id="vivaNextBtn" class="btn btn--sm btn--secondary">Next Question</button>' +
          '</div>' +
          '<div id="vivaAudioMount" style="margin-top:8px"></div>' +
        '</div>';

      const audioMount = document.getElementById("vivaAudioMount");
      if (audioMount) {
        const speechLines = [it.q + (revealed ? ". Expected points: " + it.points : "")];
        renderAudioBar(audioMount, speechLines, { label: "Read Viva Q" });
      }

      const revBtn = document.getElementById("vivaRevealBtn");
      if (revBtn) revBtn.addEventListener("click", function () { revealed = true; draw(); });
      const gotBtn = document.getElementById("vivaGotBtn");
      if (gotBtn) gotBtn.addEventListener("click", function () { passed++; totalGraded++; revealed = false; idx = (idx + 1) % items.length; draw(); });
      const missBtn = document.getElementById("vivaMissBtn");
      if (missBtn) missBtn.addEventListener("click", function () { totalGraded++; revealed = false; idx = (idx + 1) % items.length; draw(); });
      document.getElementById("vivaNextBtn").addEventListener("click", function () { revealed = false; idx = (idx + 1) % items.length; draw(); });
    }
    draw();
  }

  function renderObservationSheetHtml(ex, idx) {
    const cols = ex.observationTemplate.split("|").map(function (c) { return c.trim(); });
    const rows = [1, 2, 3].map(function (r) {
      return '<tr>' + cols.map(function (_, ci) {
        return '<td><input type="text" inputmode="decimal" class="text-input obs-cell" data-exp-idx="' + idx + '" data-row="' + r + '" data-col="' + ci + '" aria-label="Trial ' + r + ' ' + window.CS.escapeHtml(cols[ci]) + '" style="min-height:44px;padding:6px 8px"></td>';
      }).join("") + '</tr>';
    }).join("");
    return '<details style="margin-top:8px">' +
      '<summary style="cursor:pointer;color:var(--action);font-weight:600;min-height:44px;display:flex;align-items:center">Interactive Lab Observation Sheet &amp; CSV Export</summary>' +
      '<div class="stack" style="margin-top:8px">' +
        '<div class="table-wrap"><table><caption>Exp ' + window.CS.escapeHtml(ex.no) + ' Observation Table</caption><thead><tr>' +
          cols.map(function (c) { return '<th scope="col">' + window.CS.escapeHtml(c) + '</th>'; }).join("") +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
        '<div class="row-wrap">' +
          '<button type="button" class="btn btn--sm btn--secondary" data-export-obs="' + idx + '">Download CSV</button>' +
          '<span class="muted mono" id="obsMean-' + idx + '" style="font-size:0.875rem">Enter numeric values to auto-compute column means</span>' +
        '</div>' +
      '</div>' +
    '</details>';
  }

  function wireObservationSheets(container, code, experiments) {
    container.querySelectorAll(".obs-cell").forEach(function (inp) {
      inp.addEventListener("input", function () {
        const idx = inp.getAttribute("data-exp-idx");
        const cells = Array.from(container.querySelectorAll('.obs-cell[data-exp-idx="' + idx + '"]'));
        const cols = experiments[Number(idx)].observationTemplate.split("|").length;
        const means = [];
        for (let c = 0; c < cols; c++) {
          const vals = cells.filter(function (el) { return Number(el.getAttribute("data-col")) === c; })
            .map(function (el) { return parseFloat(el.value); })
            .filter(function (v) { return !isNaN(v); });
          if (vals.length) {
            const avg = vals.reduce(function (a, b) { return a + b; }, 0) / vals.length;
            means.push("Col " + (c + 1) + " mean: " + avg.toFixed(3));
          }
        }
        const out = document.getElementById("obsMean-" + idx);
        if (out) out.textContent = means.length ? means.join(" · ") : "Enter numeric values to auto-compute column means";
      });
    });

    container.querySelectorAll("[data-export-obs]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = Number(btn.getAttribute("data-export-obs"));
        const ex = experiments[idx];
        const cols = ex.observationTemplate.split("|").map(function (c) { return '"' + c.trim().replace(/"/g, '""') + '"'; });
        const lines = [cols.join(",")];
        for (let r = 1; r <= 3; r++) {
          const rowVals = [];
          for (let c = 0; c < cols.length; c++) {
            const el = container.querySelector('.obs-cell[data-exp-idx="' + idx + '"][data-row="' + r + '"][data-col="' + c + '"]');
            rowVals.push('"' + ((el ? el.value : "").replace(/"/g, '""')) + '"');
          }
          lines.push(rowVals.join(","));
        }
        const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = code + "-exp-" + ex.no + "-observations.csv";
        a.click();
        URL.revokeObjectURL(url);
        window.CS.toast("Exported observation CSV");
      });
    });
  }

  function wrapCanvasLines(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let cur = "";
    words.forEach(function (w) {
      const test = cur ? (cur + " " + w) : w;
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    });
    if (cur) lines.push(cur);
    return lines;
  }

  function renderCardCanvas(opts) {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#12191c";
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.strokeStyle = "#5cc2b5";
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, 1008, 1278);

    ctx.fillStyle = "#1a2428";
    ctx.fillRect(64, 64, 952, 1222);

    ctx.fillStyle = "#5cc2b5";
    ctx.font = "600 28px sans-serif";
    ctx.fillText("CHAITANYA SARASWATI · CBIT R26", 104, 136);

    if (opts.badge) {
      ctx.fillStyle = "rgba(92, 194, 181, 0.16)";
      ctx.fillRect(104, 168, 420, 48);
      ctx.fillStyle = "#5cc2b5";
      ctx.font = "600 24px monospace";
      ctx.fillText(String(opts.badge).slice(0, 32), 122, 200);
    }

    ctx.fillStyle = "#e8eef0";
    ctx.font = "700 44px sans-serif";
    let y = 286;
    wrapCanvasLines(ctx, opts.title || "Study Card", 870).slice(0, 3).forEach(function (ln) {
      ctx.fillText(ln, 104, y);
      y += 56;
    });

    if (opts.highlight) {
      y += 14;
      ctx.fillStyle = "#e0a94a";
      ctx.font = "700 58px monospace";
      ctx.fillText(String(opts.highlight).slice(0, 26), 104, y);
      y += 66;
    } else {
      y += 20;
    }

    ctx.strokeStyle = "rgba(232, 238, 240, 0.18)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(104, y);
    ctx.lineTo(976, y);
    ctx.stroke();
    y += 46;

    ctx.fillStyle = "#e8eef0";
    ctx.font = "400 29px sans-serif";
    const items = Array.isArray(opts.lines) ? opts.lines : [];
    for (let i = 0; i < items.length && y < 1140; i++) {
      const wrapped = wrapCanvasLines(ctx, "• " + String(items[i]), 860);
      for (let j = 0; j < wrapped.length && y < 1140; j++) {
        ctx.fillText(wrapped[j], 104, y);
        y += 40;
      }
      y += 12;
    }

    ctx.fillStyle = "#9fb1b8";
    ctx.font = "500 24px monospace";
    const deepUrl = opts.url || location.href;
    ctx.fillText(String(deepUrl).slice(0, 68), 104, 1236);
    return canvas;
  }

  function renderStudyReportPng(opts) {
    const o = opts || {};
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#faf7f2";
    ctx.fillRect(0, 0, 1080, 1350);

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(54, 54, 972, 1242);
    ctx.strokeStyle = "#1f5f5b";
    ctx.lineWidth = 4;
    ctx.strokeRect(54, 54, 972, 1242);

    ctx.fillStyle = "#1f5f5b";
    ctx.font = "600 26px sans-serif";
    ctx.fillText("CHAITANYA SARASWATI · WEEKLY STUDY REPORT", 104, 126);

    ctx.fillStyle = "#1c2b30";
    ctx.font = "700 46px sans-serif";
    ctx.fillText(String(o.title || "This week at a glance"), 104, 192);

    ctx.fillStyle = "#56656b";
    ctx.font = "500 25px monospace";
    ctx.fillText(String(o.subtitle || "7-Day Study Summary"), 104, 238);

    const kpis = Array.isArray(o.kpis) ? o.kpis.slice(0, 3) : [];
    kpis.forEach(function (kpi, idx) {
      const bx = 104 + idx * 300;
      ctx.fillStyle = "#f1ece3";
      ctx.fillRect(bx, 274, 276, 118);
      ctx.fillStyle = "#1f5f5b";
      ctx.font = "700 40px monospace";
      ctx.fillText(String(kpi.value || "0"), bx + 20, 332);
      ctx.fillStyle = "#56656b";
      ctx.font = "500 22px sans-serif";
      ctx.fillText(String(kpi.label || ""), bx + 20, 370);
    });

    ctx.fillStyle = "#1c2b30";
    ctx.font = "700 30px sans-serif";
    ctx.fillText("Study minutes by course", 104, 456);

    const bars = Array.isArray(o.bars) ? o.bars.slice(0, 6) : [];
    const maxMin = Math.max(1, bars.reduce(function (m, b) { return Math.max(m, b.minutes || 0); }, 0));
    let barY = 492;
    bars.forEach(function (b) {
      ctx.fillStyle = "#1c2b30";
      ctx.font = "600 23px monospace";
      ctx.fillText(String(b.code || ""), 104, barY + 26);

      ctx.fillStyle = "#f1ece3";
      ctx.fillRect(250, barY + 4, 580, 28);
      const w = Math.round(((b.minutes || 0) / maxMin) * 580);
      ctx.fillStyle = b.minutes > 0 ? "#1f5f5b" : "#b8aea0";
      ctx.fillRect(250, barY + 4, Math.max(w, b.minutes > 0 ? 12 : 4), 28);

      ctx.fillStyle = "#56656b";
      ctx.font = "500 23px monospace";
      ctx.fillText(String(b.minutes || 0) + " min", 850, barY + 26);
      barY += 48;
    });

    const chartTop = 830;
    ctx.fillStyle = "#1c2b30";
    ctx.font = "700 30px sans-serif";
    ctx.fillText("Daily accuracy trend (last 7 days)", 104, chartTop);

    ctx.strokeStyle = "#d9d1c4";
    ctx.lineWidth = 2;
    ctx.strokeRect(104, chartTop + 26, 872, 220);

    const days = Array.isArray(o.days) ? o.days.slice(-7) : [];
    if (days.length > 0) {
      const stepX = days.length > 1 ? 760 / (days.length - 1) : 0;
      ctx.strokeStyle = "#b7791f";
      ctx.lineWidth = 4;
      ctx.beginPath();
      let started = false;
      days.forEach(function (d, i) {
        const px = 160 + i * stepX;
        const pct = d.accuracy === null ? 0 : d.accuracy;
        const py = chartTop + 216 - Math.round((pct / 100) * 160);
        if (!started && d.accuracy !== null) {
          ctx.moveTo(px, py);
          started = true;
        } else if (d.accuracy !== null) {
          ctx.lineTo(px, py);
        }
      });
      ctx.stroke();

      days.forEach(function (d, i) {
        const px = 160 + i * stepX;
        ctx.fillStyle = "#56656b";
        ctx.font = "500 20px monospace";
        ctx.fillText(String(d.shortLabel || ""), px - 18, chartTop + 280);
        if (d.accuracy !== null) {
          const py = chartTop + 216 - Math.round((d.accuracy / 100) * 160);
          ctx.fillStyle = "#1f5f5b";
          ctx.beginPath();
          ctx.arc(px, py, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#1c2b30";
          ctx.fillText(String(d.accuracy) + "%", px - 18, py - 14);
        }
      });
    }

    ctx.fillStyle = "#56656b";
    ctx.font = "500 22px monospace";
    ctx.fillText(String(o.footer || location.href).slice(0, 72), 104, 1236);

    canvas.toBlob(function (blob) {
      if (!blob) return;
      downloadCanvasBlob(blob, "chaitanya-saraswati-weekly-report.png", o.footer || location.href);
    }, "image/png");
  }

  function shareStudyCard(opts) {
    const canvas = renderCardCanvas(opts || {});
    const filename = (opts && opts.filename ? opts.filename : "chaitanya-saraswati-card") + ".png";
    const deepUrl = (opts && opts.url) || location.href;
    canvas.toBlob(function (blob) {
      if (!blob) return;
      const shareText = (opts && opts.title ? opts.title + " — " : "") + deepUrl;
      if (navigator.share && typeof File === "function") {
        const file = new File([blob], filename, { type: "image/png" });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          navigator.share({ title: opts.title || "Chaitanya Saraswati", text: shareText, url: deepUrl, files: [file] })
            .catch(function () { downloadCanvasBlob(blob, filename, deepUrl); });
          return;
        }
      }
      downloadCanvasBlob(blob, filename, deepUrl);
    }, "image/png");
  }

  function downloadCanvasBlob(blob, filename, deepUrl) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    if (window.CS && window.CS.copyText) {
      window.CS.copyText(deepUrl, "PNG saved · Deep link");
    }
  }

  function renderAudioBar(host, segments, opts) {
    if (!host) return;
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance !== "function") {
      host.innerHTML = "";
      return;
    }
    const list = (Array.isArray(segments) ? segments : [String(segments || "")]).filter(function (s) { return String(s).trim().length > 0; });
    if (!list.length) return;
    const label = (opts && opts.label) || "Listen";
    const speeds = [0.85, 1, 1.25, 1.5];
    let idx = 0;
    let rate = 1;
    let active = false;
    let paused = false;

    function speakIdx(i) {
      window.speechSynthesis.cancel();
      if (i >= list.length) {
        active = false;
        paused = false;
        draw();
        return;
      }
      idx = i;
      const utt = new SpeechSynthesisUtterance(list[i]);
      utt.rate = rate;
      utt.onend = function () {
        if (active && !paused) speakIdx(idx + 1);
      };
      active = true;
      paused = false;
      window.speechSynthesis.speak(utt);
      draw();
    }

    function draw() {
      host.innerHTML =
        '<div class="row-wrap no-print" role="region" aria-label="Audio revision controls" style="padding:6px 10px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--surface)">' +
          '<button type="button" class="btn btn--sm btn--secondary audio-play-btn">' + (active && !paused ? "Pause" : (paused ? "Resume" : label)) + '</button>' +
          '<button type="button" class="btn btn--sm btn--secondary audio-next-btn"' + (list.length <= 1 ? " disabled" : "") + '>Next</button>' +
          '<select class="select-input audio-speed-sel" aria-label="Speech speed">' +
            speeds.map(function (sp) { return '<option value="' + sp + '"' + (rate === sp ? " selected" : "") + '>' + sp + 'x</option>'; }).join("") +
          '</select>' +
          (active ? '<button type="button" class="btn btn--sm btn--secondary audio-stop-btn">Stop</button><span class="mono muted" style="font-size:0.8125rem">' + (idx + 1) + '/' + list.length + '</span>' : '') +
        '</div>';

      host.querySelector(".audio-play-btn").addEventListener("click", function () {
        if (!active) {
          speakIdx(0);
        } else if (paused) {
          paused = false;
          window.speechSynthesis.resume();
          draw();
        } else {
          paused = true;
          window.speechSynthesis.pause();
          draw();
        }
      });
      const nBtn = host.querySelector(".audio-next-btn");
      if (nBtn) {
        nBtn.addEventListener("click", function () { speakIdx((idx + 1) % list.length); });
      }
      host.querySelector(".audio-speed-sel").addEventListener("change", function (e) {
        rate = parseFloat(e.target.value) || 1;
        if (active && !paused) speakIdx(idx);
      });
      const stBtn = host.querySelector(".audio-stop-btn");
      if (stBtn) {
        stBtn.addEventListener("click", function () {
          window.speechSynthesis.cancel();
          active = false;
          paused = false;
          draw();
        });
      }
    }
    draw();
  }

  window.CS_TOOLS = {
    highlightCCode: highlightCCode,
    decodeResistor: decodeResistor,
    renderFlashcards: renderFlashcards,
    renderFormulaDrawer: renderFormulaDrawer,
    renderCCodePlayground: renderCCodePlayground,
    renderAutocadLookup: renderAutocadLookup,
    renderElectronicsCalc: renderElectronicsCalc,
    renderWpmTimer: renderWpmTimer,
    renderVivaDrill: renderVivaDrill,
    renderObservationSheetHtml: renderObservationSheetHtml,
    wireObservationSheets: wireObservationSheets,
    renderCardCanvas: renderCardCanvas,
    shareStudyCard: shareStudyCard,
    renderStudyReportPng: renderStudyReportPng,
    renderAudioBar: renderAudioBar
  };

  if (window.CSFeatures) {
    window.CSFeatures.register({
      id: "study-tools-helpers",
      title: "Flashcards, Formula Drawer & Audio Revision",
      pages: ["subject", "materials", "cram"],
      priority: 30,
      mount: function () { return !!window.CS_TOOLS; }
    });
  }
})();
