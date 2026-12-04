import { COLOR_BANDS, decodeResistor } from "../logic/leitner.js";

/**
 * Renders AutoCAD command reference cheat-sheet for `26MEC02`.
 * @param {HTMLElement | null} host
 * @param {string} code
 */
export function renderAutocadLookup(host, code) {
  if (!host || code !== "26MEC02") return;
  const cmds = [
    { cmd: "LINE", alias: "L", cat: "Draw", desc: "Draw straight line segments between specified points" },
    { cmd: "CIRCLE", alias: "C", cat: "Draw", desc: "Create circles by center/radius, diameter, or 3 points" },
    { cmd: "ARC", alias: "A", cat: "Draw", desc: "Create arcs using 3 points, start-center-end, or radius" },
    {
      cmd: "POLYGON",
      alias: "POL",
      cat: "Draw",
      desc: "Create regular polygons (3 to 1024 sides, inscribed/circumscribed)"
    },
    { cmd: "ELLIPSE", alias: "EL", cat: "Draw", desc: "Draw ellipses or isometric circles (Isocircle option)" },
    {
      cmd: "OFFSET",
      alias: "O",
      cat: "Modify",
      desc: "Create concentric circles, parallel lines, and parallel curves"
    },
    { cmd: "TRIM", alias: "TR", cat: "Modify", desc: "Trim objects to meet the edges of other objects" },
    { cmd: "EXTEND", alias: "EX", cat: "Modify", desc: "Extend objects to meet the edges of other objects" },
    { cmd: "FILLET", alias: "F", cat: "Modify", desc: "Round and fillet the edges of two 2D objects" },
    { cmd: "CHAMFER", alias: "CHA", cat: "Modify", desc: "Bevel the edges of objects at specified distances/angles" },
    { cmd: "MIRROR", alias: "MI", cat: "Modify", desc: "Create a mirrored copy of selected objects across an axis" },
    { cmd: "ARRAY", alias: "AR", cat: "Modify", desc: "Distribute object copies in rectangular or polar patterns" },
    {
      cmd: "ISOPLANE",
      alias: "F5 / Ctrl+E",
      cat: "Isometric",
      desc: "Cycle current isometric plane (Left, Top, Right)"
    },
    { cmd: "OSNAP", alias: "F3", cat: "Precision", desc: "Toggle Object Snap (Endpoint, Midpoint, Center, Tangent)" },
    {
      cmd: "ORTHO",
      alias: "F8",
      cat: "Precision",
      desc: "Restrict cursor movement strictly to horizontal/vertical axes"
    },
    {
      cmd: "LIMITS",
      alias: "LIMITS",
      cat: "Setup",
      desc: "Set and control the drawing grid boundary (e.g. A4 297x210)"
    },
    { cmd: "UNITS", alias: "UN", cat: "Setup", desc: "Control coordinate and angle display formats and precision" },
    { cmd: "DIMLINEAR", alias: "DLI", cat: "Annotate", desc: "Create horizontal or vertical linear dimensions" },
    { cmd: "HATCH", alias: "H", cat: "Annotate", desc: "Fill an enclosed area with a section hatch pattern (ANSI31)" },
    {
      cmd: "LAYER",
      alias: "LA",
      cat: "Manage",
      desc: "Manage layers, lineweights (object vs construction), and linetypes"
    }
  ];
  host.innerHTML =
    '<div class="card">' +
    "<h3>AutoCAD Command &amp; Shortcut Cheat-Sheet</h3>" +
    '<label for="acadSearch" class="sr-only">Filter AutoCAD commands</label>' +
    '<input id="acadSearch" class="search-input" type="search" placeholder="Search command or shortcut (e.g. OFFSET, ISOPLANE, F3, TRIM)...">' +
    '<div id="acadTableWrap" class="table-wrap"></div>' +
    "</div>";
  const inp = document.getElementById("acadSearch");
  const wrap = document.getElementById("acadTableWrap");
  if (!(inp instanceof HTMLInputElement) || !wrap) return;
  function draw() {
    if (!(inp instanceof HTMLInputElement) || !wrap) return;
    const q = inp.value.trim().toLowerCase();
    const rows = cmds.filter(function (c) {
      return !q || (c.cmd + " " + c.alias + " " + c.cat + " " + c.desc).toLowerCase().indexOf(q) !== -1;
    });
    wrap.innerHTML =
      "<table><caption>26MEC02 AutoCAD Reference (" +
      rows.length +
      ' commands)</caption><thead><tr><th scope="col">Command</th><th scope="col">Shortcut</th><th scope="col">Group</th><th scope="col">Function</th></tr></thead><tbody>' +
      rows
        .map(function (r) {
          return (
            '<tr><th scope="row" class="mono">' +
            r.cmd +
            '</th><td class="mono">' +
            r.alias +
            "</td><td>" +
            r.cat +
            "</td><td>" +
            r.desc +
            "</td></tr>"
          );
        })
        .join("") +
      "</tbody></table>";
  }
  inp.addEventListener("input", draw);
  draw();
}

