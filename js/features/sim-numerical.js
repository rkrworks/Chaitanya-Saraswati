import { evalMathExpr } from "../logic/math-eval.js";

/**
 * Escapes HTML text via `window.CS.escapeHtml` when present.
 * @param {unknown} s
 * @returns {string}
 */
function esc(s) {
  return window.CS ? window.CS.escapeHtml(s) : String(s == null ? "" : s);
}

/**
 * Renders the interactive numerical methods solver and SVG curve plotter for `26MTC01`.
 * @param {HTMLElement | null} host
 * @param {string} code
 */
export function renderNumericalStepper(host, code) {
  if (!host || code !== "26MTC01") return;
  const presets = [
    {
      label: "Bisection / Regula: x^3 - 2*x - 5 on [2, 3]",
      method: "bisection",
      fn: "x^3 - 2*x - 5",
      a: "2",
      b: "3",
      n: "6"
    },
    { label: "Newton-Raphson: x*exp(x) - 2 near x0=1", method: "newton", fn: "x*exp(x) - 2", a: "1", b: "2", n: "6" },
    {
      label: "Simpson 1/3 Quadrature: 1/(1+x^2) on [0, 1]",
      method: "simpson13",
      fn: "1/(1 + x^2)",
      a: "0",
      b: "1",
      n: "6"
    }
  ];

  host.innerHTML =
    '<div class="card">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
    "<h3>Interactive Numerical Methods Stepper &amp; Plotter</h3>" +
    '<select id="nmPresetSel" class="select-input" aria-label="Syllabus numerical preset">' +
    presets
      .map(function (p, i) {
        return '<option value="' + i + '">' + esc(p.label) + "</option>";
      })
      .join("") +
    "</select>" +
    "</div>" +
    '<div class="grid-3">' +
    '<div><label for="nmMethod" class="muted" style="font-size:0.8125rem">Method</label>' +
    '<select id="nmMethod" class="select-input" style="width:100%">' +
    '<option value="bisection">Bisection Method</option>' +
    '<option value="regula">Regula-Falsi Method</option>' +
    '<option value="newton">Newton-Raphson Method</option>' +
    '<option value="trap">Trapezoidal Rule</option>' +
    '<option value="simpson13">Simpson\'s 1/3 Rule</option>' +
    '<option value="simpson38">Simpson\'s 3/8 Rule</option>' +
    "</select></div>" +
    '<div><label for="nmFn" class="muted" style="font-size:0.8125rem">f(x) Expression</label>' +
    '<input id="nmFn" class="text-input mono" value="x^3 - 2*x - 5"></div>' +
    '<div><label for="nmA" class="muted" style="font-size:0.8125rem">a (or x0 for Newton)</label>' +
    '<input id="nmA" type="number" step="any" class="text-input mono" value="2"></div>' +
    '<div><label for="nmB" class="muted" style="font-size:0.8125rem">b (Upper bound)</label>' +
    '<input id="nmB" type="number" step="any" class="text-input mono" value="3"></div>' +
    '<div><label for="nmN" class="muted" style="font-size:0.8125rem">Steps / Subintervals (n)</label>' +
    '<input id="nmN" type="number" min="2" max="24" class="text-input mono" value="6"></div>' +
    '<div style="display:flex;align-items:flex-end"><button type="button" id="nmRunBtn" class="btn btn--primary" style="width:100%">Compute Steps</button></div>' +
    "</div>" +
    '<div id="nmSummary" class="callout" style="margin-top:4px"></div>' +
    '<div class="grid-2">' +
    '<div id="nmTableHost" class="table-wrap"></div>' +
    '<div id="nmPlotHost" class="glance-box" style="display:flex;align-items:center;justify-content:center"></div>' +
    "</div>" +
    "</div>";

  function runSolver() {
    const methodEl = /** @type {HTMLSelectElement | null} */ (document.getElementById("nmMethod"));
    const fnEl = /** @type {HTMLInputElement | null} */ (document.getElementById("nmFn"));
    const aEl = /** @type {HTMLInputElement | null} */ (document.getElementById("nmA"));
    const bEl = /** @type {HTMLInputElement | null} */ (document.getElementById("nmB"));
    const nEl = /** @type {HTMLInputElement | null} */ (document.getElementById("nmN"));
    const sumEl = document.getElementById("nmSummary");
    const tblEl = document.getElementById("nmTableHost");
    const plotEl = document.getElementById("nmPlotHost");
    if (!methodEl || !fnEl || !aEl || !bEl || !nEl || !sumEl || !tblEl || !plotEl) return;

    const method = methodEl.value;
    const fnStr = fnEl.value;
    let a = parseFloat(aEl.value);
    let b = parseFloat(bEl.value);
    let n = Math.max(2, Math.min(24, parseInt(nEl.value, 10) || 6));

    try {
      const f = function (x) {
        return evalMathExpr(fnStr, x);
      };
      /** @type {Array<Array<string | number>>} */
      const rows = [];
      let resultMsg = "";
      /** @type {number | null} */
      let markerX = null;

      if (method === "bisection" || method === "regula") {
        let xPrev = a;
        for (let i = 1; i <= n; i++) {
          const fa = f(a);
          const fb = f(b);
          if (!isFinite(fa) || !isFinite(fb)) throw new Error("Function returned NaN/Infinity");
          const xn = method === "bisection" ? (a + b) / 2 : (a * fb - b * fa) / (fb - fa || 1e-12);
          const fxn = f(xn);
          const err = Math.abs(xn - xPrev);
          rows.push([i, xn.toFixed(6), fxn.toExponential(3), err.toExponential(3)]);
          if (fa * fxn <= 0) b = xn;
          else a = xn;
          xPrev = xn;
          markerX = xn;
        }
        resultMsg =
          "Estimated Root ≈ <strong>" +
          (markerX !== null ? markerX.toFixed(6) : "") +
          "</strong> (f(x) = " +
          (markerX !== null ? f(markerX).toExponential(2) : "") +
          ")";
      } else if (method === "newton") {
        let xn = a;
        const h = 1e-6;
        for (let i = 1; i <= n; i++) {
          const fx = f(xn);
          const dfx = (f(xn + h) - f(xn - h)) / (2 * h);
          if (Math.abs(dfx) < 1e-12) throw new Error("Derivative near zero");
          const xNext = xn - fx / dfx;
          const err = Math.abs(xNext - xn);
          rows.push([i, xNext.toFixed(6), f(xNext).toExponential(3), err.toExponential(3)]);
          xn = xNext;
          markerX = xNext;
        }
        resultMsg = "Newton-Raphson Root ≈ <strong>" + (markerX !== null ? markerX.toFixed(6) : "") + "</strong>";
      } else {
        if (method === "simpson13" && n % 2 !== 0) n++;
        if (method === "simpson38" && n % 3 !== 0) n += 3 - (n % 3);
        const h = (b - a) / n;
        let sum = 0;
        for (let i = 0; i <= n; i++) {
          const xi = a + i * h;
          const yi = f(xi);
          let w = 1;
          if (i > 0 && i < n) {
            if (method === "trap") w = 2;
            else if (method === "simpson13") w = i % 2 === 0 ? 2 : 4;
            else w = i % 3 === 0 ? 2 : 3;
          }
          sum += w * yi;
          rows.push([i, xi.toFixed(4), yi.toFixed(6), "w=" + w]);
        }
        const integral =
          method === "trap" ? (h / 2) * sum : method === "simpson13" ? (h / 3) * sum : ((3 * h) / 8) * sum;
        resultMsg =
          "Estimated Integral &int;f(x)dx ≈ <strong>" +
          integral.toFixed(6) +
          "</strong> (n=" +
          n +
          ", h=" +
          h.toFixed(4) +
          ")";
      }

      sumEl.className = "callout callout--ok";
      sumEl.innerHTML = resultMsg;
      const headers =
        method === "trap" || method === "simpson13" || method === "simpson38"
          ? ["i", "x_i", "y_i", "Weight"]
          : ["n", "x_n", "f(x_n)", "Error |Δ|"];
      tblEl.innerHTML =
        "<table><caption>Iteration Output</caption><thead><tr>" +
        headers
          .map(function (hd) {
            return '<th scope="col">' + esc(hd) + "</th>";
          })
          .join("") +
        "</tr></thead><tbody>" +
        rows
          .map(function (r) {
            return (
              "<tr>" +
              r
                .map(function (c) {
                  return '<td class="mono">' + esc(c) + "</td>";
                })
                .join("") +
              "</tr>"
            );
          })
          .join("") +
        "</tbody></table>";

      const pMin = Math.min(parseFloat(aEl.value), parseFloat(bEl.value));
      const pMax = Math.max(pMin + 0.5, parseFloat(bEl.value));
      /** @type {Array<{x: number, y: number}>} */
      const pts = [];
      let yMin = Infinity;
      let yMax = -Infinity;
      for (let i = 0; i <= 40; i++) {
        const x = pMin + ((pMax - pMin) * i) / 40;
        const y = f(x);
        if (isFinite(y)) {
          if (y < yMin) yMin = y;
          if (y > yMax) yMax = y;
          pts.push({ x: x, y: y });
        }
      }
      if (yMax === yMin) {
        yMax += 1;
        yMin -= 1;
      }
      const W = 280;
      const H = 170;
      const sx = function (x) {
        return 20 + ((x - pMin) / (pMax - pMin)) * (W - 40);
      };
      const sy = function (y) {
        return H - 20 - ((y - yMin) / (yMax - yMin)) * (H - 40);
      };
      const zeroY = yMin <= 0 && yMax >= 0 ? sy(0) : H - 20;
      const pathD = pts
        .map(function (pt, i) {
          return (i === 0 ? "M" : "L") + sx(pt.x).toFixed(1) + "," + sy(pt.y).toFixed(1);
        })
        .join(" ");
      const dotSvg =
        markerX !== null && isFinite(markerX)
          ? '<circle cx="' +
            sx(markerX).toFixed(1) +
            '" cy="' +
            sy(f(markerX)).toFixed(1) +
            '" r="5" fill="var(--ok)"/>'
          : "";
      plotEl.innerHTML =
        '<svg viewBox="0 0 ' +
        W +
        " " +
        H +
        '" width="100%" style="max-width:320px;height:auto" role="img" aria-label="Function plot">' +
        '<line x1="20" y1="' +
        zeroY.toFixed(1) +
        '" x2="' +
        (W - 20) +
        '" y2="' +
        zeroY.toFixed(1) +
        '" stroke="currentColor" stroke-opacity="0.3" stroke-dasharray="4 3"/>' +
        '<path d="' +
        pathD +
        '" fill="none" stroke="var(--action)" stroke-width="2.5"/>' +
        dotSvg +
        '<text x="20" y="14" font-size="11" fill="currentColor">y in [' +
        yMin.toFixed(2) +
        ", " +
        yMax.toFixed(2) +
        "]</text>" +
        "</svg>";
    } catch (err) {
      sumEl.className = "callout callout--err";
      sumEl.textContent = "Solver error: " + (err instanceof Error ? err.message : String(err));
    }
  }

  const presetSel = document.getElementById("nmPresetSel");
  if (presetSel instanceof HTMLSelectElement) {
    presetSel.addEventListener("change", function () {
      const p = presets[Number(presetSel.value)];
      if (!p) return;
      const mEl = /** @type {HTMLSelectElement | null} */ (document.getElementById("nmMethod"));
      const fnEl = /** @type {HTMLInputElement | null} */ (document.getElementById("nmFn"));
      const aEl = /** @type {HTMLInputElement | null} */ (document.getElementById("nmA"));
      const bEl = /** @type {HTMLInputElement | null} */ (document.getElementById("nmB"));
      const nEl = /** @type {HTMLInputElement | null} */ (document.getElementById("nmN"));
      if (mEl) mEl.value = p.method;
      if (fnEl) fnEl.value = p.fn;
      if (aEl) aEl.value = p.a;
      if (bEl) bEl.value = p.b;
      if (nEl) nEl.value = p.n;
      runSolver();
    });
  }
  const runBtn = document.getElementById("nmRunBtn");
  if (runBtn) runBtn.addEventListener("click", runSolver);
  runSolver();
}
