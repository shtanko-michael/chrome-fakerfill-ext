import assert from "node:assert/strict";
import test from "node:test";
import { categories, generateValue } from "./generators.ts";

test("all generator ids are unique", () => {
  const ids = categories.flatMap((category) => category.generators.map((generator) => generator.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 39);
});

for (const locale of ["ru", "en"] as const) {
  test(`every generator returns a non-empty ${locale} value`, () => {
    for (const category of categories) {
      for (const generator of category.generators) {
        const value = generateValue(generator.id, locale);
        assert.ok(value?.trim(), `${generator.id} returned an empty value`);
      }
    }
  });
}
