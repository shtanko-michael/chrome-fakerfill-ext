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

const html = `<!doctype html>
<html lang="ru"><body>
  <label>Email <input id="email" type="email" name="customer_email" autocomplete="email"></label>
  <label>Комментарий <textarea id="comment">abc</textarea></label>
  <div id="editor" contenteditable="true"><b>old value</b></div>
  <script>
    for (const id of ["email", "comment", "editor"]) {
      const element = document.getElementById(id);
      element.addEventListener("input", () => element.dataset.inputSeen = "yes");
      element.addEventListener("change", () => element.dataset.changeSeen = "yes");
    }
  </script>
</body></html>`;

const server = http.createServer((_request, response) => {
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(html);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
if (!address || typeof address === "string") throw new Error("Could not start test server");
const testUrl = `http://127.0.0.1:${address.port}/`;

let browser;
try {
  browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    pipe: true,
    enableExtensions: [extensionPath]
  });

  const workerTarget = await browser.waitForTarget(
    (target) => target.type() === "service_worker" && target.url().endsWith("/background.js"),
    { timeout: 15000 }
  );
  const worker = await workerTarget.worker();
  assert.ok(worker, "Extension service worker did not start");
  const extensionId = new URL(workerTarget.url()).host;

  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  assert.equal(await popup.$eval("h1", (element) => element.textContent), "Faker Fill");
  await popup.waitForSelector("#show-toast:checked");
  if (process.env.E2E_SCREENSHOT) {
    await popup.screenshot({ path: process.env.E2E_SCREENSHOT });
  }
  await popup.select("#locale", "en");
  await popup.waitForFunction(async () => (await chrome.storage.sync.get("locale")).locale === "en");

  const page = await browser.newPage();
  await page.goto(testUrl, { waitUntil: "load" });
  await page.bringToFront();
  const tabId = await worker.evaluate(async () => {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return tabs[0]?.id;
  });
  assert.ok(tabId, "Test tab was not visible to the extension");

  async function selectTarget(selector) {
    await page.$eval(selector, (element) => {
      element.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, composed: true }));
    });
  }

  async function insert(message) {
    return worker.evaluate(
      async ({ id, payload }) => chrome.tabs.sendMessage(id, payload),
      { id: tabId, payload: message }
    );
  }

  await selectTarget("#email");
  const context = await worker.evaluate(
    async (id) => chrome.tabs.sendMessage(id, { type: "get-field-context" }),
    tabId
  );
  assert.equal(context.type, "email");
  assert.match(context.clues, /customer_email/);

  assert.deepEqual(await insert({
    type: "insert-generated-value",
    value: "qa@example.test",
    mode: "replace",
    showToast: false,
    label: "Email"
  }), { inserted: true });
  assert.deepEqual(await page.$eval("#email", (element) => ({
    value: element.value,
    input: element.dataset.inputSeen,
    change: element.dataset.changeSeen
  })), { value: "qa@example.test", input: "yes", change: "yes" });

  await page.$eval("#comment", (element) => element.setSelectionRange(1, 2));
  await selectTarget("#comment");
  await insert({
    type: "insert-generated-value",
    value: "XYZ",
    mode: "cursor",
    showToast: false,
    label: "Текст"
  });
  assert.equal(await page.$eval("#comment", (element) => element.value), "aXYZc");

  await selectTarget("#editor");
  await insert({
    type: "insert-generated-value",
    value: "new value",
    mode: "replace",
    showToast: false,
    label: "Текст"
  });
  assert.deepEqual(await page.$eval("#editor", (element) => ({
    text: element.textContent,
    input: element.dataset.inputSeen,
    change: element.dataset.changeSeen
  })), { text: "new value", input: "yes", change: "yes" });

  console.log(`E2E passed in Chrome (extension ${extensionId})`);
} finally {
  if (browser) await browser.close();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}
