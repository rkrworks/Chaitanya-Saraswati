import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function findBrowser() {
  const candidates = [
    process.env.CHROME_BIN,
    process.env.CHROME_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error("No Chromium/Chrome binary found. Set CHROME_BIN.");
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webmanifest": "application/manifest+json",
  ".pdf": "application/pdf"
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const full = path.resolve(ROOT, rel);
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(full).toLowerCase();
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

async function waitFor(fn, timeoutMs = 8000) {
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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cs-mobile-cdp-"));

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
    await client.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });

    async function setMobileViewport(w, h) {
      await client.send("Emulation.setDeviceMetricsOverride", {
        width: w,
        height: h,
        deviceScaleFactor: 2,
        mobile: true
      });
      await new Promise((r) => setTimeout(r, 50));
    }

    async function goto(url) {
      client.events.length = 0;
      await client.send("Page.navigate", { url });
      await waitFor(async () => (await client.evalExpr("document.readyState")) === "complete");
      await new Promise((r) => setTimeout(r, 240));
      const runtimeErrors = client.events.filter(
        (e) =>
          e.method === "Runtime.exceptionThrown" ||
          (e.method === "Runtime.consoleAPICalled" && e.params.type === "error")
      );
      assert(runtimeErrors.length === 0, `Console/Runtime errors on ${url}: ${JSON.stringify(runtimeErrors)}`);
    }

    const mobileViewports = [
      { name: "320x568", w: 320, h: 568 },
      { name: "360x800", w: 360, h: 800 },
      { name: "390x844", w: 390, h: 844 },
      { name: "430x932", w: 430, h: 932 }
    ];

    const htmlFiles = ["index.html", "404.html"].concat(
      fs
        .readdirSync(path.join(ROOT, "pages"))
        .filter((f) => f.endsWith(".html"))
        .sort()
        .map((f) => "pages/" + f)
    );

    for (const rel of htmlFiles) {
      await setMobileViewport(390, 844);
      await goto(`${baseUrl}/${rel}`);
      for (const vp of mobileViewports) {
        await setMobileViewport(vp.w, vp.h);
        const audit = await client.evalExpr(`(function(){
          var sw = document.documentElement.scrollWidth;
          var iw = window.innerWidth;
          var smallInputs = [];
          document.querySelectorAll("input, select, textarea").forEach(function(el){
            var r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return;
            var fs = parseFloat(getComputedStyle(el).fontSize || "0");
            if (fs < 15.9) smallInputs.push(el.tagName + "#" + (el.id||"") + ":" + fs);
          });
          var smallTargets = [];
          document.querySelectorAll("button, a.btn, .icon-btn, .tab-btn, .unit-toc-link, .mobile-bottom-nav a, .quiz-opt").forEach(function(el){
            var r = el.getBoundingClientRect();
            if (r.width === 0 || r.height === 0) return;
            if (r.height < 43.5 || (r.width < 43.5)) {
              smallTargets.push((el.id||el.className||el.tagName) + ":" + Math.round(r.width) + "x" + Math.round(r.height));
            }
          });
          return { overflow: sw - iw, smallInputs: smallInputs, smallTargets: smallTargets };
        })()`);
        assert(audit.overflow <= 0, `${rel} at ${vp.name} overflowed by ${audit.overflow}px`);
        assert(
          audit.smallInputs.length === 0,
          `${rel} at ${vp.name} has <16px inputs (iOS zoom risk): ${audit.smallInputs.join(", ")}`
        );
        assert(
          audit.smallTargets.length === 0,
          `${rel} at ${vp.name} has <44px tap targets: ${audit.smallTargets.join(", ")}`
        );
      }
    }

    await setMobileViewport(390, 844);
    await goto(`${baseUrl}/index.html`);
    const navAndFooterCheck = await client.evalExpr(`(function(){
      var bnav = document.getElementById("mobileBottomNav");
      var br = bnav ? bnav.getBoundingClientRect() : null;
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
      var links = Array.from(document.querySelectorAll(".site-footer a, .footer-bottom"));
      var lastEl = links[links.length - 1];
      var lr = lastEl ? lastEl.getBoundingClientRect() : null;
      window.CS.toast("Checking mobile toast clearance");
      var tr = document.getElementById("csToastHost").getBoundingClientRect();
      var btt = document.querySelector(".back-to-top");
      btt.classList.add("visible");
      var bttr = btt.getBoundingClientRect();
      return {
        hasBottomNav: !!(bnav && br.height >= 56 && br.bottom <= window.innerHeight + 1),
        footerClears: !!(lr && lr.bottom <= br.top + 1),
        toastClears: !!(tr && tr.bottom <= br.top + 1),
        bttClears: !!(bttr && bttr.bottom <= br.top + 1)
      };
    })()`);
    assert(navAndFooterCheck.hasBottomNav, "Mobile bottom nav missing or height < 56px");
    assert(navAndFooterCheck.footerClears, "Final footer element overlapped by bottom nav");
    assert(navAndFooterCheck.toastClears, "Toast container overlapped by bottom nav");
    assert(navAndFooterCheck.bttClears, "Back-to-top button overlapped by bottom nav");

    await goto(`${baseUrl}/pages/materials.html`);
    await waitFor(() => client.evalExpr("document.querySelectorAll('#matListHost .card').length > 100"));
    await client.evalExpr(`(function(){
      var btns = Array.from(document.querySelectorAll('[data-read-mat]'));
      var b = btns.find(function(x){ return x.closest('.card') && x.closest('.card').textContent.indexOf('PDF') !== -1; }) || btns[0];
      b.click();
    })()`);
    await waitFor(() =>
      client.evalExpr(
        "document.getElementById('csMobileReaderModal') && document.getElementById('csMobileReaderModal').classList.contains('open')"
      )
    );
    await waitFor(() =>
      client.evalExpr(
        "document.querySelector('#mrStage canvas') !== null || document.querySelector('#mrStage iframe') !== null"
      )
    );
    const readerCheck = await client.evalExpr(`(function(){
      var m = document.getElementById("csMobileReaderModal");
      var mr = m.getBoundingClientRect();
      var stageHasRender = !!(document.querySelector("#mrStage canvas") || document.querySelector("#mrStage iframe"));
      document.getElementById("mrNightBtn").click();
      var nightOn = document.getElementById("mrStage").classList.contains("night-invert");
      document.getElementById("mrCloseBtn").click();
      return { fitsViewport: mr.height <= window.innerHeight + 2 && mr.width <= window.innerWidth + 1, stageHasRender: stageHasRender, nightOn: nightOn, closed: !m.classList.contains("open") };
    })()`);
    assert(readerCheck.fitsViewport, "Mobile reader modal exceeded viewport dimensions");
    assert(readerCheck.stageHasRender, "Mobile PDF reader rendered neither canvas nor iframe");
    assert(readerCheck.nightOn, "Night Reader toggle failed");
    assert(readerCheck.closed, "Mobile PDF reader did not close cleanly");

    await goto(`${baseUrl}/pages/26MTC01.html#units`);
    await waitFor(() => client.evalExpr("document.getElementById('fcCardBtn') !== null"));
    await client.evalExpr(`(function(){
      var btn = document.getElementById("fcCardBtn");
      var mkTouch = function(x, y){
        if (typeof Touch === "function") return new Touch({ identifier: 1, target: btn, clientX: x, clientY: y });
        return { clientX: x, clientY: y };
      };
      btn.dispatchEvent(new TouchEvent("touchstart", { touches: [mkTouch(50, 200)], bubbles: true }));
      btn.dispatchEvent(new TouchEvent("touchmove", { touches: [mkTouch(150, 200)], bubbles: true }));
      btn.dispatchEvent(new TouchEvent("touchend", { changedTouches: [mkTouch(150, 200)], bubbles: true }));
    })()`);
    const swipeSaved = await client.evalExpr(
      "Object.keys(JSON.parse(localStorage.getItem('cs_progress_v1')).flashcards).length > 0"
    );
    assert(swipeSaved, "Flashcard touch swipe right did not save rating");

    const overflowTabs = ["overview", "units", "resources", "qb", "mcq", "revision"];
    for (const tabName of overflowTabs) {
      await client.evalExpr(`document.querySelector('.tab-btn[data-tab="${tabName}"]').click()`);
      await new Promise((r) => setTimeout(r, 80));
      const ov = await client.evalExpr("document.documentElement.scrollWidth - window.innerWidth");
      assert(ov <= 0, `26MTC01 #${tabName} at 390px overflowed by ${ov}px`);
    }

    await client.evalExpr("document.getElementById('startExamSimBtn').click()");
    await waitFor(() =>
      client.evalExpr(
        "document.getElementById('examStickyBar') !== null && document.querySelectorAll('#examPalette .q-pal-btn').length === 25"
      )
    );
    const examCheck = await client.evalExpr(`(function(){
      var bar = document.getElementById("examStickyBar").getBoundingClientRect();
      var bnav = document.getElementById("mobileBottomNav").getBoundingClientRect();
      document.getElementById("togglePaletteSheetBtn").click();
      var sheetOpen = !document.getElementById("examPaletteSheet").hidden;
      return { barAboveNav: bar.bottom <= bnav.top + 2 && bar.height >= 44, sheetOpen: sheetOpen };
    })()`);
    assert(examCheck.barAboveNav, "Exam sticky bar overlaps bottom nav or is missing");
    assert(examCheck.sheetOpen, "Exam palette bottom sheet did not open");

    client.close();
    console.log(
      `Mobile emulation tests passed across all ${htmlFiles.length} pages on 320px, 360px, 390px, and 430px (PDF canvas, swipe flashcards, exam sticky bar).`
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
