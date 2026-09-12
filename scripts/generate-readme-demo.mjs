import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import gifenc from "gifenc";
import pngjs from "pngjs";
import puppeteer from "puppeteer-core";

const { GIFEncoder, applyPalette, quantize } = gifenc;
const { PNG } = pngjs;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const chromePath = process.env.CHROME_PATH
  ?? (process.platform === "win32" ? "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" : undefined);
if (!chromePath) throw new Error("Set CHROME_PATH to a Chrome or Chromium executable");

const width = 960;
const height = 540;
const fps = 12;
const durationMs = 6800;
const frameTimes = Array.from({ length: Math.ceil(durationMs / 1000 * fps) }, (_, index) => index * 1000 / fps);
const keyFrameTimes = [0, 1050, 1500, 1900, 2500, 3200, 4100, 4900, 6200];
const browser = await puppeteer.launch({ executablePath: chromePath, headless: true });

try {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(root, "docs/demo.html")).href, { waitUntil: "load" });

  async function capture(time) {
    await page.evaluate((value) => window.renderFrame(value), time);
    const png = PNG.sync.read(await page.screenshot({ type: "png" }));
    return png.data;
  }

  const paletteSource = Buffer.concat(await Promise.all(keyFrameTimes.map(capture)));
  const palette = quantize(paletteSource, 256, { format: "rgba4444" });
  const encoder = GIFEncoder();

  for (const time of frameTimes) {
    const rgba = await capture(time);
    const indexed = applyPalette(rgba, palette, "rgba4444");
    encoder.writeFrame(indexed, width, height, {
      palette,
      delay: Math.round(1000 / fps),
      repeat: 0
    });
  }

  encoder.finish();
  const output = path.join(root, "docs/demo.gif");
  await writeFile(output, Buffer.from(encoder.bytes()));
  const bytes = (await readFile(output)).byteLength;
  console.log(`Generated ${output} (${frameTimes.length} frames, ${(bytes / 1024 / 1024).toFixed(2)} MiB)`);

  if (process.env.DEMO_QA_DIR) {
    await mkdir(process.env.DEMO_QA_DIR, { recursive: true });
    for (const [name, time] of [["menu", 2450], ["filled", 5200]]) {
      await page.evaluate((value) => window.renderFrame(value), time);
      await page.screenshot({ path: path.join(process.env.DEMO_QA_DIR, `${name}.png`) });
    }
  }
} finally {
  await browser.close();
}
