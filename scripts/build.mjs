import { build } from "esbuild";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateIcons } from "./generate-icons.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "dist");

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

await Promise.all([
  build({
    entryPoints: [path.join(root, "src/background.ts")],
    outfile: path.join(output, "background.js"),
    bundle: true,
    minify: true,
    format: "iife",
    globalName: "FakerFillBackground",
    target: "chrome102",
    legalComments: "eof"
  }),
  build({
    entryPoints: [path.join(root, "src/content.ts")],
    outfile: path.join(output, "content.js"),
    bundle: true,
    minify: true,
    format: "iife",
    target: "chrome102"
  }),
  build({
    entryPoints: [path.join(root, "src/popup.ts")],
    outfile: path.join(output, "popup.js"),
    bundle: true,
    minify: true,
    format: "iife",
    target: "chrome102"
  }),
  cp(path.join(root, "manifest.json"), path.join(output, "manifest.json")),
  cp(path.join(root, "popup.html"), path.join(output, "popup.html")),
  cp(path.join(root, "popup.css"), path.join(output, "popup.css")),
  generateIcons(output)
]);

const fakerLicense = await readFile(path.join(root, "node_modules/@faker-js/faker/LICENSE"), "utf8");
await writeFile(
  path.join(output, "THIRD_PARTY_LICENSES.txt"),
  `@faker-js/faker 10.6.0\nhttps://fakerjs.dev/\n\n${fakerLicense}`,
  "utf8"
);

console.log(`Built extension at ${output}`);
