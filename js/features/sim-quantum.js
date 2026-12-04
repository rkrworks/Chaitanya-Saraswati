function esc(s) {
  return window.CS ? window.CS.escapeHtml(s) : String(s == null ? "" : s);
}

/**
 * Renders the 1/2-qubit quantum gate & Bloch projection simulator for `26PYC01`.
 * @param {HTMLElement | null} host
 * @param {string} code
 */
export function renderQuantumSimulator(host, code) {
  if (!host || code !== "26PYC01") return;
  let twoQubit = true;
  let state = [
    { re: 1, im: 0 },
    { re: 0, im: 0 },
    { re: 0, im: 0 },
    { re: 0, im: 0 }
  ];
  let log = ["Initialized |00>"];

  function cMul(a, b) {
    return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re };
  }
  function cAdd(a, b) {
    return { re: a.re + b.re, im: a.im + b.im };
  }
  function cMag2(a) {
    return a.re * a.re + a.im * a.im;
  }

  function apply1Q(target, m00, m01, m10, m11, label) {
    const next = state.map(function (c) {
      return { re: c.re, im: c.im };
    });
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
    if (!host) return;
    const kets = twoQubit ? ["|00⟩", "|01⟩", "|10⟩", "|11⟩"] : ["|0⟩", "|1⟩"];
    /** @type {string[]} */
    const terms = [];
    kets.forEach(function (k, i) {
      const s = fmtAmp(state[i]);
      if (s) terms.push(s + k);
    });
    const dirac = terms.length ? terms.join(" + ").replace(/\+\s*-/g, "- ") : "0";
    const probs = kets.map(function (k, i) {
      return { ket: k, p: Math.min(1, cMag2(state[i])) };
    });

    const rho00 = twoQubit ? cMag2(state[0]) + cMag2(state[1]) : cMag2(state[0]);
    const rho11 = twoQubit ? cMag2(state[2]) + cMag2(state[3]) : cMag2(state[1]);
    let rho01re = state[0].re * state[2].re + state[0].im * state[2].im;
    if (twoQubit) {
      rho01re += state[1].re * state[3].re + state[1].im * state[3].im;
    } else {
      rho01re = state[0].re * state[1].re + state[0].im * state[1].im;
    }
    const bx = 2 * rho01re;
    const bz = rho00 - rho11;
    const cx = 110 + bx * 75;
    const cy = 110 - bz * 75;

    host.innerHTML =
      '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      "<h3>Interactive Quantum Gate &amp; Qubit Simulator (Unit V)</h3>" +
      '<div class="row-wrap">' +
      '<button type="button" id="qModeToggleBtn" class="btn btn--sm btn--secondary">' +
      (twoQubit ? "2-Qubit Mode" : "1-Qubit Mode") +
      "</button>" +
      '<button type="button" id="qBellBtn" class="btn btn--sm btn--primary">Bell State Preset</button>' +
      '<button type="button" id="qResetBtn" class="btn btn--sm btn--secondary">Reset |0..0&gt;</button>' +
      "</div>" +
      "</div>" +
      '<div class="row-wrap">' +
      '<button type="button" class="btn btn--sm btn--secondary" data-qgate="H0">H (q0)</button>' +
      '<button type="button" class="btn btn--sm btn--secondary" data-qgate="X0">X (q0)</button>' +
      '<button type="button" class="btn btn--sm btn--secondary" data-qgate="Y0">Y (q0)</button>' +
      '<button type="button" class="btn btn--sm btn--secondary" data-qgate="Z0">Z (q0)</button>' +
      (twoQubit
        ? '<button type="button" class="btn btn--sm btn--secondary" data-qgate="H1">H (q1)</button><button type="button" class="btn btn--sm btn--secondary" data-qgate="X1">X (q1)</button><button type="button" class="btn btn--sm btn--secondary" data-qgate="CNOT">CNOT (0->1)</button>'
        : "") +
      '<button type="button" id="qMeasureBtn" class="btn btn--sm btn--primary">Measure Shot</button>' +
      "</div>" +
      '<div class="callout callout--ok"><strong>Dirac Ket |&psi;&rangle;:</strong> <span class="mono">' +
      esc(dirac) +
      '</span><br><span class="muted mono" style="font-size:0.8125rem">Circuit: ' +
      esc(log.slice(-6).join(" -> ")) +
      "</span></div>" +
      '<div class="grid-2">' +
      '<div class="stack">' +
      "<strong>Measurement Probabilities</strong>" +
      probs
        .map(function (item) {
          const pct = (item.p * 100).toFixed(1);
          return (
            '<div><div style="display:flex;justify-content:space-between;font-size:0.875rem"><span class="mono">' +
            esc(item.ket) +
            '</span><span class="mono">' +
            pct +
            '%</span></div><div class="progress-track"><div class="progress-fill" style="width:' +
            pct +
            '%"></div></div></div>'
          );
        })
        .join("") +
      "</div>" +
      '<div class="glance-box" style="display:flex;flex-direction:column;align-items:center">' +
      "<strong>Qubit 0 Bloch Projection (X–Z Plane)</strong>" +
      '<svg viewBox="0 0 220 220" width="180" height="180" role="img" aria-label="Bloch sphere">' +
      '<circle cx="110" cy="110" r="75" fill="none" stroke="currentColor" stroke-opacity="0.35" stroke-width="1.5"/>' +
      '<ellipse cx="110" cy="110" rx="75" ry="22" fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-dasharray="3 3"/>' +
      '<line x1="110" y1="25" x2="110" y2="195" stroke="currentColor" stroke-opacity="0.3"/>' +
      '<line x1="25" y1="110" x2="195" y2="110" stroke="currentColor" stroke-opacity="0.3"/>' +
      '<line x1="110" y1="110" x2="' +
      cx.toFixed(1) +
      '" y2="' +
      cy.toFixed(1) +
      '" stroke="var(--action)" stroke-width="3"/>' +
      '<circle cx="' +
      cx.toFixed(1) +
      '" cy="' +
      cy.toFixed(1) +
      '" r="6" fill="var(--action)"/>' +
      '<text x="103" y="20" font-size="11" fill="currentColor">|0&gt;</text>' +
      '<text x="103" y="210" font-size="11" fill="currentColor">|1&gt;</text>' +
      '<text x="190" y="114" font-size="11" fill="currentColor">|+&gt;</text>' +
      "</svg>" +
      "</div>" +
      "</div>" +
      "</div>";

    const modeBtn = document.getElementById("qModeToggleBtn");
    if (modeBtn) {
      modeBtn.addEventListener("click", function () {
        twoQubit = !twoQubit;
        state = [
          { re: 1, im: 0 },
          { re: 0, im: 0 },
          { re: 0, im: 0 },
          { re: 0, im: 0 }
        ];
        log = [twoQubit ? "Switched to 2-Qubit |00>" : "Switched to 1-Qubit |0>"];
        draw();
      });
    }
    const bellBtn = document.getElementById("qBellBtn");
    if (bellBtn) {
      bellBtn.addEventListener("click", function () {
        twoQubit = true;
        state = [
          { re: S2, im: 0 },
          { re: 0, im: 0 },
          { re: 0, im: 0 },
          { re: S2, im: 0 }
        ];
        log = ["|00>", "H(q0)", "CNOT(0->1) -> Bell State"];
        draw();
      });
    }
    const resetBtn = document.getElementById("qResetBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state = [
          { re: 1, im: 0 },
          { re: 0, im: 0 },
          { re: 0, im: 0 },
          { re: 0, im: 0 }
        ];
        log = [twoQubit ? "Reset |00>" : "Reset |0>"];
        draw();
      });
    }
    const measBtn = document.getElementById("qMeasureBtn");
    if (measBtn) {
      measBtn.addEventListener("click", function () {
        const r = Math.random();
        let acc = 0;
        let pick = 0;
        for (let i = 0; i < (twoQubit ? 4 : 2); i++) {
          acc += cMag2(state[i]);
          if (r <= acc) {
            pick = i;
            break;
          }
        }
        state = [
          { re: 0, im: 0 },
          { re: 0, im: 0 },
          { re: 0, im: 0 },
          { re: 0, im: 0 }
        ];
        state[pick] = { re: 1, im: 0 };
        log.push("Measured " + kets[pick]);
        draw();
      });
    }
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
