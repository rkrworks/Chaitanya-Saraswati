import { reportError } from "../core/diagnostics.js";
import { POMO_KEY, getProgress } from "../storage/progress-store.js";
import { persistProgress } from "../storage/progress-actions.js";
import { showStorageWarning, toast } from "./feedback.js";

/** @type {ReturnType<typeof setInterval> | null} */
let pomoTick = null;

/**
 * Reads persistent Pomodoro timer state.
 * @returns {{mode: string, running: boolean, endTs: number, remainingSec: number, course: string}}
 */
export function getPomoState() {
  try {
    const raw = localStorage.getItem(POMO_KEY);
    if (raw)
      return Object.assign(
        { mode: "focus", running: false, endTs: 0, remainingSec: 1500, course: "26MTC01" },
        JSON.parse(raw)
      );
  } catch (e) {
    reportError("storage:read-pomodoro", e);
  }
  return {
    mode: "focus",
    running: false,
    endTs: 0,
    remainingSec: 1500,
    course: document.body.getAttribute("data-course") || "26MTC01"
  };
}

/**
 * Persists Pomodoro timer state to `localStorage`.
 * @param {any} st
 */
export function savePomoState(st) {
  try {
    localStorage.setItem(POMO_KEY, JSON.stringify(st));
  } catch (e) {
    reportError("storage:pomodoro", e);
    showStorageWarning("Could not save Pomodoro timer state to browser storage.");
  }
}

/**
 * Mounts Pomodoro clock ticker and button handlers inside header popover.
 * @param {HTMLButtonElement} pomoBtn
 * @param {HTMLElement} pomoPopover
 * @param {HTMLElement} displayPopover
 */
export function initPomodoro(pomoBtn, pomoPopover, displayPopover) {
  function renderPomo() {
    const st = getPomoState();
    let rem = st.remainingSec;
    if (st.running && st.endTs) {
      rem = Math.max(0, Math.ceil((st.endTs - Date.now()) / 1000));
      if (rem <= 0) {
        const mins = st.mode === "focus" ? 25 : 0;
        st.running = false;
        st.remainingSec = st.mode === "focus" ? 300 : 1500;
        st.mode = st.mode === "focus" ? "break" : "focus";
        savePomoState(st);
        if (mins > 0) {
          const prog = getProgress();
          prog.pomodoro.totalMinutes = (prog.pomodoro.totalMinutes || 0) + mins;
          prog.pomodoro.byCourse[st.course] = (prog.pomodoro.byCourse[st.course] || 0) + mins;
          prog.pomodoro.sessions.unshift({ course: st.course, minutes: mins, date: new Date().toISOString() });
          if (prog.pomodoro.sessions.length > 50) prog.pomodoro.sessions.length = 50;
          persistProgress(prog);
          toast("Logged " + mins + " focus minutes for " + st.course);
          if (window.CSPlatform && window.CSPlatform.scheduleReminder) {
            window.CSPlatform.scheduleReminder({
              id: 101,
              title: "Focus Sprint Complete (" + st.course + ")",
              body: "Logged " + mins + " minutes. Take a 5-minute break."
            });
          }
        }
        rem = st.remainingSec;
      }
    }
    const mm = String(Math.floor(rem / 60)).padStart(2, "0");
    const ss = String(rem % 60).padStart(2, "0");
    const label = mm + ":" + ss;
    pomoBtn.textContent = st.running ? label : st.mode === "focus" ? label : "Break " + label;
    if (window.CSPlatform && window.CSPlatform.updateTrayPomodoro) {
      window.CSPlatform.updateTrayPomodoro({ running: !!st.running, label: label, course: st.course });
    }
    const clock = document.getElementById("pomoClock");
    const modeLbl = document.getElementById("pomoModeLabel");
    const startBtn = document.getElementById("pomoStartBtn");
    const sel = document.getElementById("pomoCourseSel");
    if (clock) clock.textContent = label;
    if (modeLbl) modeLbl.textContent = st.mode === "focus" ? "Focus Session (25m)" : "Break Session (5m)";
    if (startBtn) startBtn.textContent = st.running ? "Pause" : "Start";
    if (sel instanceof HTMLSelectElement && sel.value !== st.course) sel.value = st.course;
  }

  if (pomoTick) clearInterval(pomoTick);
  pomoTick = setInterval(renderPomo, 1000);
  renderPomo();

  pomoBtn.addEventListener("click", function () {
    displayPopover.classList.remove("open");
    const open = pomoPopover.classList.toggle("open");
    pomoBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  const closeBtn = document.getElementById("closePomoBtn");
  if (closeBtn) {
    closeBtn.addEventListener("click", function () {
      pomoPopover.classList.remove("open");
      pomoBtn.setAttribute("aria-expanded", "false");
    });
  }
  const courseSel = document.getElementById("pomoCourseSel");
  if (courseSel instanceof HTMLSelectElement) {
    courseSel.addEventListener("change", function () {
      const st = getPomoState();
      st.course = courseSel.value;
      savePomoState(st);
    });
  }
  const startBtnEl = document.getElementById("pomoStartBtn");
  if (startBtnEl) {
    startBtnEl.addEventListener("click", function () {
      const st = getPomoState();
      if (st.running) {
        st.remainingSec = Math.max(1, Math.ceil((st.endTs - Date.now()) / 1000));
        st.running = false;
        st.endTs = 0;
      } else {
        st.running = true;
        st.endTs = Date.now() + st.remainingSec * 1000;
      }
      savePomoState(st);
      renderPomo();
    });
  }
  const resetBtnEl = document.getElementById("pomoResetBtn");
  if (resetBtnEl) {
    resetBtnEl.addEventListener("click", function () {
      const st = getPomoState();
      st.running = false;
      st.endTs = 0;
      st.remainingSec = st.mode === "focus" ? 1500 : 300;
      savePomoState(st);
      renderPomo();
    });
  }
  const modeBtnEl = document.getElementById("pomoModeBtn");
  if (modeBtnEl) {
    modeBtnEl.addEventListener("click", function () {
      const st = getPomoState();
      st.running = false;
      st.endTs = 0;
      st.mode = st.mode === "focus" ? "break" : "focus";
      st.remainingSec = st.mode === "focus" ? 1500 : 300;
      savePomoState(st);
      modeBtnEl.textContent = st.mode === "focus" ? "5m Break" : "25m Focus";
      renderPomo();
    });
  }
}
