(function () {
  function esc(s) {
    return window.CS ? window.CS.escapeHtml(s) : String(s == null ? "" : s);
  }

  function evalMathExpr(raw, xVal) {
    const src = String(raw || "").replace(/\s+/g, "");
    let pos = 0;

    function peek() { return src.charAt(pos); }
    function next() { return src.charAt(pos++); }

    function parseExpr() {
      let left = parseTerm();
      while (peek() === "+" || peek() === "-") {
        const op = next();
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parsePower();
      while (peek() === "*" || peek() === "/") {
        const op = next();
        const right = parsePower();
        left = op === "*" ? left * right : left / right;
      }
      return left;
    }

    function parsePower() {
      const base = parseUnary();
      if (peek() === "^") {
        next();
        return Math.pow(base, parsePower());
      }
      return base;
    }

    function parseUnary() {
      if (peek() === "-") { next(); return -parseUnary(); }
      if (peek() === "+") { next(); return parseUnary(); }
      return parsePrimary();
    }

    function parsePrimary() {
      if (peek() === "(") {
        next();
        const val = parseExpr();
        if (peek() === ")") next();
        return val;
      }
      const rest = src.slice(pos);
      const numMatch = rest.match(/^\d+(?:\.\d+)?/);
      if (numMatch) {
        pos += numMatch[0].length;
        return parseFloat(numMatch[0]);
      }
      const idMatch = rest.match(/^[A-Za-z]+/);
      if (idMatch) {
        const name = idMatch[0].toLowerCase();
        pos += name.length;
        if (name === "x") return xVal;
        if (name === "pi") return Math.PI;
        if (name === "e") return Math.E;
        if (peek() === "(") {
          next();
          const arg = parseExpr();
          if (peek() === ")") next();
          if (name === "sin") return Math.sin(arg);
          if (name === "cos") return Math.cos(arg);
          if (name === "tan") return Math.tan(arg);
          if (name === "exp") return Math.exp(arg);
          if (name === "ln" || name === "log") return Math.log(arg);
          if (name === "sqrt") return Math.sqrt(arg);
          if (name === "abs") return Math.abs(arg);
        }
      }
      throw new Error("Invalid token near: " + src.slice(pos));
    }

    const res = parseExpr();
    if (pos < src.length) throw new Error("Unexpected trailing characters");
    return res;
  }

  function renderNumericalStepper(host, code) {
    if (!host || code !== "26MTC01") return;
    const presets = [
      { label: "Bisection / Regula: x^3 - 2*x - 5 on [2, 3]", method: "bisection", fn: "x^3 - 2*x - 5", a: "2", b: "3", n: "6" },
      { label: "Newton-Raphson: x*exp(x) - 2 near x0=1", method: "newton", fn: "x*exp(x) - 2", a: "1", b: "2", n: "6" },
      { label: "Simpson 1/3 Quadrature: 1/(1+x^2) on [0, 1]", method: "simpson13", fn: "1/(1 + x^2)", a: "0", b: "1", n: "6" }
    ];

    host.innerHTML =
      '<div class="card">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
          '<h3>Interactive Numerical Methods Stepper &amp; Plotter</h3>' +
          '<select id="nmPresetSel" class="select-input" aria-label="Syllabus numerical preset">' +
            presets.map(function (p, i) { return '<option value="' + i + '">' + esc(p.label) + '</option>'; }).join("") +
          '</select>' +
        '</div>' +
        '<div class="grid-3">' +
          '<div><label for="nmMethod" class="muted" style="font-size:0.8125rem">Method</label>' +
            '<select id="nmMethod" class="select-input" style="width:100%">' +
              '<option value="bisection">Bisection Method</option>' +
              '<option value="regula">Regula-Falsi Method</option>' +
              '<option value="newton">Newton-Raphson Method</option>' +
              '<option value="trap">Trapezoidal Rule</option>' +
              '<option value="simpson13">Simpson\'s 1/3 Rule</option>' +
              '<option value="simpson38">Simpson\'s 3/8 Rule</option>' +
            '</select></div>' +
          '<div><label for="nmFn" class="muted" style="font-size:0.8125rem">f(x) Expression</label>' +
            '<input id="nmFn" class="text-input mono" value="x^3 - 2*x - 5"></div>' +
          '<div><label for="nmA" class="muted" style="font-size:0.8125rem">a (or x0 for Newton)</label>' +
            '<input id="nmA" type="number" step="any" class="text-input mono" value="2"></div>' +
          '<div><label for="nmB" class="muted" style="font-size:0.8125rem">b (Upper bound)</label>' +
            '<input id="nmB" type="number" step="any" class="text-input mono" value="3"></div>' +
          '<div><label for="nmN" class="muted" style="font-size:0.8125rem">Steps / Subintervals (n)</label>' +
            '<input id="nmN" type="number" min="2" max="24" class="text-input mono" value="6"></div>' +
          '<div style="display:flex;align-items:flex-end"><button type="button" id="nmRunBtn" class="btn btn--primary" style="width:100%">Compute Steps</button></div>' +
        '</div>' +
        '<div id="nmSummary" class="callout" style="margin-top:4px"></div>' +
        '<div class="grid-2">' +
          '<div id="nmTableHost" class="table-wrap"></div>' +
          '<div id="nmPlotHost" class="glance-box" style="display:flex;align-items:center;justify-content:center"></div>' +
        '</div>' +
      '</div>';

    function runSolver() {
      const method = document.getElementById("nmMethod").value;
      const fnStr = document.getElementById("nmFn").value;
      let a = parseFloat(document.getElementById("nmA").value);
      let b = parseFloat(document.getElementById("nmB").value);
      let n = Math.max(2, Math.min(24, parseInt(document.getElementById("nmN").value, 10) || 6));
      const sumEl = document.getElementById("nmSummary");
      const tblEl = document.getElementById("nmTableHost");
      const plotEl = document.getElementById("nmPlotHost");

      try {
        const f = function (x) { return evalMathExpr(fnStr, x); };
        const rows = [];
        let resultMsg = "";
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
          resultMsg = "Estimated Root ≈ <strong>" + markerX.toFixed(6) + "</strong> (f(x) = " + f(markerX).toExponential(2) + ")";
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
          resultMsg = "Newton-Raphson Root ≈ <strong>" + markerX.toFixed(6) + "</strong>";
        } else {
          if (method === "simpson13" && n % 2 !== 0) n++;
          if (method === "simpson38" && n % 3 !== 0) n += (3 - (n % 3));
          const h = (b - a) / n;
          let sum = 0;
          for (let i = 0; i <= n; i++) {
            const xi = a + i * h;
            const yi = f(xi);
            let w = 1;
            if (i > 0 && i < n) {
              if (method === "trap") w = 2;
              else if (method === "simpson13") w = (i % 2 === 0) ? 2 : 4;
              else w = (i % 3 === 0) ? 2 : 3;
            }
            sum += w * yi;
            rows.push([i, xi.toFixed(4), yi.toFixed(6), "w=" + w]);
          }
          const integral = method === "trap" ? (h / 2) * sum : (method === "simpson13" ? (h / 3) * sum : (3 * h / 8) * sum);
          resultMsg = "Estimated Integral &int;f(x)dx ≈ <strong>" + integral.toFixed(6) + "</strong> (n=" + n + ", h=" + h.toFixed(4) + ")";
        }

        sumEl.className = "callout callout--ok";
        sumEl.innerHTML = resultMsg;
        const headers = (method === "trap" || method === "simpson13" || method === "simpson38")
          ? ["i", "x_i", "y_i", "Weight"]
          : ["n", "x_n", "f(x_n)", "Error |Δ|"];
        tblEl.innerHTML = '<table><caption>Iteration Output</caption><thead><tr>' +
          headers.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join("") +
          '</tr></thead><tbody>' +
          rows.map(function (r) {
            return '<tr>' + r.map(function (c) { return '<td class="mono">' + esc(c) + '</td>'; }).join("") + '</tr>';
          }).join("") +
          '</tbody></table>';

        const pMin = Math.min(parseFloat(document.getElementById("nmA").value), parseFloat(document.getElementById("nmB").value));
        const pMax = Math.max(pMin + 0.5, parseFloat(document.getElementById("nmB").value));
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
        if (yMax === yMin) { yMax += 1; yMin -= 1; }
        const W = 280;
        const H = 170;
        const sx = function (x) { return 20 + ((x - pMin) / (pMax - pMin)) * (W - 40); };
        const sy = function (y) { return H - 20 - ((y - yMin) / (yMax - yMin)) * (H - 40); };
        const zeroY = (yMin <= 0 && yMax >= 0) ? sy(0) : (H - 20);
        const pathD = pts.map(function (p, i) { return (i === 0 ? "M" : "L") + sx(p.x).toFixed(1) + "," + sy(p.y).toFixed(1); }).join(" ");
        const dotSvg = (markerX !== null && isFinite(markerX))
          ? '<circle cx="' + sx(markerX).toFixed(1) + '" cy="' + sy(f(markerX)).toFixed(1) + '" r="5" fill="var(--ok)"/>'
          : "";
        plotEl.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:320px;height:auto" role="img" aria-label="Function plot">' +
          '<line x1="20" y1="' + zeroY.toFixed(1) + '" x2="' + (W - 20) + '" y2="' + zeroY.toFixed(1) + '" stroke="currentColor" stroke-opacity="0.3" stroke-dasharray="4 3"/>' +
          '<path d="' + pathD + '" fill="none" stroke="var(--action)" stroke-width="2.5"/>' +
          dotSvg +
          '<text x="20" y="14" font-size="11" fill="currentColor">y in [' + yMin.toFixed(2) + ', ' + yMax.toFixed(2) + ']</text>' +
        '</svg>';
      } catch (err) {
        sumEl.className = "callout callout--err";
        sumEl.textContent = "Solver error: " + err.message;
      }
    }

    document.getElementById("nmPresetSel").addEventListener("change", function (e) {
      const p = presets[Number(e.target.value)];
      if (!p) return;
      document.getElementById("nmMethod").value = p.method;
      document.getElementById("nmFn").value = p.fn;
      document.getElementById("nmA").value = p.a;
      document.getElementById("nmB").value = p.b;
      document.getElementById("nmN").value = p.n;
      runSolver();
    });
    document.getElementById("nmRunBtn").addEventListener("click", runSolver);
    runSolver();
  }

  function renderCMemoryVisualizer(host, code) {
    if (!host || (code !== "26CSC01" && code !== "26CSC02")) return;
    const programs = [
      {
        title: "1. Pointer Arithmetic",
        lines: [
          "int a[3] = {10, 20, 30};",
          "int *p = a;",
          "printf(\"%d\", *p);",
          "p = p + 2;",
          "printf(\" %d\", *p);"
        ],
        steps: [
          { line: 0, stack: ["main()"], mem: [{ name: "a[0]", addr: "0x1000", val: "10" }, { name: "a[1]", addr: "0x1004", val: "20" }, { name: "a[2]", addr: "0x1008", val: "30" }], out: "" },
          { line: 1, stack: ["main()"], mem: [{ name: "a[0..2]", addr: "0x1000", val: "{10,20,30}" }, { name: "p", addr: "0x2000", val: "0x1000 -> a[0]" }], out: "" },
          { line: 2, stack: ["main()"], mem: [{ name: "*p", addr: "0x1000", val: "10" }, { name: "p", addr: "0x2000", val: "0x1000" }], out: "10" },
          { line: 3, stack: ["main()"], mem: [{ name: "p (p += 2*sizeof(int))", addr: "0x2000", val: "0x1008 -> a[2]" }], out: "10" },
          { line: 4, stack: ["main()"], mem: [{ name: "*p", addr: "0x1008", val: "30" }], out: "10 30" }
        ]
      },
      {
        title: "2. 1D/2D Array Row-Major Memory",
        lines: [
          "int m[2][2] = {{1, 2}, {3, 4}};",
          "int *ptr = &m[0][0];",
          "int val = *(ptr + 3);"
        ],
        steps: [
          { line: 0, stack: ["main()"], mem: [{ name: "m[0][0]", addr: "0x3000", val: "1" }, { name: "m[0][1]", addr: "0x3004", val: "2" }, { name: "m[1][0]", addr: "0x3008", val: "3" }, { name: "m[1][1]", addr: "0x300C", val: "4" }], out: "" },
          { line: 1, stack: ["main()"], mem: [{ name: "ptr", addr: "0x3100", val: "0x3000" }], out: "" },
          { line: 2, stack: ["main()"], mem: [{ name: "val (*(ptr+3))", addr: "0x300C", val: "4" }], out: "val = 4" }
        ]
      },
      {
        title: "3. Call-by-Value vs Reference",
        lines: [
          "void swapRef(int *a, int *b) {",
          "  int t = *a; *a = *b; *b = t;",
          "}",
          "int x = 5, y = 9;",
          "swapRef(&x, &y);"
        ],
        steps: [
          { line: 3, stack: ["main()"], mem: [{ name: "x", addr: "0x4000", val: "5" }, { name: "y", addr: "0x4004", val: "9" }], out: "" },
          { line: 4, stack: ["main()", "swapRef(0x4000, 0x4004)"], mem: [{ name: "a", addr: "0x4100", val: "0x4000" }, { name: "b", addr: "0x4104", val: "0x4004" }], out: "" },
          { line: 1, stack: ["main()", "swapRef() -> swaps targets"], mem: [{ name: "x (*a)", addr: "0x4000", val: "9" }, { name: "y (*b)", addr: "0x4004", val: "5" }], out: "x=9, y=5" }
        ]
      },
      {
        title: "4. Recursion Stack (fact(3))",
        lines: [
          "int fact(int n) {",
          "  if (n <= 1) return 1;",
          "  return n * fact(n - 1);",
          "}",
          "int r = fact(3);"
        ],
        steps: [
          { line: 4, stack: ["main()", "fact(n=3)"], mem: [{ name: "n", addr: "0x5000", val: "3" }], out: "Push fact(3)" },
          { line: 2, stack: ["main()", "fact(3)", "fact(n=2)"], mem: [{ name: "n", addr: "0x5020", val: "2" }], out: "Push fact(2)" },
          { line: 1, stack: ["main()", "fact(3)", "fact(2)", "fact(n=1)"], mem: [{ name: "n", addr: "0x5040", val: "1 -> returns 1" }], out: "Base returns 1" },
          { line: 4, stack: ["main()"], mem: [{ name: "r = 3 * 2 * 1", addr: "0x5004", val: "6" }], out: "r = 6" }
        ]
      },
      {
        title: "5. Binary Search Trace",
        lines: [
          "int a[5]={5,12,18,25,31}, lo=0, hi=4, key=25;",
          "while (lo <= hi) {",
          "  int mid = (lo + hi) / 2;",
          "  if (a[mid] == key) return mid;",
          "  lo = mid + 1; /* or hi = mid - 1 */",
          "}"
        ],
        steps: [
          { line: 2, stack: ["main()"], mem: [{ name: "lo", addr: "0x6000", val: "0" }, { name: "hi", addr: "0x6004", val: "4" }, { name: "mid", addr: "0x6008", val: "2 (a[2]=18 < 25)" }], out: "" },
          { line: 4, stack: ["main()"], mem: [{ name: "lo", addr: "0x6000", val: "3" }, { name: "hi", addr: "0x6004", val: "4" }], out: "Search right half" },
          { line: 3, stack: ["main()"], mem: [{ name: "mid", addr: "0x6008", val: "3 (a[3]=25 == 25)" }], out: "Found at index 3" }
        ]
      },
      {
        title: "6. Bubble Sort Pass",
        lines: [
          "int a[4] = {40, 10, 30, 20};",
          "/* i=0, j=0: a[0]>a[1] swap */",
          "/* i=0, j=1: a[1]>a[2] swap */",
          "/* i=0, j=2: a[2]>a[3] swap */"
        ],
        steps: [
          { line: 0, stack: ["main()"], mem: [{ name: "a[0..3]", addr: "0x7000", val: "[40, 10, 30, 20]" }], out: "Initial array" },
          { line: 1, stack: ["main()"], mem: [{ name: "swap(40,10)", addr: "0x7000", val: "[10, 40, 30, 20]" }], out: "j=0 swapped" },
          { line: 2, stack: ["main()"], mem: [{ name: "swap(40,30)", addr: "0x7000", val: "[10, 30, 40, 20]" }], out: "j=1 swapped" },
          { line: 3, stack: ["main()"], mem: [{ name: "swap(40,20)", addr: "0x7000", val: "[10, 30, 20, 40]" }], out: "Largest 40 bubbled to end" }
        ]
      }
    ];

    let progIdx = 0;
    let stepIdx = 0;

    function draw() {
      const p = programs[progIdx];
      const st = p.steps[stepIdx];
      host.innerHTML =
        '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
            '<h3>Interactive C Memory &amp; Dry-Run Visualizer</h3>' +
            '<select id="cVisProgSel" class="select-input" aria-label="Select C trace program">' +
              programs.map(function (pr, i) { return '<option value="' + i + '"' + (i === progIdx ? " selected" : "") + '>' + esc(pr.title) + '</option>'; }).join("") +
            '</select>' +
          '</div>' +
          '<div class="grid-2">' +
            '<pre class="code-block" style="margin:0">' +
              p.lines.map(function (ln, li) {
                const active = li === st.line;
                const hl = window.CS_TOOLS && window.CS_TOOLS.highlightCCode ? window.CS_TOOLS.highlightCCode(ln) : esc(ln);
                return '<div style="padding:2px 6px;border-radius:4px;' + (active ? "background:var(--action-soft);border-left:3px solid var(--action)" : "") + '">' + hl + '</div>';
              }).join("") +
            '</pre>' +
            '<div class="stack">' +
              '<div><strong>Call Stack Frames:</strong> <span class="mono">' + st.stack.map(esc).join(" -> ") + '</span></div>' +
              '<div class="grid-2">' +
                st.mem.map(function (m) {
                  return '<div class="glance-box" style="padding:10px"><div class="mono muted" style="font-size:0.75rem">' + esc(m.addr) + '</div><strong>' + esc(m.name) + '</strong><div class="mono" style="color:var(--action)">' + esc(m.val) + '</div></div>';
                }).join("") +
              '</div>' +
              '<div class="callout"><strong>Console Output:</strong> <span class="mono">' + esc(st.out || "(none yet)") + '</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="row-wrap">' +
            '<button type="button" id="cVisPrev" class="btn btn--sm btn--secondary"' + (stepIdx <= 0 ? " disabled" : "") + '>Prev</button>' +
            '<button type="button" id="cVisNext" class="btn btn--sm btn--primary"' + (stepIdx >= p.steps.length - 1 ? " disabled" : "") + '>Next</button>' +
            '<button type="button" id="cVisReset" class="btn btn--sm btn--secondary">Reset</button>' +
            '<span class="muted mono" style="font-size:0.875rem">Step ' + (stepIdx + 1) + ' / ' + p.steps.length + '</span>' +
          '</div>' +
        '</div>';

      document.getElementById("cVisProgSel").addEventListener("change", function (e) {
        progIdx = Number(e.target.value);
        stepIdx = 0;
        draw();
      });
      document.getElementById("cVisPrev").addEventListener("click", function () { stepIdx = Math.max(0, stepIdx - 1); draw(); });
      document.getElementById("cVisNext").addEventListener("click", function () { stepIdx = Math.min(p.steps.length - 1, stepIdx + 1); draw(); });
      document.getElementById("cVisReset").addEventListener("click", function () { stepIdx = 0; draw(); });
    }
    draw();
  }

  function renderQuantumSimulator(host, code) {
    if (!host || code !== "26PYC01") return;
    let twoQubit = true;
    let state = [{ re: 1, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }];
    let log = ["Initialized |00>"];

    function cMul(a, b) { return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }; }
    function cAdd(a, b) { return { re: a.re + b.re, im: a.im + b.im }; }
    function cMag2(a) { return a.re * a.re + a.im * a.im; }

    function apply1Q(target, m00, m01, m10, m11, label) {
      const next = state.map(function (c) { return { re: c.re, im: c.im }; });
      if (!twoQubit) {
        const a0 = state[0];
        const a1 = state[1];
        next[0] = cAdd(cMul(m00, a0), cMul(m01, a1));
        next[1] = cAdd(cMul(m10, a0), cMul(m11, a1));
      } else if (target === 0) {
        for (let b1 = 0; b1 <= 1; b1++) {
          const i0 = b1;
          const i1 = 2 + b1;
          next[i0] = cAdd(cMul(m00, state[i0]), cMul(m01, state[i1]));
          next[i1] = cAdd(cMul(m10, state[i0]), cMul(m11, state[i1]));
        }
      } else {
        for (let b0 = 0; b0 <= 1; b0++) {
          const i0 = b0 * 2;
          const i1 = b0 * 2 + 1;
          next[i0] = cAdd(cMul(m00, state[i0]), cMul(m01, state[i1]));
          next[i1] = cAdd(cMul(m10, state[i0]), cMul(m11, state[i1]));
        }
      }
      state = next;
      log.push(label);
      draw();
    }

    const S2 = Math.SQRT1_2;
    const ONE = { re: 1, im: 0 };
    const ZERO = { re: 0, im: 0 };
    const NEG1 = { re: -1, im: 0 };
    const I_POS = { re: 0, im: 1 };
    const I_NEG = { re: 0, im: -1 };
    const HVAL = { re: S2, im: 0 };
    const NHVAL = { re: -S2, im: 0 };

    function fmtAmp(c) {
      const r = Math.abs(c.re) < 1e-4 ? 0 : c.re;
      const im = Math.abs(c.im) < 1e-4 ? 0 : c.im;
      if (r === 0 && im === 0) return "";
      if (im === 0) return r.toFixed(3);
      if (r === 0) return im.toFixed(3) + "i";
      return "(" + r.toFixed(2) + (im >= 0 ? "+" : "") + im.toFixed(2) + "i)";
    }

    function draw() {
      const kets = twoQubit ? ["|00⟩", "|01⟩", "|10⟩", "|11⟩"] : ["|0⟩", "|1⟩"];
      const terms = [];
      kets.forEach(function (k, i) {
        const s = fmtAmp(state[i]);
        if (s) terms.push(s + k);
      });
      const dirac = terms.length ? terms.join(" + ").replace(/\+\s*-/g, "- ") : "0";
      const probs = kets.map(function (k, i) { return { ket: k, p: Math.min(1, cMag2(state[i])) }; });

      const rho00 = twoQubit ? (cMag2(state[0]) + cMag2(state[1])) : cMag2(state[0]);
      const rho11 = twoQubit ? (cMag2(state[2]) + cMag2(state[3])) : cMag2(state[1]);
      let rho01re = state[0].re * state[2].re + state[0].im * state[2].im;
      let rho01im = state[0].im * state[2].re - state[0].re * state[2].im;
      if (twoQubit) {
        rho01re += state[1].re * state[3].re + state[1].im * state[3].im;
        rho01im += state[1].im * state[3].re - state[1].re * state[3].im;
      } else {
        rho01re = state[0].re * state[1].re + state[0].im * state[1].im;
        rho01im = state[0].im * state[1].re - state[0].re * state[1].im;
      }
      const bx = 2 * rho01re;
      const bz = rho00 - rho11;
      const cx = 110 + bx * 75;
      const cy = 110 - bz * 75;

      host.innerHTML =
        '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
            '<h3>Interactive Quantum Gate &amp; Qubit Simulator (Unit V)</h3>' +
            '<div class="row-wrap">' +
              '<button type="button" id="qModeToggleBtn" class="btn btn--sm btn--secondary">' + (twoQubit ? "2-Qubit Mode" : "1-Qubit Mode") + '</button>' +
              '<button type="button" id="qBellBtn" class="btn btn--sm btn--primary">Bell State Preset</button>' +
              '<button type="button" id="qResetBtn" class="btn btn--sm btn--secondary">Reset |0..0&gt;</button>' +
            '</div>' +
          '</div>' +
          '<div class="row-wrap">' +
            '<button type="button" class="btn btn--sm btn--secondary" data-qgate="H0">H (q0)</button>' +
            '<button type="button" class="btn btn--sm btn--secondary" data-qgate="X0">X (q0)</button>' +
            '<button type="button" class="btn btn--sm btn--secondary" data-qgate="Y0">Y (q0)</button>' +
            '<button type="button" class="btn btn--sm btn--secondary" data-qgate="Z0">Z (q0)</button>' +
            (twoQubit ? '<button type="button" class="btn btn--sm btn--secondary" data-qgate="H1">H (q1)</button><button type="button" class="btn btn--sm btn--secondary" data-qgate="X1">X (q1)</button><button type="button" class="btn btn--sm btn--secondary" data-qgate="CNOT">CNOT (0->1)</button>' : '') +
            '<button type="button" id="qMeasureBtn" class="btn btn--sm btn--primary">Measure Shot</button>' +
          '</div>' +
          '<div class="callout callout--ok"><strong>Dirac Ket |&psi;&rangle;:</strong> <span class="mono">' + esc(dirac) + '</span><br><span class="muted mono" style="font-size:0.8125rem">Circuit: ' + esc(log.slice(-6).join(" -> ")) + '</span></div>' +
          '<div class="grid-2">' +
            '<div class="stack">' +
              '<strong>Measurement Probabilities</strong>' +
              probs.map(function (item) {
                const pct = (item.p * 100).toFixed(1);
                return '<div><div style="display:flex;justify-content:space-between;font-size:0.875rem"><span class="mono">' + esc(item.ket) + '</span><span class="mono">' + pct + '%</span></div><div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div></div>';
              }).join("") +
            '</div>' +
            '<div class="glance-box" style="display:flex;flex-direction:column;align-items:center">' +
              '<strong>Qubit 0 Bloch Projection (X–Z Plane)</strong>' +
              '<svg viewBox="0 0 220 220" width="180" height="180" role="img" aria-label="Bloch sphere">' +
                '<circle cx="110" cy="110" r="75" fill="none" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5"/>' +
                '<ellipse cx="110" cy="110" rx="75" ry="22" fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-dasharray="3 3"/>' +
                '<line x1="110" y1="25" x2="110" y2="195" stroke="currentColor" stroke-opacity="0.3"/>' +
                '<line x1="25" y1="110" x2="195" y2="110" stroke="currentColor" stroke-opacity="0.3"/>' +
                '<line x1="110" y1="110" x2="' + cx.toFixed(1) + '" y2="' + cy.toFixed(1) + '" stroke="var(--action)" stroke-width="3"/>' +
                '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="6" fill="var(--action)"/>' +
                '<text x="103" y="20" font-size="11" fill="currentColor">|0&gt;</text>' +
                '<text x="103" y="210" font-size="11" fill="currentColor">|1&gt;</text>' +
                '<text x="190" y="114" font-size="11" fill="currentColor">|+&gt;</text>' +
              '</svg>' +
            '</div>' +
          '</div>' +
        '</div>';

      document.getElementById("qModeToggleBtn").addEventListener("click", function () {
        twoQubit = !twoQubit;
        state = [{ re: 1, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }];
        log = [twoQubit ? "Switched to 2-Qubit |00>" : "Switched to 1-Qubit |0>"];
        draw();
      });
      document.getElementById("qBellBtn").addEventListener("click", function () {
        twoQubit = true;
        state = [{ re: S2, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }, { re: S2, im: 0 }];
        log = ["|00>", "H(q0)", "CNOT(0->1) -> Bell State"];
        draw();
      });
      document.getElementById("qResetBtn").addEventListener("click", function () {
        state = [{ re: 1, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }];
        log = [twoQubit ? "Reset |00>" : "Reset |0>"];
        draw();
      });
      document.getElementById("qMeasureBtn").addEventListener("click", function () {
        const r = Math.random();
        let acc = 0;
        let pick = 0;
        for (let i = 0; i < (twoQubit ? 4 : 2); i++) {
          acc += cMag2(state[i]);
          if (r <= acc) { pick = i; break; }
        }
        state = [{ re: 0, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }, { re: 0, im: 0 }];
        state[pick] = { re: 1, im: 0 };
        log.push("Measured " + kets[pick]);
        draw();
      });
      host.querySelectorAll("[data-qgate]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const g = btn.getAttribute("data-qgate");
          if (g === "H0") apply1Q(0, HVAL, HVAL, HVAL, NHVAL, "H(q0)");
          else if (g === "X0") apply1Q(0, ZERO, ONE, ONE, ZERO, "X(q0)");
          else if (g === "Y0") apply1Q(0, ZERO, I_NEG, I_POS, ZERO, "Y(q0)");
          else if (g === "Z0") apply1Q(0, ONE, ZERO, ZERO, NEG1, "Z(q0)");
          else if (g === "H1") apply1Q(1, HVAL, HVAL, HVAL, NHVAL, "H(q1)");
          else if (g === "X1") apply1Q(1, ZERO, ONE, ONE, ZERO, "X(q1)");
          else if (g === "CNOT") {
            const t = state[2];
            state[2] = state[3];
            state[3] = t;
            log.push("CNOT(0->1)");
            draw();
          }
        });
      });
    }
    draw();
  }

  function renderElectronicsExplorer(host, code) {
    if (!host || (code !== "26ECC40" && code !== "26ECC41")) return;
    let mode = "rectifier";
    let rectType = "full";
    let vm = 20;
    let rl = 1000;
    let vd = 0.7;
    let sensorType = "ntc";
    let stimulus = 45;

    function draw() {
      const tabsHtml =
        '<div class="row-wrap">' +
          '<button type="button" class="btn btn--sm ' + (mode === "rectifier" ? "btn--primary" : "btn--secondary") + '" data-em="rectifier">Rectifier Waveforms</button>' +
          '<button type="button" class="btn btn--sm ' + (mode === "sensor" ? "btn--primary" : "btn--secondary") + '" data-em="sensor">Sensor Characteristics</button>' +
        '</div>';

      let bodyHtml = "";
      if (mode === "rectifier") {
        const drop = rectType === "full" ? 2 * vd : vd;
        const vPeakOut = Math.max(0, vm - drop);
        const vdc = rectType === "full" ? (2 * vPeakOut) / Math.PI : vPeakOut / Math.PI;
        const vrms = rectType === "full" ? vPeakOut / Math.SQRT2 : vPeakOut / 2;
        const gamma = vdc > 0 ? Math.sqrt(Math.max(0, (vrms / vdc) * (vrms / vdc) - 1)) : 0;
        const piv = rectType === "full" ? vm : vm;
        const eff = rectType === "full" ? 81.2 : 40.6;
        const W = 320;
        const H = 160;
        const inPts = [];
        const outPts = [];
        for (let i = 0; i <= 60; i++) {
          const th = (i / 60) * Math.PI * 2;
          const x = 16 + (i / 60) * (W - 32);
          const vin = vm * Math.sin(th);
          let vout = 0;
          if (rectType === "half") vout = vin > vd ? vin - vd : 0;
          else vout = Math.abs(vin) > 2 * vd ? Math.abs(vin) - 2 * vd : 0;
          const yi = 80 - (vin / 50) * 62;
          const yo = 80 - (vout / 50) * 62;
          inPts.push((i === 0 ? "M" : "L") + x.toFixed(1) + "," + yi.toFixed(1));
          outPts.push((i === 0 ? "M" : "L") + x.toFixed(1) + "," + yo.toFixed(1));
        }

        bodyHtml =
          '<div class="grid-3">' +
            '<div><label for="recTypeSel" class="muted" style="font-size:0.8125rem">Topology</label>' +
              '<select id="recTypeSel" class="select-input" style="width:100%"><option value="half"' + (rectType === "half" ? " selected" : "") + '>Half-Wave Rectifier</option><option value="full"' + (rectType === "full" ? " selected" : "") + '>Full-Wave Bridge</option></select></div>' +
            '<div><label for="recVmRange" class="muted" style="font-size:0.8125rem">Peak V_m: ' + vm + ' V</label>' +
              '<input id="recVmRange" type="range" min="5" max="50" value="' + vm + '" style="width:100%;min-height:44px"></div>' +
            '<div><label for="recVdSel" class="muted" style="font-size:0.8125rem">Diode Model (R_L=' + rl + ' Ω)</label>' +
              '<select id="recVdSel" class="select-input" style="width:100%"><option value="0.7"' + (vd === 0.7 ? " selected" : "") + '>Silicon (0.7 V drop)</option><option value="0"' + (vd === 0 ? " selected" : "") + '>Ideal Diode (0 V)</option></select></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="glance-box"><svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:340px;height:auto" role="img" aria-label="Rectifier waveform">' +
              '<line x1="16" y1="80" x2="' + (W - 16) + '" y2="80" stroke="currentColor" stroke-opacity="0.3"/>' +
              '<path d="' + inPts.join(" ") + '" fill="none" stroke="currentColor" stroke-opacity="0.4" stroke-dasharray="4 3" stroke-width="1.5"/>' +
              '<path d="' + outPts.join(" ") + '" fill="none" stroke="var(--action)" stroke-width="2.5"/>' +
              '<text x="16" y="16" font-size="11" fill="currentColor">Dashed: V_in | Magenta Solid: V_out</text>' +
            '</svg></div>' +
            '<div class="callout callout--ok">' +
              '<strong>V_dc:</strong> <span class="mono">' + vdc.toFixed(2) + ' V</span><br>' +
              '<strong>V_rms:</strong> <span class="mono">' + vrms.toFixed(2) + ' V</span><br>' +
              '<strong>Ripple Factor (&gamma;):</strong> <span class="mono">' + gamma.toFixed(3) + '</span><br>' +
              '<strong>PIV per Diode:</strong> <span class="mono">' + piv.toFixed(1) + ' V</span> · <strong>Max Efficiency:</strong> <span class="mono">' + eff + '%</span>' +
            '</div>' +
          '</div>';
      } else {
        const sMeta = {
          ntc: { name: "NTC Thermistor", unit: "°C", min: 0, max: 120, calc: function (t) { return 10 * Math.exp(3950 * (1 / (t + 273.15) - 1 / 298.15)); }, outLabel: function (v) { return v.toFixed(2) + " kΩ"; } },
          strain: { name: "Strain Gauge (GF=2.0)", unit: "με", min: 0, max: 2000, calc: function (s) { return (2.0 * (s * 1e-6) * 5.0 / 4) * 1000; }, outLabel: function (v) { return v.toFixed(3) + " mV (5V bridge)"; } },
          lvdt: { name: "LVDT Displacement", unit: "mm", min: -10, max: 10, calc: function (d) { return Math.abs(d) * 0.45; }, outLabel: function (v, d) { return v.toFixed(2) + " Vrms (" + (d >= 0 ? "In-phase 0°" : "Out-of-phase 180°") + ")"; } },
          photo: { name: "Photodiode Response", unit: "lux", min: 0, max: 1000, calc: function (lx) { return lx * 0.085; }, outLabel: function (v) { return v.toFixed(1) + " μA reverse photocurrent"; } }
        }[sensorType];
        const clStim = Math.max(sMeta.min, Math.min(sMeta.max, stimulus));
        const W = 320;
        const H = 160;
        const pts = [];
        let maxY = 1e-6;
        for (let i = 0; i <= 40; i++) {
          const xVal = sMeta.min + ((sMeta.max - sMeta.min) * i) / 40;
          const yVal = sMeta.calc(xVal);
          if (yVal > maxY) maxY = yVal;
          pts.push({ xVal: xVal, yVal: yVal });
        }
        const sx = function (xVal) { return 20 + ((xVal - sMeta.min) / (sMeta.max - sMeta.min)) * (W - 40); };
        const sy = function (yVal) { return H - 20 - (yVal / maxY) * (H - 42); };
        const pathD = pts.map(function (p, i) { return (i === 0 ? "M" : "L") + sx(p.xVal).toFixed(1) + "," + sy(p.yVal).toFixed(1); }).join(" ");
        const curY = sMeta.calc(clStim);

        bodyHtml =
          '<div class="grid-2">' +
            '<div><label for="sensTypeSel" class="muted" style="font-size:0.8125rem">Sensor Transducer</label>' +
              '<select id="sensTypeSel" class="select-input" style="width:100%">' +
                '<option value="ntc"' + (sensorType === "ntc" ? " selected" : "") + '>NTC Thermistor (Steinhart-Hart)</option>' +
                '<option value="strain"' + (sensorType === "strain" ? " selected" : "") + '>Quarter-Bridge Strain Gauge</option>' +
                '<option value="lvdt"' + (sensorType === "lvdt" ? " selected" : "") + '>LVDT Linear Displacement</option>' +
                '<option value="photo"' + (sensorType === "photo" ? " selected" : "") + '>Photodiode Reverse Mode</option>' +
              '</select></div>' +
            '<div><label for="sensStimRange" class="muted" style="font-size:0.8125rem">Input (' + clStim + ' ' + sMeta.unit + ')</label>' +
              '<input id="sensStimRange" type="range" min="' + sMeta.min + '" max="' + sMeta.max + '" value="' + clStim + '" style="width:100%;min-height:44px"></div>' +
          '</div>' +
          '<div class="grid-2">' +
            '<div class="glance-box"><svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:340px;height:auto" role="img" aria-label="Sensor transfer curve">' +
              '<line x1="20" y1="' + (H - 20) + '" x2="' + (W - 20) + '" y2="' + (H - 20) + '" stroke="currentColor" stroke-opacity="0.35"/>' +
              '<path d="' + pathD + '" fill="none" stroke="var(--action)" stroke-width="2.5"/>' +
              '<circle cx="' + sx(clStim).toFixed(1) + '" cy="' + sy(curY).toFixed(1) + '" r="5" fill="var(--ok)"/>' +
            '</svg></div>' +
            '<div class="callout callout--ok">' +
              '<strong>' + esc(sMeta.name) + '</strong><br>' +
              'Stimulus: <span class="mono">' + clStim + ' ' + esc(sMeta.unit) + '</span><br>' +
              'Output: <span class="mono">' + esc(sMeta.outLabel(curY, clStim)) + '</span>' +
            '</div>' +
          '</div>';
      }

      host.innerHTML =
        '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
            '<h3>Interactive Electronics &amp; Sensor Curve Explorer</h3>' +
            tabsHtml +
          '</div>' +
          bodyHtml +
        '</div>';

      host.querySelectorAll("[data-em]").forEach(function (b) {
        b.addEventListener("click", function () { mode = b.getAttribute("data-em"); draw(); });
      });
      const recSel = document.getElementById("recTypeSel");
      if (recSel) recSel.addEventListener("change", function (e) { rectType = e.target.value; draw(); });
      const vmRng = document.getElementById("recVmRange");
      if (vmRng) vmRng.addEventListener("input", function (e) { vm = Number(e.target.value); draw(); });
      const vdSel = document.getElementById("recVdSel");
      if (vdSel) vdSel.addEventListener("change", function (e) { vd = parseFloat(e.target.value); draw(); });
      const sSel = document.getElementById("sensTypeSel");
      if (sSel) sSel.addEventListener("change", function (e) { sensorType = e.target.value; stimulus = sensorType === "lvdt" ? 4 : (sensorType === "strain" ? 800 : 45); draw(); });
      const sRng = document.getElementById("sensStimRange");
      if (sRng) sRng.addEventListener("input", function (e) { stimulus = Number(e.target.value); draw(); });
    }
    draw();
  }

  window.CS_SIMS = {
    evalMathExpr: evalMathExpr,
    renderNumericalStepper: renderNumericalStepper,
    renderCMemoryVisualizer: renderCMemoryVisualizer,
    renderQuantumSimulator: renderQuantumSimulator,
    renderElectronicsExplorer: renderElectronicsExplorer
  };
})();
