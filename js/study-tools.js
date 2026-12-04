import { decodeResistor } from "./logic/leitner.js";
import { highlightCCode, renderCCodePlayground } from "./features/c-syntax.js";
import { renderFlashcards, renderFormulaDrawer } from "./features/flashcards-widget.js";
import { renderAutocadLookup, renderElectronicsCalc, renderWpmTimer } from "./features/subject-widgets.js";
import { renderObservationSheetHtml, renderVivaDrill, wireObservationSheets } from "./features/viva-sheets.js";
import { renderCardCanvas, renderStudyReportPng, shareStudyCard } from "./features/canvas-cards.js";
import { renderAudioBar } from "./features/audio-bar.js";

if (typeof window !== "undefined") {
  window.CS_TOOLS = {
    highlightCCode: highlightCCode,
    decodeResistor: decodeResistor,
    renderFlashcards: renderFlashcards,
    renderFormulaDrawer: renderFormulaDrawer,
    renderCCodePlayground: renderCCodePlayground,
    renderAutocadLookup: renderAutocadLookup,
    renderElectronicsCalc: renderElectronicsCalc,
    renderWpmTimer: renderWpmTimer,
    renderVivaDrill: renderVivaDrill,
    renderObservationSheetHtml: renderObservationSheetHtml,
    wireObservationSheets: wireObservationSheets,
    renderCardCanvas: renderCardCanvas,
    shareStudyCard: shareStudyCard,
    renderStudyReportPng: renderStudyReportPng,
    renderAudioBar: renderAudioBar
  };

  if (window.CSFeatures) {
    window.CSFeatures.register({
      id: "study-tools-helpers",
      title: "Flashcards, Formula Drawer & Audio Revision",
      pages: ["subject", "materials", "cram"],
      priority: 30,
      mount: function () {
        return !!window.CS_TOOLS;
      }
    });
  }
}
