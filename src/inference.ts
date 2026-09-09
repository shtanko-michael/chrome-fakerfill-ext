import type { FieldContext } from "./types";

const clueRules: ReadonlyArray<[RegExp, string]> = [
  [/(e-?mail|электронн(?:ая|ой)?\s*почт|почт(?:а|ы))/i, "internet.email"],
  [/(phone|tel(?:ephone)?|mobile|телефон|мобильн)/i, "contact.phone"],
  [/(first[\s_-]*name|given[\s_-]*name|имя)/i, "person.firstName"],
  [/(last[\s_-]*name|family[\s_-]*name|surname|фамил)/i, "person.lastName"],
  [/(full[\s_-]*name|fio|фио|контактн(?:ое|ого)?\s*лиц)/i, "person.fullName"],
  [/(user[\s_-]*name|login|логин|ник(?:нейм)?)/i, "internet.username"],
  [/(pass(?:word)?|парол)/i, "internet.password"],
  [/(company|organisation|organization|компан|организац)/i, "company.name"],
  [/(job|position|profession|должност|професси)/i, "person.jobTitle"],
  [/(city|town|город|насел[её]нн)/i, "location.city"],
  [/(street|address|улиц|адрес)/i, "location.address"],
  [/(zip|postal|postcode|индекс)/i, "location.zipCode"],
  [/(country|страна)/i, "location.country"],
  [/(birth|birthday|dob|рождени)/i, "date.birthdate"],
  [/(date|дата)/i, "date.recent"],
  [/(uuid|guid|идентификатор)/i, "system.uuid"],
  [/(price|cost|amount|цена|стоимост|сумма)/i, "commerce.price"],
  [/(product|товар|продукт)/i, "commerce.product"],
  [/(description|comment|message|описани|коммент|сообщени)/i, "text.paragraph"]
];

const autocompleteMap: Readonly<Record<string, string>> = {
  name: "person.fullName",
  "given-name": "person.firstName",
  "family-name": "person.lastName",
  username: "internet.username",
  "new-password": "internet.password",
  "current-password": "internet.password",
  email: "internet.email",
  tel: "contact.phone",
  "street-address": "location.address",
  "address-line1": "location.streetAddress",
  "address-level2": "location.city",
  country: "location.country",
  "country-name": "location.country",
  "postal-code": "location.zipCode",
  bday: "date.birthdate",
  url: "internet.url"
};

const typeMap: Readonly<Record<string, string>> = {
  email: "internet.email",
  tel: "contact.phone",
  url: "internet.url",
  password: "internet.password",
  date: "date.recent",
  "datetime-local": "date.dateTime",
  month: "date.month",
  number: "number.integer",
  color: "system.color"
};

export function inferGeneratorId(context: FieldContext): string {
  const autocomplete = context.autocomplete.toLowerCase().trim().split(/\s+/).at(-1) ?? "";
  if (autocompleteMap[autocomplete]) return autocompleteMap[autocomplete];

  if (typeMap[context.type]) return typeMap[context.type];

  for (const [pattern, generatorId] of clueRules) {
    if (pattern.test(context.clues)) return generatorId;
  }

  return context.type === "textarea" || context.type === "contenteditable"
    ? "text.paragraph"
    : "person.fullName";
}
