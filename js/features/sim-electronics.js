function esc(s) {
  return window.CS ? window.CS.escapeHtml(s) : String(s == null ? "" : s);
}

/**
 * Renders interactive rectifier waveform & sensor characteristic explorer for `26ECC40` & `26ECC41`.
 * @param {HTMLElement | null} host
 * @param {string} code
 */
export function renderElectronicsExplorer(host, code) {
  if (!host || (code !== "26ECC40" && code !== "26ECC41")) return;
  let mode = "rectifier";
  let rectType = "full";
  let vm = 20;
  const rl = 1000;
  let vd = 0.7;
  let sensorType = "ntc";
  let stimulus = 45;

  function draw() {
    if (!host) return;
    const tabsHtml =
      '<div class="row-wrap">' +
      '<button type="button" class="btn btn--sm ' +
      (mode === "rectifier" ? "btn--primary" : "btn--secondary") +
      '" data-em="rectifier">Rectifier Waveforms</button>' +
      '<button type="button" class="btn btn--sm ' +
      (mode === "sensor" ? "btn--primary" : "btn--secondary") +
      '" data-em="sensor">Sensor Characteristics</button>' +
      "</div>";

    let bodyHtml;
    if (mode === "rectifier") {
      const drop = rectType === "full" ? 2 * vd : vd;
      const vPeakOut = Math.max(0, vm - drop);
      const vdc = rectType === "full" ? (2 * vPeakOut) / Math.PI : vPeakOut / Math.PI;
      const vrms = rectType === "full" ? vPeakOut / Math.SQRT2 : vPeakOut / 2;
      const gamma = vdc > 0 ? Math.sqrt(Math.max(0, (vrms / vdc) * (vrms / vdc) - 1)) : 0;
      const piv = vm;
      const eff = rectType === "full" ? 81.2 : 40.6;
      const W = 320;
      const H = 160;
      /** @type {string[]} */
      const inPts = [];
      /** @type {string[]} */
      const outPts = [];
      for (let i = 0; i <= 60; i++) {
        const th = (i / 60) * Math.PI * 2;
        const x = 16 + (i / 60) * (W - 32);
        const vin = vm * Math.sin(th);
        const vout =
          rectType === "half" ? (vin > vd ? vin - vd : 0) : Math.abs(vin) > 2 * vd ? Math.abs(vin) - 2 * vd : 0;
        const yi = 80 - (vin / 50) * 62;
        const yo = 80 - (vout / 50) * 62;
        inPts.push((i === 0 ? "M" : "L") + x.toFixed(1) + "," + yi.toFixed(1));
        outPts.push((i === 0 ? "M" : "L") + x.toFixed(1) + "," + yo.toFixed(1));
      }

      bodyHtml =
        '<div class="grid-3">' +
        '<div><label for="recTypeSel" class="muted" style="font-size:0.8125rem">Topology</label>' +
        '<select id="recTypeSel" class="select-input" style="width:100%"><option value="half"' +
        (rectType === "half" ? " selected" : "") +
        '>Half-Wave Rectifier</option><option value="full"' +
        (rectType === "full" ? " selected" : "") +
        ">Full-Wave Bridge</option></select></div>" +
        '<div><label for="recVmRange" class="muted" style="font-size:0.8125rem">Peak V_m: ' +
        vm +
        " V</label>" +
        '<input id="recVmRange" type="range" min="5" max="50" value="' +
        vm +
        '" style="width:100%;min-height:44px"></div>' +
        '<div><label for="recVdSel" class="muted" style="font-size:0.8125rem">Diode Model (R_L=' +
        rl +
        " Ω)</label>" +
        '<select id="recVdSel" class="select-input" style="width:100%"><option value="0.7"' +
        (vd === 0.7 ? " selected" : "") +
        '>Silicon (0.7 V drop)</option><option value="0"' +
        (vd === 0 ? " selected" : "") +
        ">Ideal Diode (0 V)</option></select></div>" +
        "</div>" +
        '<div class="grid-2">' +
        '<div class="glance-box"><svg viewBox="0 0 ' +
        W +
        " " +
        H +
        '" width="100%" style="max-width:340px;height:auto" role="img" aria-label="Rectifier waveform">' +
        '<line x1="16" y1="80" x2="' +
        (W - 16) +
        '" y2="80" stroke="currentColor" stroke-opacity="0.3"/>' +
        '<path d="' +
        inPts.join(" ") +
        '" fill="none" stroke="currentColor" stroke-opacity="0.4" stroke-dasharray="4 3" stroke-width="1.5"/>' +
        '<path d="' +
        outPts.join(" ") +
        '" fill="none" stroke="var(--action)" stroke-width="2.5"/>' +
        '<text x="16" y="16" font-size="11" fill="currentColor">Dashed: V_in | Solid: V_out</text>' +
        "</svg></div>" +
        '<div class="callout callout--ok">' +
        '<strong>V_dc:</strong> <span class="mono">' +
        vdc.toFixed(2) +
        " V</span><br>" +
        '<strong>V_rms:</strong> <span class="mono">' +
        vrms.toFixed(2) +
        " V</span><br>" +
        '<strong>Ripple Factor (&gamma;):</strong> <span class="mono">' +
        gamma.toFixed(3) +
        "</span><br>" +
        '<strong>PIV per Diode:</strong> <span class="mono">' +
        piv.toFixed(1) +
        ' V</span> · <strong>Max Efficiency:</strong> <span class="mono">' +
        eff +
        "%</span>" +
        "</div>" +
        "</div>";
    } else {
      /** @type {Record<string, any>} */
      const sensorSpecs = {
        ntc: {
          name: "NTC Thermistor",
          unit: "°C",
          min: 0,
          max: 120,
          calc: function (t) {
            return 10 * Math.exp(3950 * (1 / (t + 273.15) - 1 / 298.15));
          },
          outLabel: function (v) {
            return v.toFixed(2) + " kΩ";
          }
        },
        strain: {
          name: "Strain Gauge (GF=2.0)",
          unit: "με",
          min: 0,
          max: 2000,
          calc: function (s) {
            return ((2.0 * (s * 1e-6) * 5.0) / 4) * 1000;
          },
          outLabel: function (v) {
            return v.toFixed(3) + " mV (5V bridge)";
          }
        },
        lvdt: {
          name: "LVDT Displacement",
          unit: "mm",
          min: -10,
          max: 10,
          calc: function (d) {
            return Math.abs(d) * 0.45;
          },
          outLabel: function (v, d) {
            return v.toFixed(2) + " Vrms (" + (d >= 0 ? "In-phase 0°" : "Out-of-phase 180°") + ")";
          }
        },
        photo: {
          name: "Photodiode Response",
          unit: "lux",
          min: 0,
          max: 1000,
          calc: function (lx) {
            return lx * 0.085;
          },
          outLabel: function (v) {
            return v.toFixed(1) + " μA reverse photocurrent";
          }
        }
      };
      const sMeta = sensorSpecs[sensorType] || sensorSpecs.ntc;
      const clStim = Math.max(sMeta.min, Math.min(sMeta.max, stimulus));
      const W = 320;
      const H = 160;
      /** @type {Array<{xVal: number, yVal: number}>} */
      const pts = [];
      let maxY = 1e-6;
      for (let i = 0; i <= 40; i++) {
        const xVal = sMeta.min + ((sMeta.max - sMeta.min) * i) / 40;
        const yVal = sMeta.calc(xVal);
        if (yVal > maxY) maxY = yVal;
        pts.push({ xVal: xVal, yVal: yVal });
      }
      const sx = function (xVal) {
        return 20 + ((xVal - sMeta.min) / (sMeta.max - sMeta.min)) * (W - 40);
      };
      const sy = function (yVal) {
        return H - 20 - (yVal / maxY) * (H - 42);
      };
      const pathD = pts
        .map(function (p, i) {
          return (i === 0 ? "M" : "L") + sx(p.xVal).toFixed(1) + "," + sy(p.yVal).toFixed(1);
        })
        .join(" ");
      const curY = sMeta.calc(clStim);

      bodyHtml =
        '<div class="grid-2">' +
        '<div><label for="sensTypeSel" class="muted" style="font-size:0.8125rem">Sensor Transducer</label>' +
        '<select id="sensTypeSel" class="select-input" style="width:100%">' +
        '<option value="ntc"' +
        (sensorType === "ntc" ? " selected" : "") +
        ">NTC Thermistor (Steinhart-Hart)</option>" +
        '<option value="strain"' +
        (sensorType === "strain" ? " selected" : "") +
        ">Quarter-Bridge Strain Gauge</option>" +
        '<option value="lvdt"' +
        (sensorType === "lvdt" ? " selected" : "") +
        ">LVDT Linear Displacement</option>" +
        '<option value="photo"' +
        (sensorType === "photo" ? " selected" : "") +
        ">Photodiode Reverse Mode</option>" +
        "</select></div>" +
        '<div><label for="sensStimRange" class="muted" style="font-size:0.8125rem">Input (' +
        clStim +
        " " +
        sMeta.unit +
        ")</label>" +
        '<input id="sensStimRange" type="range" min="' +
        sMeta.min +
        '" max="' +
        sMeta.max +
        '" value="' +
        clStim +
        '" style="width:100%;min-height:44px"></div>' +
        "</div>" +
        '<div class="grid-2">' +
        '<div class="glance-box"><svg viewBox="0 0 ' +
        W +
        " " +
        H +
        '" width="100%" style="max-width:340px;height:auto" role="img" aria-label="Sensor transfer curve">' +
        '<line x1="20" y1="' +
        (H - 20) +
        '" x2="' +
        (W - 20) +
        '" y2="' +
        (H - 20) +
        '" stroke="currentColor" stroke-opacity="0.35"/>' +
        '<path d="' +
        pathD +
        '" fill="none" stroke="var(--action)" stroke-width="2.5"/>' +
        '<circle cx="' +
        sx(clStim).toFixed(1) +
        '" cy="' +
        sy(curY).toFixed(1) +
        '" r="5" fill="var(--ok)"/>' +
        "</svg></div>" +
        '<div class="callout callout--ok">' +
        "<strong>" +
        esc(sMeta.name) +
        "</strong><br>" +
        'Stimulus: <span class="mono">' +
        clStim +
        " " +
        esc(sMeta.unit) +
        "</span><br>" +
        'Output: <span class="mono">' +
        esc(sMeta.outLabel(curY, clStim)) +
        "</span>" +
        "</div>" +
        "</div>";
    }

    host.innerHTML =
      '<div class="card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      "<h3>Interactive Electronics &amp; Sensor Curve Explorer</h3>" +
      tabsHtml +
      "</div>" +
      bodyHtml +
      "</div>";

    host.querySelectorAll("[data-em]").forEach(function (b) {
      b.addEventListener("click", function () {
        mode = b.getAttribute("data-em") || "rectifier";
        draw();
      });
    });
    const recSel = document.getElementById("recTypeSel");
    if (recSel instanceof HTMLSelectElement)
      recSel.addEventListener("change", function () {
        rectType = recSel.value;
        draw();
      });
    const vmRng = document.getElementById("recVmRange");
    if (vmRng instanceof HTMLInputElement)
      vmRng.addEventListener("input", function () {
        vm = Number(vmRng.value);
        draw();
      });
    const vdSel = document.getElementById("recVdSel");
    if (vdSel instanceof HTMLSelectElement)
      vdSel.addEventListener("change", function () {
        vd = parseFloat(vdSel.value);
        draw();
      });
    const sSel = document.getElementById("sensTypeSel");
    if (sSel instanceof HTMLSelectElement) {
      sSel.addEventListener("change", function () {
        sensorType = sSel.value;
        stimulus = sensorType === "lvdt" ? 4 : sensorType === "strain" ? 800 : 45;
        draw();
      });
    }
    const sRng = document.getElementById("sensStimRange");
    if (sRng instanceof HTMLInputElement)
      sRng.addEventListener("input", function () {
        stimulus = Number(sRng.value);
        draw();
      });
  }
  draw();
}
