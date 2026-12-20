import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findBrowser } from "./find_browser.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
  ".pdf": "application/pdf",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8"
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const full = path.normpath ? path.normpath(path.join(ROOT, rel)) : path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(full);
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = [];
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evalExpr(expr) {
    const res = await this.send("Runtime.evaluate", {
      expression: expr,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text + " " + JSON.stringify(res.exceptionDetails.exception || {}));
    }
    return res.result ? res.result.value : undefined;
  }
  close() {
    this.ws.close();
  }
}

async function waitFor(fn, timeoutMs = 6000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error("Timed out waiting for condition");
}

function assert(cond, msg) {
  if (!cond) throw new Error("Assertion failed: " + msg);
}

async function run() {
  const browserBin = findBrowser();
  const { server, port } = await startServer();
  const baseUrl = `http://127.0.0.1:${port}`;
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cs-cdp-"));

  const proc = spawn(
    browserBin,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      `--user-data-dir=${userDataDir}`,
      "about:blank"
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  let cdpPort = null;
  const stderrChunks = [];
  proc.stderr.on("data", (d) => {
    const s = d.toString();
    stderrChunks.push(s);
    const m = s.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
    if (m) cdpPort = Number(m[1]);
  });

  try {
    await waitFor(() => {
      if (cdpPort) return cdpPort;
      const portFile = path.join(userDataDir, "DevToolsActivePort");
      if (fs.existsSync(portFile)) {
        const lines = fs.readFileSync(portFile, "utf8").trim().split(/\r?\n/);
        if (lines[0] && /^\d+$/.test(lines[0])) {
          cdpPort = Number(lines[0]);
          return cdpPort;
        }
      }
      return null;
    }, 25000).catch((e) => {
      throw new Error(e.message + " (browser=" + browserBin + ", stderr=" + stderrChunks.join("") + ")");
    });
    const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    const client = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await client.connect();

    await client.send("Page.enable");
    await client.send("Runtime.enable");
    await client.send("Network.enable");

    const requestedUrls = [];
    client.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.method === "Network.requestWillBeSent") {
        requestedUrls.push(msg.params.request.url);
      }
    });

    async function goto(url) {
      client.events.length = 0;
      await client.send("Page.navigate", { url });
      await waitFor(async () => {
        const ready = await client.evalExpr("document.readyState");
        return ready === "complete";
      });
      await new Promise((r) => setTimeout(r, 250));
      const runtimeErrors = client.events.filter(
        (e) =>
          e.method === "Runtime.exceptionThrown" ||
          (e.method === "Runtime.consoleAPICalled" && e.params.type === "error")
      );
      assert(runtimeErrors.length === 0, `Console/Runtime errors on ${url}: ${JSON.stringify(runtimeErrors)}`);
    }

    const htmlFiles = ["index.html", "404.html"].concat(
      fs
        .readdirSync(path.join(ROOT, "pages"))
        .filter((f) => f.endsWith(".html"))
        .sort()
        .map((f) => "pages/" + f)
    );

    const viewports = [
      { w: 320, h: 844 },
      { w: 390, h: 844 },
      { w: 768, h: 1024 },
      { w: 1440, h: 900 }
    ];

    for (const rel of htmlFiles) {
      await goto(`${baseUrl}/${rel}`);
      for (const vp of viewports) {
        await client.send("Emulation.setDeviceMetricsOverride", {
          width: vp.w,
          height: vp.h,
          deviceScaleFactor: 1,
          mobile: vp.w < 768
        });
        await new Promise((r) => setTimeout(r, 60));
        const overflow = await client.evalExpr("document.documentElement.scrollWidth - window.innerWidth");
        assert(overflow <= 0, `Horizontal overflow on ${rel} at ${vp.w}px: scrollWidth exceeded by ${overflow}px`);
      }
    }
    await client.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false
    });

    requestedUrls.length = 0;
    await goto(`${baseUrl}/index.html`);
    await waitFor(() => client.evalExpr("document.querySelectorAll('#theoryGrid .card').length === 5"));
    assert(
      !requestedUrls.some((u) => u.endsWith("data/bundle.js")),
      "index.html over HTTP should lazy-load JSON instead of bundle.js"
    );

    const branchCount = await client.evalExpr("document.querySelectorAll('#branchGrid button').length");
    assert(branchCount === 6, `Expected 6 branch cards, got ${branchCount}`);
    await client.evalExpr("document.querySelector('#branchGrid button[data-branch=\"CSE\"]').click()");
    const selBranch = await client.evalExpr("JSON.parse(localStorage.getItem('cs_progress_v1')).selectedBranch");
    assert(selBranch === "CSE", "Branch selection did not persist in localStorage");

    await client.evalExpr(`(function(){
      var inp = document.getElementById('globalSearch');
      inp.value = 'Lagrang';
      inp.dispatchEvent(new Event('input'));
    })()`);
    await waitFor(() => client.evalExpr("document.querySelectorAll('#searchResults .search-hit').length > 0"));
    const fuzzyHit = await client.evalExpr("document.querySelector('#searchResults').textContent");
    assert(/Lagrange/i.test(fuzzyHit), "Fuzzy search failed for 'Lagrang': got " + fuzzyHit);

    await client.evalExpr(`(function(){
      var inp = document.getElementById('globalSearch');
      inp.value = 'SAR ADC';
      inp.dispatchEvent(new Event('input'));
    })()`);
    await waitFor(() =>
      client.evalExpr("/Sample Paper|26ECC40/i.test(document.querySelector('#searchResults').textContent)")
    );

    await client.evalExpr(`(function(){
      var inp = document.getElementById('globalSearch');
      inp.value = '<script>alert(1)</script>';
      inp.dispatchEvent(new Event('input'));
    })()`);
    await new Promise((r) => setTimeout(r, 200));
    const injectedScripts = await client.evalExpr("document.querySelectorAll('#searchResults script').length");
    assert(injectedScripts === 0, "XSS script tag injected into searchResults");

    await client.evalExpr("document.getElementById('themeToggle').click()");
    assert(
      (await client.evalExpr("document.documentElement.getAttribute('data-theme')")) === "dark",
      "Theme toggle to dark failed"
    );
    await client.evalExpr("document.getElementById('themeToggle').click()");
    assert(
      (await client.evalExpr("document.documentElement.getAttribute('data-theme')")) === "high-contrast",
      "Theme toggle to high-contrast failed"
    );
    await client.evalExpr("document.getElementById('themeToggle').click()");
    assert(
      (await client.evalExpr("document.documentElement.getAttribute('data-theme')")) === "light",
      "Theme toggle back to light failed"
    );

    await goto(`${baseUrl}/pages/26MTC01.html#unit-3`);
    await waitFor(() =>
      client.evalExpr("document.getElementById('panel-units') && !document.getElementById('panel-units').hidden")
    );
    const isU3Targeted = await client.evalExpr("document.getElementById('unit-3').classList.contains('is-targeted')");
    assert(isU3Targeted, "Deep link #unit-3 did not target unit-3 card");

    await client.evalExpr("document.querySelector('[data-complete-unit=\"1\"]').click()");
    const u1Done = await client.evalExpr(
      "!!JSON.parse(localStorage.getItem('cs_progress_v1')).completedUnits['26MTC01-U1']"
    );
    assert(u1Done, "Unit 1 completion did not save to localStorage");

    await client.evalExpr("document.getElementById('fcCardBtn').click()");
    const fcPressed = await client.evalExpr("document.getElementById('fcCardBtn').getAttribute('aria-pressed')");
    assert(fcPressed === "true", "Flashcard did not flip on click");
    await client.evalExpr("document.querySelector('[data-rate=\"good\"]').click()");
    const fcSaved = await client.evalExpr(
      "Object.keys(JSON.parse(localStorage.getItem('cs_progress_v1')).flashcards).length > 0"
    );
    assert(fcSaved, "Flashcard rating did not save to localStorage");

    await client.evalExpr("document.querySelector('.tab-btn[data-tab=\"mcq\"]').click()");
    await waitFor(() => client.evalExpr("document.querySelectorAll('#mcqForm .quiz-card').length === 12"));
    await client.evalExpr("document.getElementById('mcqShuffleChk').click()");
    await client.evalExpr("document.getElementById('mcqConfChk').click()");
    await client.evalExpr(
      'document.querySelectorAll(\'#mcqForm .quiz-card input[type="radio"][value="0"]\').forEach(function(r){ r.checked = true; })'
    );
    await client.evalExpr("document.getElementById('mcqForm').requestSubmit()");
    await waitFor(() => client.evalExpr("document.getElementById('mcqResult').textContent.indexOf('Score:') !== -1"));

    await client.evalExpr("document.querySelector('.tab-btn[data-tab=\"revision\"]').click()");
    await client.evalExpr("document.getElementById('startExamSimBtn').click()");
    await waitFor(() => client.evalExpr("document.querySelectorAll('#examPalette .q-pal-btn').length === 25"));
    await client.evalExpr("document.getElementById('revForm').requestSubmit()");
    await waitFor(() =>
      client.evalExpr("document.getElementById('revResult').textContent.indexOf('Revision Test Score:') !== -1")
    );

    await goto(`${baseUrl}/pages/26ECC40.html#units`);
    await waitFor(() => client.evalExpr("document.getElementById('resOut') !== null"));
    const resText = await client.evalExpr("document.getElementById('resOut').textContent");
    assert(resText.indexOf("1 kΩ ±5%") !== -1, `Expected '1 kΩ ±5%', got '${resText}'`);

    await goto(`${baseUrl}/pages/progress.html`);
    await waitFor(() => client.evalExpr("document.querySelectorAll('#progHeatmap .heatmap-cell').length === 35"));
    const sgpaText = await client.evalExpr("document.getElementById('sgpaResult').textContent");
    assert(/SGPA:\s*\d+\.\d{2}/.test(sgpaText), `Invalid SGPA text: ${sgpaText}`);
    const syncCode = await client.evalExpr("document.getElementById('syncCodeDisplay').value");
    assert(/^CS1-[0-9A-Z]{7}$/.test(syncCode), `Invalid sync code: ${syncCode}`);

    await goto(`${baseUrl}/pages/materials.html`);
    await waitFor(() => client.evalExpr("document.querySelectorAll('#matListHost .card').length > 100"));
    await client.evalExpr("document.querySelector('[data-read-mat]').click()");
    await waitFor(() =>
      client.evalExpr(
        "Boolean(document.getElementById('csMobileReaderModal') && document.getElementById('csMobileReaderModal').classList.contains('open'))"
      )
    );
    await client.evalExpr("document.getElementById('mrCloseBtn') && document.getElementById('mrCloseBtn').click()");

    await goto(`${baseUrl}/pages/26MTC01.html#unit-1`);
    await waitFor(() =>
      client.evalExpr(
        "document.getElementById('unitMatReader-1') !== null && document.querySelectorAll('#unit-1 [data-toggle-mat-read]').length > 0"
      )
    );
    await client.evalExpr("document.querySelector('#unit-1 [data-open-guide-unit]').click()");
    await waitFor(() =>
      client.evalExpr(
        "Boolean(document.getElementById('csMobileReaderModal') && document.getElementById('csMobileReaderModal').classList.contains('open'))"
      )
    );
    await client.evalExpr("document.getElementById('mrCloseBtn') && document.getElementById('mrCloseBtn').click()");
    await client.evalExpr("document.querySelector('#unit-1 [data-toggle-mat-read]').click()");
    const matMarked = await client.evalExpr(
      "Object.keys(JSON.parse(localStorage.getItem('cs_progress_v1')).readMaterials || {}).length > 0"
    );
    assert(matMarked, "Unit material Mark Read did not persist to localStorage");

    const nmRows = await client.evalExpr("document.querySelectorAll('#nmTableHost tbody tr').length");
    assert(nmRows >= 6, `Expected Numerical Methods stepper rows, got ${nmRows}`);
    const nmSvg = await client.evalExpr("document.querySelector('#nmPlotHost svg') !== null");
    assert(nmSvg, "Numerical Methods SVG plot missing");
    const canvasOk = await client.evalExpr(
      "(function(){ var c = window.CS_TOOLS.renderCardCanvas({ badge: 'TEST', title: 'Canvas Test', lines: ['Formula 1'] }); return c.width === 1080 && c.height === 1350; })()"
    );
    assert(canvasOk, "Shareable Canvas card generator dimensions invalid");

    await goto(`${baseUrl}/pages/26CSC01.html#units`);
    await waitFor(() => client.evalExpr("document.getElementById('cVisNext') !== null"));
    await client.evalExpr("document.getElementById('cVisNext').click()");
    const cStepTxt = await client.evalExpr("document.getElementById('simMount').textContent");
    assert(cStepTxt.indexOf("Step 2 /") !== -1, "C Memory visualizer did not advance step");

    await goto(`${baseUrl}/pages/26PYC01.html#units`);
    await waitFor(() => client.evalExpr("document.getElementById('qBellBtn') !== null"));
    await client.evalExpr("document.getElementById('qBellBtn').click()");
    const bellTxt = await client.evalExpr("document.getElementById('simMount').textContent");
    assert(
      bellTxt.indexOf("Bell State") !== -1 && bellTxt.indexOf("50.0%") !== -1,
      "Quantum simulator Bell State failed"
    );

    await goto(`${baseUrl}/pages/26ECC40.html#units`);
    await waitFor(() => client.evalExpr("document.querySelector('[data-em=\"sensor\"]') !== null"));
    await client.evalExpr("document.querySelector('[data-em=\"sensor\"]').click()");
    const sensOk = await client.evalExpr(
      "document.querySelector('#simMount svg') !== null && document.getElementById('simMount').textContent.indexOf('NTC Thermistor') !== -1"
    );
    assert(sensOk, "Electronics & Sensor curve explorer failed");

    await goto(`${baseUrl}/pages/cram.html`);
    await waitFor(() => client.evalExpr("document.getElementById('cramCardBox') !== null"));
    await client.evalExpr("document.getElementById('cramGotItBtn').click()");
    const cramTxt = await client.evalExpr("document.getElementById('cramMount').textContent");
    assert(cramTxt.indexOf("1 / ") !== -1, "Panic Mode Cram Sprint checkoff failed");

    await goto(`${baseUrl}/index.html`);
    await waitFor(() => client.evalExpr("document.getElementById('daily5Form') !== null"));
    await client.evalExpr(
      'document.querySelectorAll(\'#daily5Form .quiz-card input[type="radio"][value="0"]\').forEach(function(r){ r.checked = true; })'
    );
    await client.evalExpr("document.getElementById('daily5Form').requestSubmit()");
    await waitFor(() => client.evalExpr("document.getElementById('d5ShareLiveBtn') !== null"));

    await goto(`${baseUrl}/pages/progress.html`);
    await waitFor(() =>
      client.evalExpr(
        "document.getElementById('marksAttHost') !== null && document.getElementById('mistakeVaultHost') !== null"
      )
    );
    const attText = await client.evalExpr("document.getElementById('marksAttHost').textContent");
    assert(attText.indexOf("Safe Zone") !== -1, "Attendance Safe Zone calculator did not render");
    const vaultHasBtn = await client.evalExpr("document.getElementById('mvStartRetestBtn') !== null");
    assert(vaultHasBtn, "Mistake Vault did not populate from missed quiz items");

    await goto(`${baseUrl}/pages/account.html`);
    await waitFor(() =>
      client.evalExpr(
        "document.getElementById('accountHost') && document.getElementById('accountHost').textContent.indexOf('100% Offline Local Mode Active') !== -1"
      )
    );

    await goto(`${baseUrl}/pages/downloads.html`);
    await waitFor(() =>
      client.evalExpr(
        "document.querySelectorAll('#downloadPlatformGrid .download-card').length === 6 && document.querySelector('#detectedOsBanner .download-strip') !== null"
      )
    );
    const dlCheck = await client.evalExpr(
      "document.querySelectorAll('#downloadPlatformGrid .download-card.is-recommended').length >= 1 && document.querySelectorAll('#downloadPlatformGrid a.btn--primary').length === 6"
    );
    assert(dlCheck, "Downloads page missing recommended card or primary CTAs");

    await goto(`${baseUrl}/pages/26EGC01.html#flashcards`);
    await waitFor(() => client.evalExpr("document.getElementById('egcFcCardTap') !== null"));
    const fcTotalText = await client.evalExpr("document.getElementById('egcFcCounter').textContent");
    assert(fcTotalText === "Card 1 of 45", `Expected 45 flashcards on 26EGC01, got ${fcTotalText}`);
    await client.evalExpr("document.querySelector('[data-fc-unit=\"4\"]').click()");
    const fcU4Text = await client.evalExpr("document.getElementById('egcFcCounter').textContent");
    assert(fcU4Text === "Card 1 of 15", `Expected 15 Unit IV flashcards, got ${fcU4Text}`);
    await client.evalExpr("document.getElementById('egcFcCardTap').click()");
    const isFlipped = await client.evalExpr("document.getElementById('egcFcCardTap').classList.contains('is-flipped')");
    assert(isFlipped, "26EGC01 flashcard 3D flip failed on click");
    await client.evalExpr("document.querySelector('[data-fc-rate=\"mastered\"]').click()");
    const masteredTxt = await client.evalExpr("document.getElementById('panel-flashcards').textContent");
    assert(masteredTxt.indexOf("1 / 45 Mastered") !== -1, "26EGC01 flashcard mastery persistence failed");
    await client.evalExpr("document.getElementById('egcFcResetBtn').click()");
    const resetTxt = await client.evalExpr("document.getElementById('panel-flashcards').textContent");
    assert(resetTxt.indexOf("0 / 45 Mastered") !== -1, "26EGC01 flashcard reset failed");

    await goto(`${baseUrl}/pages/materials.html?course=26EGC01`);
    await waitFor(() =>
      client.evalExpr(
        "document.getElementById('matListHost').textContent.indexOf('unit3_introduction_to_writing_skills.pdf') !== -1 || document.getElementById('matListHost').textContent.indexOf('Unit III Study Guide') !== -1"
      )
    );
    const hasAllThreeGuides = await client.evalExpr(
      "(function(){ var t = document.getElementById('matListHost').textContent; return t.indexOf('Unit III Study Guide') !== -1 && t.indexOf('Unit IV Study Guide') !== -1 && t.indexOf('Unit V Study Guide') !== -1; })()"
    );
    assert(hasAllThreeGuides, "All 3 new 26EGC01 Study Guide PDFs must appear under 26EGC01 on materials.html");

    await goto(`file://${path.join(ROOT, "index.html")}`);
    await waitFor(() =>
      client.evalExpr("window.CS_DATA && document.querySelectorAll('#theoryGrid .card').length === 5")
    );

    client.close();
    console.log(
      `Headless DOM & 4-breakpoint viewport tests passed across all ${htmlFiles.length} pages + file:// mode.`
    );
  } finally {
    try {
      proc.kill("SIGKILL");
    } catch (err) {
      if (err && process.env.DEBUG) console.warn(err);
    }
    server.close();
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
    } catch (err) {
      if (err && process.env.DEBUG) console.warn(err);
    }
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
