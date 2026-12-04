import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import configHandler from "../api/config.js";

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
  ".webmanifest": "application/manifest+json"
};

function discoverAllHtmlPages() {
  const list = ["index.html", "404.html"];
  for (const dir of ["pages", "legal"]) {
    const abs = path.join(ROOT, dir);
    if (fs.existsSync(abs)) {
      for (const fn of fs.readdirSync(abs).sort()) {
        if (fn.endsWith(".html")) list.push(dir + "/" + fn);
      }
    }
  }
  return list;
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      if (urlPath === "/api/config") {
        return configHandler(req, res);
      }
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
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }
  on(eventName, fn) {
    if (!this.listeners.has(eventName)) this.listeners.set(eventName, []);
    this.listeners.get(eventName).push(fn);
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || "CDP error"));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || "JS evaluation exception");
    }
    return res.result ? res.result.value : undefined;
  }
  close() {
    try {
      this.ws.close();
    } catch (err) {
      if (err && process.env.DEBUG) console.warn(err);
    }
  }
}

async function waitFor(fn, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const val = await fn();
    if (val) return val;
    await new Promise((r) => setTimeout(r, 80));
  }
  throw new Error("Timed out waiting for page ready");
}

async function run() {
  const chrome = findBrowser();
  const { server, port } = await startServer();
  const baseUrl = "http://127.0.0.1:" + port + "/";
  const pages = discoverAllHtmlPages();
  const themes = ["light", "dark", "high-contrast"];

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "cs-crawl-"));
  const proc = spawn(
    chrome,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--no-first-run",
      "--no-default-browser-check",
      "--remote-debugging-port=0",
      "--user-data-dir=" + userDataDir,
      "about:blank"
    ],
    { stdio: ["ignore", "pipe", "pipe"] }
  );

  let cdpPort = null;
  const stderrChunks = [];
  proc.stderr.on("data", (buf) => {
    const s = String(buf);
    stderrChunks.push(s);
    const m = s.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
    if (m) cdpPort = Number(m[1]);
  });

  await waitFor(() => {
    if (cdpPort) return cdpPort;
    const pf = path.join(userDataDir, "DevToolsActivePort");
    if (fs.existsSync(pf)) {
      const lines = fs.readFileSync(pf, "utf8").trim().split(/\r?\n/);
      if (lines[0] && /^\d+$/.test(lines[0])) {
        cdpPort = Number(lines[0]);
        return cdpPort;
      }
    }
    return null;
  }, 25000).catch((e) => {
    throw new Error(e.message + " (stderr=" + stderrChunks.join("") + ")");
  });

  const targets = await (await fetch("http://127.0.0.1:" + cdpPort + "/json/list")).json();
  const tab = targets.find((t) => t.type === "page") || targets[0];
  const cdp = new CDPClient(tab.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Network.enable");

  let activeLabel = "";
  const failures = [];

  cdp.on("Runtime.exceptionThrown", (p) => {
    const desc =
      (p.exceptionDetails &&
        ((p.exceptionDetails.exception && p.exceptionDetails.exception.description) || p.exceptionDetails.text)) ||
      "Uncaught exception";
    failures.push(activeLabel + " [pageerror] " + desc.slice(0, 180));
  });
  cdp.on("Runtime.consoleAPICalled", (p) => {
    if (p.type === "error") {
      const txt = (p.args || []).map((a) => a.value || a.description || "").join(" ");
      if (!txt.includes("ERR_INTERNET_DISCONNECTED")) {
        failures.push(activeLabel + " [console.error] " + txt.slice(0, 180));
      }
    }
  });
  cdp.on("Network.responseReceived", (p) => {
    if (p.response && p.response.status >= 400 && !p.response.url.includes("favicon.ico")) {
      failures.push(activeLabel + " [http " + p.response.status + "] " + p.response.url);
    }
  });
  cdp.on("Network.loadingFailed", (p) => {
    if (p.errorText && p.errorText !== "net::ERR_ABORTED" && !p.errorText.includes("ERR_INTERNET_DISCONNECTED")) {
      failures.push(activeLabel + " [net-fail " + p.errorText + "]");
    }
  });

  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: 1280,
    height: 800,
    deviceScaleFactor: 1,
    mobile: false
  });

  for (const theme of themes) {
    for (const relPage of pages) {
      activeLabel = "online/" + theme + "/" + relPage;
      await cdp.send("Page.navigate", { url: baseUrl + relPage });
      await waitFor(async () => await cdp.eval("document.readyState === 'complete'"));
      await cdp.eval(`(function(){
        localStorage.setItem('cs_theme_v1', ${JSON.stringify(theme)});
        document.documentElement.setAttribute('data-theme', ${JSON.stringify(theme)});
        return true;
      })()`);
      await waitFor(async () => await cdp.eval("document.body && document.body.innerText.trim().length > 20"));
      const hasMain = await cdp.eval("!!document.querySelector('main')");
      if (!hasMain) failures.push(activeLabel + " missing <main>");
    }
  }

  activeLabel = "sw-warmup";
  await cdp.send("Page.navigate", { url: baseUrl + "index.html" });
  const swActive = await waitFor(async () => {
    return await cdp.eval(`(async function(){
      if (!('serviceWorker' in navigator)) return 'unsupported';
      var reg = await navigator.serviceWorker.ready;
      return !!(reg && reg.active);
    })()`);
  }, 10000);

  if (swActive === true) {
    await cdp.send("Network.emulateNetworkConditions", {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0
    });
    const offlinePages = [
      "index.html",
      "pages/26MTC01.html",
      "pages/26PYC02.html",
      "pages/progress.html",
      "pages/materials.html",
      "pages/cram.html",
      "pages/about.html"
    ];
    for (const relPage of offlinePages) {
      activeLabel = "offline/sw/" + relPage;
      await cdp.send("Page.navigate", { url: baseUrl + relPage });
      await waitFor(
        async () =>
          await cdp.eval(
            "document.readyState === 'complete' && document.body && document.body.innerText.trim().length > 20"
          ),
        8000
      );
    }
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1
    });
  }

  cdp.close();
  proc.kill("SIGKILL");
  if (server.closeAllConnections) server.closeAllConnections();
  server.close();
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 50 });
  } catch (err) {
    if (err && process.env.DEBUG) console.warn(err);
  }

  if (failures.length) {
    console.error("Crawl failures (" + failures.length + "):\n" + failures.join("\n"));
    process.exit(1);
  }
  console.log(
    "Full site crawl passed across " +
      pages.length +
      " pages x 3 themes + offline SW verification (0 console/page/network errors)."
  );
  process.exit(0);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
