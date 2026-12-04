import { escapeHtml } from "../core/escape.js";
import { applyConflictChoices, detectSyncConflicts, mergeProgress } from "../logic/conflict-diff.js";

/**
 * Open the accessible conflict-resolution dialog when local and cloud edits diverge.
 * @param {Record<string, any>} localRaw
 * @param {Record<string, any>} remoteRaw
 * @param {Array<{ id: string, label: string, localVal: string, cloudVal: string, canKeepBoth: boolean }>} conflicts
 * @param {((resolved: Record<string, any>) => void)|undefined} [onResolved]
 * @returns {Promise<Record<string, any>>}
 */
export function openConflictReview(localRaw, remoteRaw, conflicts, onResolved) {
  const list = Array.isArray(conflicts) && conflicts.length ? conflicts : detectSyncConflicts(localRaw, remoteRaw);
  if (!list.length || typeof document === "undefined") {
    const mergedFallback = mergeProgress(localRaw, remoteRaw);
    if (typeof onResolved === "function") onResolved(mergedFallback);
    return Promise.resolve(mergedFallback);
  }

  return new Promise(function (resolve) {
    let modal = document.getElementById("csConflictModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "csConflictModal";
      modal.className = "modal-backdrop no-print";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "csConflictTitle");
      document.body.appendChild(modal);
    }

    const modalEl = modal;
    const prevFocus = /** @type {HTMLElement|null} */ (document.activeElement);
    const itemsHtml = list
      .map(function (c, idx) {
        const name = "cs_conflict_" + idx;
        return (
          '<div class="card" style="padding:14px">' +
          "<strong>" +
          escapeHtml(c.label) +
          "</strong>" +
          '<div class="grid-2" style="gap:10px">' +
          '<div class="glance-box"><strong>This device</strong><p class="muted" style="font-size:0.875rem;margin-top:4px">' +
          escapeHtml(c.localVal) +
          "</p></div>" +
          '<div class="glance-box"><strong>Cloud</strong><p class="muted" style="font-size:0.875rem;margin-top:4px">' +
          escapeHtml(c.cloudVal) +
          "</p></div>" +
          "</div>" +
          '<div class="row-wrap" role="radiogroup" aria-label="Resolution for ' +
          escapeHtml(c.label) +
          '">' +
          '<label class="btn btn--sm btn--secondary"><input type="radio" name="' +
          escapeHtml(name) +
          '" value="local" checked> Keep this device</label>' +
          '<label class="btn btn--sm btn--secondary"><input type="radio" name="' +
          escapeHtml(name) +
          '" value="cloud"> Keep cloud</label>' +
          (c.canKeepBoth
            ? '<label class="btn btn--sm btn--secondary"><input type="radio" name="' +
              escapeHtml(name) +
              '" value="both"> Keep both</label>'
            : "") +
          "</div>" +
          "</div>"
        );
      })
      .join("");

    modalEl.innerHTML =
      '<div class="modal-dialog">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px">' +
      '<h2 id="csConflictTitle" style="font-size:1.25rem">Review sync changes</h2>' +
      '<button type="button" id="csConflictCloseBtn" class="btn btn--sm btn--secondary" aria-label="Cancel sync conflict review">Esc</button>' +
      "</div>" +
      '<p class="muted" style="font-size:0.9375rem">Another device updated the same items while offline. Choose which version to keep before saving.</p>' +
      '<div class="stack" id="csConflictList">' +
      itemsHtml +
      "</div>" +
      '<div class="row-wrap" style="justify-content:flex-end">' +
      '<button type="button" id="csConflictCancelBtn" class="btn btn--secondary">Keep Merged Defaults</button>' +
      '<button type="button" id="csConflictApplyBtn" class="btn btn--primary">Apply Choices &amp; Save</button>' +
      "</div>" +
      "</div>";

    /** @param {Record<string, any>} resolvedPayload */
    function finish(resolvedPayload) {
      modalEl.classList.remove("open");
      document.removeEventListener("keydown", onKey);
      if (prevFocus && typeof prevFocus.focus === "function") prevFocus.focus();
      if (typeof onResolved === "function") onResolved(resolvedPayload);
      resolve(resolvedPayload);
    }

    /** @param {KeyboardEvent} e */
    function onKey(e) {
      if (!modalEl.classList.contains("open")) return;
      if (e.key === "Escape") {
        e.preventDefault();
        finish(mergeProgress(localRaw, remoteRaw));
        return;
      }
      if (e.key === "Tab") {
        const focusables = /** @type {HTMLElement[]} */ (
          Array.from(modalEl.querySelectorAll('button, input, [tabindex]:not([tabindex="-1"])')).filter(function (el) {
            const btn = /** @type {HTMLButtonElement} */ (el);
            return !btn.disabled && btn.offsetParent !== null;
          })
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", onKey);
    modalEl.classList.add("open");

    const closeBtn = document.getElementById("csConflictCloseBtn");
    const cancelBtn = document.getElementById("csConflictCancelBtn");
    const applyBtn = document.getElementById("csConflictApplyBtn");

    if (closeBtn)
      closeBtn.addEventListener("click", function () {
        finish(mergeProgress(localRaw, remoteRaw));
      });
    if (cancelBtn)
      cancelBtn.addEventListener("click", function () {
        finish(mergeProgress(localRaw, remoteRaw));
      });
    if (applyBtn)
      applyBtn.addEventListener("click", function () {
        /** @type {Record<string, string>} */
        const choices = {};
        list.forEach(function (c, idx) {
          const sel = /** @type {HTMLInputElement|null} */ (
            modalEl.querySelector('input[name="cs_conflict_' + idx + '"]:checked')
          );
          choices[c.id] = sel ? sel.value : "local";
        });
        finish(applyConflictChoices(localRaw, remoteRaw, choices));
      });
    setTimeout(function () {
      const btn = document.getElementById("csConflictApplyBtn");
      if (btn) btn.focus();
    }, 20);
  });
}
