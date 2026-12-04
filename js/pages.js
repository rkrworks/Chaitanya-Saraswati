import { renderAboutPage, renderStudioPage } from "./features/about-studio-page.js";
import { renderMaterialsPage } from "./features/materials-page.js";
import { renderProgressPage } from "./features/progress-page.js";
import { renderPyqPage } from "./features/pyq-page.js";
import { renderQuickGlance } from "./features/quick-glance-page.js";

function initGlobalPages() {
  window.CS.whenReady(function (/** @type {Record<string, any>} */ data) {
    if (!data) return;
    const page = document.body.getAttribute("data-page");
    if (window.CSFeatures) {
      window.CSFeatures.register({
        id: "quick-glance",
        title: "Quick Glance Exam Sheet & Print Filter",
        pages: ["quick-glance"],
        priority: 20,
        mount: function () {
          return !!document.getElementById("qgContainer");
        }
      });
      window.CSFeatures.register({
        id: "pyq-viewer",
        title: "Previous Year Papers & Printable Samples",
        pages: ["pyq"],
        priority: 20,
        mount: function () {
          return !!document.getElementById("officialPyqGrid");
        }
      });
      window.CSFeatures.register({
        id: "weekly-study-report",
        title: "Weekly Study Report Card & PNG Export",
        pages: ["progress"],
        priority: 20,
        mount: function () {
          return !!document.getElementById("weeklyReportHost");
        }
      });
      window.CSFeatures.register({
        id: "mistake-vault",
        title: "Mistake Vault Spaced Repetition & SGPA Estimator",
        pages: ["progress"],
        priority: 21,
        mount: function () {
          return !!document.getElementById("mistakeVaultHost");
        }
      });
      window.CSFeatures.register({
        id: "materials-library",
        title: "Study Materials Library & Offline Packs",
        pages: ["materials"],
        priority: 20,
        mount: function () {
          return !!document.getElementById("matSubjectFilter");
        }
      });
      window.CSFeatures.register({
        id: "content-studio",
        title: "Local Authoring Studio",
        pages: ["studio"],
        priority: 20,
        mount: function () {
          return !!document.getElementById("stGenerateBtn");
        }
      });
      window.CSFeatures.register({
        id: "feature-status",
        title: "About & Feature Status Diagnostics",
        pages: ["about"],
        priority: 20,
        mount: function () {
          return !!document.getElementById("featureStatusHost");
        }
      });
      if (typeof window.CSFeatures.mountAll === "function") {
        window.CSFeatures.mountAll({ page: page || "" });
      }
    }
    if (page === "quick-glance") renderQuickGlance(data);
    else if (page === "pyq") renderPyqPage(data);
    else if (page === "progress") renderProgressPage(data);
    else if (page === "about") renderAboutPage();
    else if (page === "studio") renderStudioPage(data);
    else if (page === "materials") renderMaterialsPage(data);
    if (window.CSFeatures && typeof window.CSFeatures.mountAll === "function") {
      window.CSFeatures.mountAll({ page: page || "", remount: false });
    }
  });
}

document.addEventListener("DOMContentLoaded", initGlobalPages);