/**
 * Renders 4-band resistor color decoder and Zener regulator calculator for `26ECC40`/`26ECC41`.
 * @param {HTMLElement | null} host
 * @param {string} code
 */
export function renderElectronicsCalc(host, code) {
  if (!host || (code !== "26ECC40" && code !== "26ECC41")) return;
  const dOpts = COLOR_BANDS.filter(function (b) {
    return b.digit >= 0;
  })
    .map(function (b) {
      return '<option value="' + b.digit + '">' + b.name + " (" + b.digit + ")</option>";
    })
    .join("");
  const mOpts = COLOR_BANDS.map(function (b, idx) {
    return '<option value="' + idx + '">' + b.name + " (×" + b.mult + ")</option>";
  }).join("");
  const tOpts = COLOR_BANDS.map(function (b, idx) {
    return b.tol ? '<option value="' + idx + '">' + b.name + " (" + b.tol + ")</option>" : "";
  }).join("");

  host.innerHTML =
    '<div class="grid-2">' +
    '<div class="card">' +
    "<h3>4-Band Resistor Color Decoder</h3>" +
    '<div class="grid-2">' +
    '<div><label for="resB1" class="muted">Band 1</label><select id="resB1" class="select-input" style="width:100%">' +
    dOpts +
    "</select></div>" +
    '<div><label for="resB2" class="muted">Band 2</label><select id="resB2" class="select-input" style="width:100%">' +
    dOpts +
    "</select></div>" +
    '<div><label for="resMult" class="muted">Multiplier</label><select id="resMult" class="select-input" style="width:100%">' +
    mOpts +
    "</select></div>" +
    '<div><label for="resTol" class="muted">Tolerance</label><select id="resTol" class="select-input" style="width:100%">' +
    tOpts +
    "</select></div>" +
    "</div>" +
    '<div id="resOut" class="callout callout--ok"><strong>1.0 kΩ ±5%</strong> (1000 Ω)</div>' +
    "</div>" +
    '<div class="card">' +
    "<h3>Zener Regulator Series-Resistor Calculator</h3>" +
    '<div class="grid-2">' +
    '<div><label for="zVin" class="muted">V_in (V)</label><input id="zVin" class="text-input" type="number" step="0.1" value="12"></div>' +
    '<div><label for="zVz" class="muted">V_z (V)</label><input id="zVz" class="text-input" type="number" step="0.1" value="5.1"></div>' +
    '<div><label for="zIL" class="muted">Max Load I_L (mA)</label><input id="zIL" class="text-input" type="number" step="1" value="20"></div>' +
    '<div><label for="zIz" class="muted">Min Zener I_z (mA)</label><input id="zIz" class="text-input" type="number" step="1" value="5"></div>' +
    "</div>" +
    '<div id="zOut" class="callout"></div>' +
    "</div>" +
    "</div>";

  const b1El = /** @type {HTMLSelectElement | null} */ (document.getElementById("resB1"));
  const b2El = /** @type {HTMLSelectElement | null} */ (document.getElementById("resB2"));
  const mEl = /** @type {HTMLSelectElement | null} */ (document.getElementById("resMult"));
  const tEl = /** @type {HTMLSelectElement | null} */ (document.getElementById("resTol"));
  if (b1El) b1El.value = "1";
  if (b2El) b2El.value = "0";
  if (mEl) mEl.value = "2";
  if (tEl) tEl.value = "10";

  function updateRes() {
    if (!b1El || !b2El || !mEl || !tEl) return;
    const r = decodeResistor(Number(b1El.value), Number(b2El.value), Number(mEl.value), Number(tEl.value));
    const outEl = document.getElementById("resOut");
    if (outEl) outEl.innerHTML = "<strong>" + r.formatted + " " + r.tol + "</strong> (" + r.ohms + " Ω)";
  }
  [b1El, b2El, mEl, tEl].forEach(function (el) {
    if (el) el.addEventListener("change", updateRes);
  });
  updateRes();

  function updateZener() {
    const vinEl = /** @type {HTMLInputElement | null} */ (document.getElementById("zVin"));
    const vzEl = /** @type {HTMLInputElement | null} */ (document.getElementById("zVz"));
    const ilEl = /** @type {HTMLInputElement | null} */ (document.getElementById("zIL"));
    const izEl = /** @type {HTMLInputElement | null} */ (document.getElementById("zIz"));
    const out = document.getElementById("zOut");
    if (!vinEl || !vzEl || !ilEl || !izEl || !out) return;
    const vin = parseFloat(vinEl.value) || 0;
    const vz = parseFloat(vzEl.value) || 0;
    const il = parseFloat(ilEl.value) || 0;
    const iz = parseFloat(izEl.value) || 0;
    if (vin <= vz || il + iz <= 0) {
      out.className = "callout callout--warn";
      out.textContent = "Ensure V_in > V_z and total current > 0 mA.";
      return;
    }
    const iTotalA = (il + iz) / 1000;
    const rs = (vin - vz) / iTotalA;
    const prs = (vin - vz) * iTotalA;
    const pzNoLoad = vz * ((vin - vz) / rs);
    out.className = "callout callout--ok";
    out.innerHTML =
      "<strong>Max R_s = " +
      rs.toFixed(1) +
      " Ω</strong> · Resistor Power: " +
      (prs * 1000).toFixed(0) +
      " mW · Zener No-Load Power: " +
      (pzNoLoad * 1000).toFixed(0) +
      " mW";
  }
  ["zVin", "zVz", "zIL", "zIz"].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.addEventListener("input", updateZener);
  });
  updateZener();
}

