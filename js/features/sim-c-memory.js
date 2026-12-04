function esc(s) {
  return window.CS ? window.CS.escapeHtml(s) : String(s == null ? "" : s);
}

/**
 * Renders the C memory, pointer, call-stack, and dry-run step visualizer for `26CSC01` & `26CSC02`.
 * @param {HTMLElement | null} host
 * @param {string} code
 */
export function renderCMemoryVisualizer(host, code) {
  if (!host || (code !== "26CSC01" && code !== "26CSC02")) return;
  const programs = [
    {
      title: "1. Pointer Arithmetic",
      lines: ["int a[3] = {10, 20, 30};", "int *p = a;", 'printf("%d", *p);', "p = p + 2;", 'printf(" %d", *p);'],
      steps: [
        {
          line: 0,
          stack: ["main()"],
          mem: [
            { name: "a[0]", addr: "0x1000", val: "10" },
            { name: "a[1]", addr: "0x1004", val: "20" },
            { name: "a[2]", addr: "0x1008", val: "30" }
          ],
          out: ""
        },
        {
          line: 1,
          stack: ["main()"],
          mem: [
            { name: "a[0..2]", addr: "0x1000", val: "{10,20,30}" },
            { name: "p", addr: "0x2000", val: "0x1000 -> a[0]" }
          ],
          out: ""
        },
        {
          line: 2,
          stack: ["main()"],
          mem: [
            { name: "*p", addr: "0x1000", val: "10" },
            { name: "p", addr: "0x2000", val: "0x1000" }
          ],
          out: "10"
        },
        {
          line: 3,
          stack: ["main()"],
          mem: [{ name: "p (p += 2*sizeof(int))", addr: "0x2000", val: "0x1008 -> a[2]" }],
          out: "10"
        },
        { line: 4, stack: ["main()"], mem: [{ name: "*p", addr: "0x1008", val: "30" }], out: "10 30" }
      ]
    },
    {
      title: "2. 1D/2D Array Row-Major Memory",
      lines: ["int m[2][2] = {{1, 2}, {3, 4}};", "int *ptr = &m[0][0];", "int val = *(ptr + 3);"],
      steps: [
        {
          line: 0,
          stack: ["main()"],
          mem: [
            { name: "m[0][0]", addr: "0x3000", val: "1" },
            { name: "m[0][1]", addr: "0x3004", val: "2" },
            { name: "m[1][0]", addr: "0x3008", val: "3" },
            { name: "m[1][1]", addr: "0x300C", val: "4" }
          ],
          out: ""
        },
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
        {
          line: 3,
          stack: ["main()"],
          mem: [
            { name: "x", addr: "0x4000", val: "5" },
            { name: "y", addr: "0x4004", val: "9" }
          ],
          out: ""
        },
        {
          line: 4,
          stack: ["main()", "swapRef(0x4000, 0x4004)"],
          mem: [
            { name: "a", addr: "0x4100", val: "0x4000" },
            { name: "b", addr: "0x4104", val: "0x4004" }
          ],
          out: ""
        },
        {
          line: 1,
          stack: ["main()", "swapRef() -> swaps targets"],
          mem: [
            { name: "x (*a)", addr: "0x4000", val: "9" },
            { name: "y (*b)", addr: "0x4004", val: "5" }
          ],
          out: "x=9, y=5"
        }
      ]
    },
    {
      title: "4. Recursion Stack (fact(3))",
      lines: ["int fact(int n) {", "  if (n <= 1) return 1;", "  return n * fact(n - 1);", "}", "int r = fact(3);"],
      steps: [
        {
          line: 4,
          stack: ["main()", "fact(n=3)"],
          mem: [{ name: "n", addr: "0x5000", val: "3" }],
          out: "Push fact(3)"
        },
        {
          line: 2,
          stack: ["main()", "fact(3)", "fact(n=2)"],
          mem: [{ name: "n", addr: "0x5020", val: "2" }],
          out: "Push fact(2)"
        },
        {
          line: 1,
          stack: ["main()", "fact(3)", "fact(2)", "fact(n=1)"],
          mem: [{ name: "n", addr: "0x5040", val: "1 -> returns 1" }],
          out: "Base returns 1"
        },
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
        {
          line: 2,
          stack: ["main()"],
          mem: [
            { name: "lo", addr: "0x6000", val: "0" },
            { name: "hi", addr: "0x6004", val: "4" },
            { name: "mid", addr: "0x6008", val: "2 (a[2]=18 < 25)" }
          ],
          out: ""
        },
        {
          line: 4,
          stack: ["main()"],
          mem: [
            { name: "lo", addr: "0x6000", val: "3" },
            { name: "hi", addr: "0x6004", val: "4" }
          ],
          out: "Search right half"
        },
        {
          line: 3,
          stack: ["main()"],
          mem: [{ name: "mid", addr: "0x6008", val: "3 (a[3]=25 == 25)" }],
          out: "Found at index 3"
        }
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
        {
          line: 0,
          stack: ["main()"],
          mem: [{ name: "a[0..3]", addr: "0x7000", val: "[40, 10, 30, 20]" }],
          out: "Initial array"
        },
        {
          line: 1,
          stack: ["main()"],
          mem: [{ name: "swap(40,10)", addr: "0x7000", val: "[10, 40, 30, 20]" }],
          out: "j=0 swapped"
        },
        {
          line: 2,
          stack: ["main()"],
          mem: [{ name: "swap(40,30)", addr: "0x7000", val: "[10, 30, 40, 20]" }],
          out: "j=1 swapped"
        },
        {
          line: 3,
          stack: ["main()"],
          mem: [{ name: "swap(40,20)", addr: "0x7000", val: "[10, 30, 20, 40]" }],
          out: "Largest 40 bubbled to end"
        }
      ]
    }
  ];

  let progIdx = 0;
  let stepIdx = 0;

  function draw() {
    if (!host) return;
    const p = programs[progIdx];
    const st = p.steps[stepIdx];
    host.innerHTML =
      '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      "<h3>Interactive C Memory &amp; Dry-Run Visualizer</h3>" +
      '<select id="cVisProgSel" class="select-input" aria-label="Select C trace program">' +
      programs
        .map(function (pr, i) {
          return '<option value="' + i + '"' + (i === progIdx ? " selected" : "") + ">" + esc(pr.title) + "</option>";
        })
        .join("") +
      "</select>" +
      "</div>" +
      '<div class="grid-2">' +
      '<pre class="code-block" style="margin:0">' +
      p.lines
        .map(function (ln, li) {
          const active = li === st.line;
          const hl = window.CS_TOOLS && window.CS_TOOLS.highlightCCode ? window.CS_TOOLS.highlightCCode(ln) : esc(ln);
          return (
            '<div style="padding:2px 6px;border-radius:4px;' +
            (active ? "background:var(--action-soft);border-left:3px solid var(--action)" : "") +
            '">' +
            hl +
            "</div>"
          );
        })
        .join("") +
      "</pre>" +
      '<div class="stack">' +
      '<div><strong>Call Stack Frames:</strong> <span class="mono">' +
      st.stack.map(esc).join(" -> ") +
      "</span></div>" +
      '<div class="grid-2">' +
      st.mem
        .map(function (m) {
          return (
            '<div class="glance-box" style="padding:10px"><div class="mono muted" style="font-size:0.75rem">' +
            esc(m.addr) +
            "</div><strong>" +
            esc(m.name) +
            '</strong><div class="mono" style="color:var(--action)">' +
            esc(m.val) +
            "</div></div>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="callout"><strong>Console Output:</strong> <span class="mono">' +
      esc(st.out || "(none yet)") +
      "</span></div>" +
      "</div>" +
      "</div>" +
      '<div class="row-wrap">' +
      '<button type="button" id="cVisPrev" class="btn btn--sm btn--secondary"' +
      (stepIdx <= 0 ? " disabled" : "") +
      ">Prev</button>" +
      '<button type="button" id="cVisNext" class="btn btn--sm btn--primary"' +
      (stepIdx >= p.steps.length - 1 ? " disabled" : "") +
      ">Next</button>" +
      '<button type="button" id="cVisReset" class="btn btn--sm btn--secondary">Reset</button>' +
      '<span class="muted mono" style="font-size:0.875rem">Step ' +
      (stepIdx + 1) +
      " / " +
      p.steps.length +
      "</span>" +
      "</div>" +
      "</div>";

    const sel = document.getElementById("cVisProgSel");
    if (sel instanceof HTMLSelectElement) {
      sel.addEventListener("change", function () {
        progIdx = Number(sel.value);
        stepIdx = 0;
        draw();
      });
    }
    const prevBtn = document.getElementById("cVisPrev");
    const nextBtn = document.getElementById("cVisNext");
    const resetBtn = document.getElementById("cVisReset");
    if (prevBtn)
      prevBtn.addEventListener("click", function () {
        stepIdx = Math.max(0, stepIdx - 1);
        draw();
      });
    if (nextBtn)
      nextBtn.addEventListener("click", function () {
        stepIdx = Math.min(p.steps.length - 1, stepIdx + 1);
        draw();
      });
    if (resetBtn)
      resetBtn.addEventListener("click", function () {
        stepIdx = 0;
        draw();
      });
  }
  draw();
}
