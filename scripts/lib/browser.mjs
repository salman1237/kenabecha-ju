// Drives the installed Chrome over its debugging protocol, so there is nothing to install.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { stop } from "./run.mjs";

const NAMES = [process.env.CHROME, "google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"];
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** How Chrome on an Android phone names itself. The site offers such a phone its app. */
export const ANDROID = "Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";

/** `mic`: a made-up microphone that beeps, and nobody is asked about it.
 *  A browser of its own with one page, because a page in a background tab never draws. */
export async function open({ width, height, dark = false, slow = false, motion = false, agent, mic = false }) {
  const chrome =
    NAMES.find((name) => name && spawnSync(name, ["--version"]).status === 0) ??
    stop("Chrome was not found", "the browser checks need a real browser", "install Chrome or Chromium, or set CHROME to its path");
  const profile = mkdtempSync(path.join(tmpdir(), "kenabecha-chrome-"));
  // Through a pipe, because then Chrome quits together with this process, however that ended.
  const child = spawn(chrome, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--remote-debugging-pipe", ...(mic ? ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] : []), `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const [, , , toChrome, fromChrome] = child.stdio;
  toChrome.on("error", () => {}); // It is gone already. The call that waits for an answer says so.

  let lastId = 0;
  const waiting = new Map();
  const loading = new Set();
  let quietSince = Date.now();
  let problems = [];
  const requests = new Map();
  const events = {
    "Network.requestWillBeSent": (p) => {
      requests.set(p.requestId, `${p.request.method} ${p.request.url}`);
      if (p.type !== "EventSource") loading.add(p.requestId);
    },
    "Network.loadingFinished": (p) => (loading.delete(p.requestId), (quietSince = Date.now())),
    "Network.loadingFailed": (p) => {
      loading.delete(p.requestId);
      quietSince = Date.now();
      if (!p.canceled) problems.push(`${p.errorText} ${requests.get(p.requestId)}`);
    },
    "Network.responseReceived": (p) => p.response.status >= 400 && problems.push(`${p.response.status} ${requests.get(p.requestId)}`),
    "Runtime.exceptionThrown": (p) => problems.push(`exception: ${(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text).slice(0, 400)}`),
    "Runtime.consoleAPICalled": (p) => p.type === "error" && problems.push(`console: ${p.args.map((a) => a.value ?? a.description).join(" ").slice(0, 400)}`),
  };
  const receive = (message) => {
    if (!message.id) return events[message.method]?.(message.params);
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  };
  let rest = "";
  fromChrome.setEncoding("utf8").on("data", (chunk) => {
    const parts = (rest + chunk).split("\0");
    rest = parts.pop();
    for (const part of parts) receive(JSON.parse(part));
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((done, fail) => {
      const id = ++lastId;
      const timer = setTimeout(() => fail(new Error(`${method} got no answer in 20 s`)), 20_000);
      waiting.set(id, (message) => {
        clearTimeout(timer);
        if (message.error) fail(new Error(`${method}: ${message.error.message}`));
        else done(message.result);
      });
      toChrome.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });

  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const tell = (method, params) => send(method, params, sessionId);
  await Promise.all(["Page.enable", "Runtime.enable", "Network.enable"].map((method) => tell(method)));
  let size;
  const resize = (w, h = w < 600 ? 844 : 900) => {
    size = [w, h];
    return tell("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
  };
  await resize(width, height);
  // As another device names itself, such as an Android phone.
  if (agent) await tell("Emulation.setUserAgentOverride", { userAgent: agent });
  if (slow) {
    // Lighthouse's "slow 4G" and a cheap phone.
    await tell("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
    await tell("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  await tell("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-reduced-motion", value: motion ? "no-preference" : "reduce" },
      { name: "prefers-color-scheme", value: dark ? "dark" : "light" },
    ],
  });

  const evaluate = async (code) => {
    const { result, exceptionDetails } = await tell("Runtime.evaluate", { expression: code, awaitPromise: true, returnByValue: true, userGesture: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  /** Waits until `code` is true in the page. */
  const until = async (code, what = code, ms = 10_000) => {
    for (const end = Date.now() + ms; Date.now() < end; await wait(50)) if (await evaluate(code).catch(() => false)) return;
    throw new Error(`waited ${ms / 1000} s for: ${what}\n  page ${await evaluate("location.pathname + ' says: ' + document.body.innerText.slice(0, 300)")}`);
  };
  /** Waits until nothing has loaded for a moment. */
  const settle = async () => {
    for (const end = Date.now() + 12_000; Date.now() < end; await wait(50)) if (!loading.size && Date.now() - quietSince > 350) break;
    await evaluate("document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(1)))))");
  };
  return {
    evaluate,
    until,
    settle,
    resize,
    async go(url) {
      loading.clear();
      problems = [];
      quietSince = Date.now();
      await tell("Page.navigate", { url });
      await until("document.readyState === 'complete' && location.href !== 'about:blank'", `${url} to load`, 20_000);
      await settle();
    },
    /** Types like a keyboard does, so React sees it. */
    async type(selector, text) {
      await until(`!!document.querySelector(${JSON.stringify(selector)})`, selector);
      await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
      await tell("Input.insertText", { text });
    },
    /** One real key press where the focus is, `{ key, code, windowsVirtualKeyCode, text }`. */
    async press(key) {
      await tell("Input.dispatchKeyEvent", { type: key.text ? "keyDown" : "rawKeyDown", ...key });
      await tell("Input.dispatchKeyEvent", { type: "keyUp", ...key, text: undefined });
    },
    write: (text) => tell("Input.insertText", { text }),
    /** Milliseconds until the largest text or picture was visible. */
    largestPaint: () =>
      evaluate("new Promise((r) => new PerformanceObserver((l) => r(l.getEntries().at(-1).startTime)).observe({ type: 'largest-contentful-paint', buffered: true }))"),
    /** Presses the mouse at one place, moves it to another, and lets go. The same place twice is a click. */
    async drag([x, y], [toX, toY]) {
      const mouse = (type, px, py, buttons) => tell("Input.dispatchMouseEvent", { type, x: px, y: py, button: "left", buttons, clickCount: 1 });
      await mouse("mousePressed", x, y, 1);
      for (let i = 1; i <= 8 && (toX !== x || toY !== y); i++) await mouse("mouseMoved", x + ((toX - x) * i) / 8, y + ((toY - y) * i) / 8, 1);
      await mouse("mouseReleased", toX, toY, 0);
    },
    /** A finger that goes from one place to another. */
    async swipe([x, y], [toX, toY]) {
      const finger = (type, px, py) => tell("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: px, y: py }] });
      await finger("touchStart", x, y);
      for (let i = 1; i <= 10; i++) await finger("touchMove", x + ((toX - x) * i) / 10, y + ((toY - y) * i) / 10);
      await finger("touchEnd");
    },
    cookie: (name, value, url, options = {}) => tell("Network.setCookie", { name, value, url, ...options }),
    /** Problems since the last page load. */
    problems: () => [...new Set(problems)],
    /** The whole page, or only what fits the screen: menus and dialogs belong to the screen. */
    async picture(file, whole = true) {
      const before = size;
      if (whole) {
        // Chrome can also capture beyond the window, but then it lays the page out again, with the wrong sizes.
        await resize(before[0], Math.min(16_000, Math.max(before[1], await evaluate("document.documentElement.scrollHeight"))));
        await settle(); // Pictures further down only load when they come into view.
      }
      const { data } = await tell("Page.captureScreenshot", { format: "png" });
      if (whole) await resize(...before);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(data, "base64"));
    },
    async close() {
      const gone = new Promise((done) => child.once("exit", done));
      await send("Browser.close").catch(() => child.kill());
      await gone;
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}
