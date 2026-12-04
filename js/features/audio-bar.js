/**
 * Renders Web Speech API hands-free audio revision controls inside a container.
 * @param {HTMLElement | null} host
 * @param {string[] | string} segments
 * @param {{label?: string}} [opts]
 */
export function renderAudioBar(host, segments, opts) {
  if (!host) return;
  if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance !== "function") {
    host.innerHTML = "";
    return;
  }
  const list = (Array.isArray(segments) ? segments : [String(segments || "")]).filter(function (s) {
    return String(s).trim().length > 0;
  });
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
    if (!host) return;
    host.innerHTML =
      '<div class="row-wrap no-print" role="region" aria-label="Audio revision controls" style="padding:6px 10px;border:1px solid var(--line);border-radius:var(--r-sm);background:var(--surface)">' +
      '<button type="button" class="btn btn--sm btn--secondary audio-play-btn">' +
      (active && !paused ? "Pause" : paused ? "Resume" : label) +
      "</button>" +
      '<button type="button" class="btn btn--sm btn--secondary audio-next-btn"' +
      (list.length <= 1 ? " disabled" : "") +
      ">Next</button>" +
      '<select class="select-input audio-speed-sel" aria-label="Speech speed">' +
      speeds
        .map(function (sp) {
          return '<option value="' + sp + '"' + (rate === sp ? " selected" : "") + ">" + sp + "x</option>";
        })
        .join("") +
      "</select>" +
      (active
        ? '<button type="button" class="btn btn--sm btn--secondary audio-stop-btn">Stop</button><span class="mono muted" style="font-size:0.8125rem">' +
          (idx + 1) +
          "/" +
          list.length +
          "</span>"
        : "") +
      "</div>";

    const playBtn = host.querySelector(".audio-play-btn");
    if (playBtn) {
      playBtn.addEventListener("click", function () {
        if (!active) speakIdx(0);
        else if (paused) {
          paused = false;
          window.speechSynthesis.resume();
          draw();
        } else {
          paused = true;
          window.speechSynthesis.pause();
          draw();
        }
      });
    }
    const nBtn = host.querySelector(".audio-next-btn");
    if (nBtn)
      nBtn.addEventListener("click", function () {
        speakIdx((idx + 1) % list.length);
      });
    const spSel = host.querySelector(".audio-speed-sel");
    if (spSel instanceof HTMLSelectElement) {
      spSel.addEventListener("change", function () {
        rate = parseFloat(spSel.value) || 1;
        if (active && !paused) speakIdx(idx);
      });
    }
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
