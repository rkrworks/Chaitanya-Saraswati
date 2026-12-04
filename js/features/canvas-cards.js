/**
 * Wraps prose lines cleanly onto a Canvas 2D context width.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string[]}
 */
export function wrapCanvasLines(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  /** @type {string[]} */
  const lines = [];
  let cur = "";
  words.forEach(function (w) {
    const test = cur ? cur + " " + w : w;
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

/**
 * Triggers file download of a PNG Blob and copies deep-link URL.
 * @param {Blob} blob
 * @param {string} filename
 * @param {string} deepUrl
 */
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

/**
 * Renders a 1080x1350 study or quiz score card onto HTML5 Canvas using Ink-Teal & Ochre tokens.
 * @param {any} opts
 * @returns {HTMLCanvasElement}
 */
export function renderCardCanvas(opts) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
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
  wrapCanvasLines(ctx, opts.title || "Study Card", 870)
    .slice(0, 3)
    .forEach(function (ln) {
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

/**
 * Renders and downloads a 1080x1350 Warm Paper Weekly Study Report PNG.
 * @param {any} opts
 */
export function renderStudyReportPng(opts) {
  const o = opts || {};
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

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
  const maxMin = Math.max(
    1,
    bars.reduce(function (m, b) {
      return Math.max(m, b.minutes || 0);
    }, 0)
  );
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

/**
 * Shares or downloads a Canvas study card PNG via Web Share API / download fallback.
 * @param {any} opts
 */
export function shareStudyCard(opts) {
  const canvas = renderCardCanvas(opts || {});
  const filename = (opts && opts.filename ? opts.filename : "chaitanya-saraswati-card") + ".png";
  const deepUrl = (opts && opts.url) || location.href;
  canvas.toBlob(function (blob) {
    if (!blob) return;
    const shareText = (opts && opts.title ? opts.title + " — " : "") + deepUrl;
    if (navigator.share && typeof File === "function") {
      const file = new File([blob], filename, { type: "image/png" });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        navigator
          .share({ title: opts.title || "Chaitanya Saraswati", text: shareText, url: deepUrl, files: [file] })
          .catch(function () {
            downloadCanvasBlob(blob, filename, deepUrl);
          });
        return;
      }
    }
    downloadCanvasBlob(blob, filename, deepUrl);
  }, "image/png");
}
