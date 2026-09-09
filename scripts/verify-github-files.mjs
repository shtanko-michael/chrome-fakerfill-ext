import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const githubDirectory = path.join(root, ".github");

async function yamlFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async (entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return yamlFiles(entryPath);
    return /\.ya?ml$/i.test(entry.name) ? [entryPath] : [];
  }));
  return nested.flat();
}

const files = await yamlFiles(githubDirectory);
const documents = new Map();
for (const file of files) {
  const document = parseDocument(await readFile(file, "utf8"));
  assert.deepEqual(document.errors, [], `${path.relative(root, file)} has invalid YAML`);
  documents.set(path.basename(file), document.toJS());
}

const ci = documents.get("ci.yml");
assert.equal(ci?.name, "CI");
assert.equal(ci?.permissions?.contents, "read");
assert.ok(ci?.jobs?.verify, "CI workflow has no verify job");

const release = documents.get("release.yml");
assert.equal(release?.name, "Release");
assert.equal(release?.permissions?.contents, "write");
assert.ok(release?.jobs?.release, "Release workflow has no release job");

const dependabot = documents.get("dependabot.yml");
assert.equal(dependabot?.version, 2);
assert.equal(dependabot?.updates?.length, 2);

console.log(`Verified ${files.length} GitHub YAML files`);
