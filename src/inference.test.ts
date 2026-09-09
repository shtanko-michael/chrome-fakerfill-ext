import assert from "node:assert/strict";
import test from "node:test";
import { inferGeneratorId } from "./inference.ts";

test("uses semantic input types", () => {
  assert.equal(inferGeneratorId({ type: "email", autocomplete: "", clues: "" }), "internet.email");
  assert.equal(inferGeneratorId({ type: "tel", autocomplete: "", clues: "" }), "contact.phone");
});

test("prefers autocomplete metadata", () => {
  assert.equal(
    inferGeneratorId({ type: "text", autocomplete: "section-user given-name", clues: "profile" }),
    "person.firstName"
  );
});

test("recognizes Russian and English field clues", () => {
  assert.equal(inferGeneratorId({ type: "text", autocomplete: "", clues: "Рабочий телефон" }), "contact.phone");
  assert.equal(inferGeneratorId({ type: "text", autocomplete: "", clues: "billing_postal_code" }), "location.zipCode");
});

test("uses useful fallbacks", () => {
  assert.equal(inferGeneratorId({ type: "textarea", autocomplete: "", clues: "" }), "text.paragraph");
  assert.equal(inferGeneratorId({ type: "text", autocomplete: "", clues: "" }), "person.fullName");
});
