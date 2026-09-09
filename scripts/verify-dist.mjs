import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(root, "dist");
const manifest = JSON.parse(await readFile(path.join(output, "manifest.json"), "utf8"));

assert.equal(manifest.manifest_version, 3);
assert.deepEqual(manifest.permissions, ["contextMenus", "storage", "activeTab", "scripting"]);
assert.deepEqual(manifest.host_permissions, ["<all_urls>"]);
assert.equal(manifest.content_security_policy, undefined);

const requiredFiles = [
  manifest.background.service_worker,
  manifest.action.default_popup,
  ...manifest.content_scripts.flatMap((entry) => entry.js),
  ...Object.values(manifest.icons),
  "popup.css",
  "THIRD_PARTY_LICENSES.txt"
];
await Promise.all(requiredFiles.map((file) => access(path.join(output, file))));

for (const javascriptFile of ["background.js", "content.js", "popup.js"]) {
  const source = await readFile(path.join(output, javascriptFile), "utf8");
  assert.doesNotMatch(source, /\b(?:fetch|importScripts|XMLHttpRequest)\s*\(/, `${javascriptFile} contains a network call`);
}

console.log(`Verified Manifest V3 package (${requiredFiles.length} referenced files)`);
