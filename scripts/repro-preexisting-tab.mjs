import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const extensionPath = path.join(root, "dist");
const chromePath = process.env.CHROME_PATH
  ?? (process.platform === "win32" ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" : undefined);

if (!chromePath) throw new Error("Set CHROME_PATH to a Chrome or Chromium executable");

const server = http.createServer((_request, response) => {
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end('<!doctype html><html><body><label>Text <textarea id="text">abc</textarea></label><label>Email <input id="email" type="email" name="email"></label></body></html>');
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (!address || typeof address === "string") throw new Error("Could not start test server");

let browser;
try {
  browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    pipe: true,
    enableExtensions: true
  });

  // This tab deliberately exists before the extension is installed.
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${address.port}/`, { waitUntil: "load" });
  const extensionId = await browser.installExtension(extensionPath);
  const workerTarget = await browser.waitForTarget(
    (target) => target.type() === "service_worker" && new URL(target.url()).host === extensionId,
    { timeout: 15000 }
  );
  const worker = await workerTarget.worker();
  assert.ok(worker, "Extension service worker did not start");

  await page.bringToFront();
  const tabId = await worker.evaluate(async () => {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return tabs[0]?.id;
  });
  assert.ok(tabId, "Could not resolve the pre-existing tab");

  await worker.evaluate(async () => chrome.storage.sync.set({ insertMode: "cursor" }));
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(
    await worker.evaluate(async () => (await chrome.storage.sync.get("insertMode")).insertMode),
    "cursor",
    "The insertion mode was overwritten during installation"
  );
  await page.$eval("#text", (element) => {
    element.focus();
    element.setSelectionRange(1, 2);
    element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, composed: true }));
  });

  await worker.evaluate(
    async (id) => globalThis.FakerFillBackground.handleMenuClick(
      { menuItemId: "faker-fill.generate.system.numeric", frameId: 0 },
      { id }
    ),
    tabId
  );
  const textValue = await page.$eval("#text", (element) => element.value);
  assert.match(textValue, /^a\d{8}c$/, "Generated text was not inserted at the cursor");

  await worker.evaluate(async () => chrome.storage.sync.set({ insertMode: "replace" }));
  await page.$eval("#email", (element) => {
    element.focus();
    element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, composed: true }));
  });
  await worker.evaluate(
    async (id) => globalThis.FakerFillBackground.handleMenuClick(
      { menuItemId: "faker-fill.generate.internet.email", frameId: 0 },
      { id }
    ),
    tabId
  );

  const value = await page.$eval("#email", (element) => element.value);
  assert.match(value, /^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Generated email was not inserted");
  console.log("Pre-existing tab generation and insertion passed");
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
