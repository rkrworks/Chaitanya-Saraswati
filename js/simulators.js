import { evalMathExpr } from "./logic/math-eval.js";
import { renderNumericalStepper } from "./features/sim-numerical.js";
import { renderCMemoryVisualizer } from "./features/sim-c-memory.js";
import { renderQuantumSimulator } from "./features/sim-quantum.js";
import { renderElectronicsExplorer } from "./features/sim-electronics.js";

if (typeof window !== "undefined") {
  window.CS_SIMS = {
    evalMathExpr: evalMathExpr,
    renderNumericalStepper: renderNumericalStepper,
    renderCMemoryVisualizer: renderCMemoryVisualizer,
    renderQuantumSimulator: renderQuantumSimulator,
    renderElectronicsExplorer: renderElectronicsExplorer
  };
}