/**
 * Renders WPM reading speed timer for Communicative English (`26EGC01`).
 * @param {HTMLElement | null} host
 * @param {string} code
 */
export function renderWpmTimer(host, code) {
  if (!host || code !== "26EGC01") return;
  const passage =
    "Effective engineering communication bridges complex technical analysis and practical execution across multidisciplinary teams. When engineers read technical specifications, journal abstracts, or project feasibility reports, two distinct reading strategies govern comprehension efficiency: skimming and scanning. Skimming involves sweeping rapidly through headings, topic sentences, and concluding summaries to grasp the central thesis and organizational structure of a document without getting slowed down by granular numerical details. Scanning, in contrast, targets a specific piece of data such as a material tolerance, safety threshold, formula constant, or citation date by letting the eye move swiftly down the page until the target token stands out. Practicing active phrase chunking rather than word-by-word vocalization raises reading speed from an average of 180 words per minute to well over 300 words per minute while preserving high factual recall for university comprehension passages and technical documentation reviews.";
  const words = passage.trim().split(/\s+/).length;
  let startTs = 0;
  /** @type {ReturnType<typeof setInterval> | null} */
  let timer = null;

  host.innerHTML =
    '<div class="card">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
    "<h3>Unit II Reading Speed (WPM) Practice Timer (" +
    words +
    " words)</h3>" +
    '<span id="wpmClock" class="badge badge--accent mono">0.0s</span>' +
    "</div>" +
    '<p class="measure">' +
    window.CS.escapeHtml(passage) +
    "</p>" +
    '<div class="row-wrap">' +
    '<button type="button" id="wpmStartBtn" class="btn btn--sm btn--primary">Start Reading</button>' +
    '<button type="button" id="wpmStopBtn" class="btn btn--sm btn--secondary" disabled>Finished Reading</button>' +
    "</div>" +
    '<div id="wpmResult" class="callout" hidden></div>' +
    "</div>";

  const startBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById("wpmStartBtn"));
  const stopBtn = /** @type {HTMLButtonElement | null} */ (document.getElementById("wpmStopBtn"));
  const clock = document.getElementById("wpmClock");
  const res = document.getElementById("wpmResult");
  if (!startBtn || !stopBtn || !clock || !res) return;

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
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    const sec = Math.max(1, (Date.now() - startTs) / 1000);
    const wpm = Math.round((words / sec) * 60);
    startBtn.disabled = false;
    stopBtn.disabled = true;
    res.hidden = false;
    const tier =
      wpm >= 300 ? "Rapid Skimming / Scanning" : wpm >= 200 ? "Fluent Academic Reading" : "Careful Intensive Reading";
    res.innerHTML =
      "<strong>" +
      wpm +
      " WPM</strong> (" +
      sec.toFixed(1) +
      "s for " +
      words +
      " words) — Mode: <strong>" +
      tier +
      "</strong>.";
  });
}
