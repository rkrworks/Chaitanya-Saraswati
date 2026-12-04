/**
 * Highlights C keywords, types, strings, numbers, preprocessor directives, and comments safely.
 * @param {string} src
 * @returns {string}
 */
export function highlightCCode(src) {
  const esc = window.CS
    ? window.CS.escapeHtml
    : function (s) {
        return String(s == null ? "" : s);
      };
  /** @type {Record<string, number>} */
  const kwSet = {
    auto: 1,
    break: 1,
    case: 1,
    const: 1,
    continue: 1,
    default: 1,
    do: 1,
    else: 1,
    enum: 1,
    extern: 1,
    for: 1,
    goto: 1,
    if: 1,
    register: 1,
    return: 1,
    sizeof: 1,
    static: 1,
    struct: 1,
    switch: 1,
    typedef: 1,
    union: 1,
    volatile: 1,
    while: 1
  };
  /** @type {Record<string, number>} */
  const typeSet = {
    char: 1,
    double: 1,
    float: 1,
    int: 1,
    long: 1,
    short: 1,
    signed: 1,
    unsigned: 1,
    void: 1,
    FILE: 1,
    size_t: 1
  };
  const rx =
    /(\/\*[\s\S]*?\*\/|^\s*#[a-zA-Z_]+[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b0[xX][0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;
  let out = "";
  let last = 0;
  const text = String(src || "");
  text.replace(rx, function (m, _tok, offset) {
    out += esc(text.slice(last, offset));
    if (m.indexOf("/*") === 0) out += '<span class="tok-cmt">' + esc(m) + "</span>";
    else if (m.trim().charAt(0) === "#") out += '<span class="tok-pp">' + esc(m) + "</span>";
    else if (m.charAt(0) === '"' || m.charAt(0) === "'") out += '<span class="tok-str">' + esc(m) + "</span>";
    else if (/^\d/.test(m)) out += '<span class="tok-num">' + esc(m) + "</span>";
    else if (kwSet[m]) out += '<span class="tok-kw">' + esc(m) + "</span>";
    else if (typeSet[m]) out += '<span class="tok-type">' + esc(m) + "</span>";
    else out += esc(m);
    last = offset + m.length;
    return m;
  });
  out += esc(text.slice(last));
  return out;
}

/**
 * Renders C reference code snippets with copy buttons for `26CSC01` & `26CSC02`.
 * @param {HTMLElement | null} host
 * @param {string} code
 */
export function renderCCodePlayground(host, code) {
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
  host.innerHTML =
    '<div class="card">' +
    "<h3>C Syntax Reference Snippets</h3>" +
    snippets
      .map(function (sn) {
        return (
          '<div class="stack" style="gap:8px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">' +
          "<strong>" +
          window.CS.escapeHtml(sn.title) +
          "</strong>" +
          '<button type="button" class="btn btn--sm btn--secondary" data-copy-code="1">Copy C</button>' +
          "</div>" +
          '<pre class="code-block"><code>' +
          highlightCCode(sn.src) +
          "</code></pre>" +
          "</div>"
        );
      })
      .join("") +
    "</div>";
  host.querySelectorAll("[data-copy-code]").forEach(function (b, i) {
    b.addEventListener("click", function () {
      window.CS.copyText(snippets[i].src, "C snippet");
    });
  });
}
