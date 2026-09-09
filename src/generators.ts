import { faker as fakerEN } from "@faker-js/faker/locale/en";
import { faker as fakerRU } from "@faker-js/faker/locale/ru";
import type { Locale } from "./types";

type FakerInstance = typeof fakerRU;

export interface GeneratorDefinition {
  id: string;
  title: string;
  generate: (faker: FakerInstance) => string;
}

export interface GeneratorCategory {
  id: string;
  title: string;
  generators: GeneratorDefinition[];
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function localDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const categories: GeneratorCategory[] = [
  {
    id: "person",
    title: "👤 Человек",
    generators: [
      { id: "person.fullName", title: "Полное имя", generate: (f) => f.person.fullName() },
      { id: "person.firstName", title: "Имя", generate: (f) => f.person.firstName() },
      { id: "person.lastName", title: "Фамилия", generate: (f) => f.person.lastName() },
      { id: "person.jobTitle", title: "Должность", generate: (f) => f.person.jobTitle() },
      { id: "person.bio", title: "Краткая биография", generate: (f) => f.person.bio() }
    ]
  },
  {
    id: "contact",
    title: "✉️ Контакты",
    generators: [
      { id: "internet.email", title: "Email", generate: (f) => f.internet.email() },
      { id: "contact.phone", title: "Телефон", generate: (f) => f.phone.number() },
      { id: "internet.username", title: "Логин", generate: (f) => f.internet.username() },
      { id: "internet.url", title: "Ссылка", generate: (f) => f.internet.url() },
      { id: "internet.password", title: "Пароль", generate: (f) => f.internet.password({ length: 16 }) }
    ]
  },
  {
    id: "location",
    title: "📍 Адрес",
    generators: [
      { id: "location.country", title: "Страна", generate: (f) => f.location.country() },
      { id: "location.city", title: "Город", generate: (f) => f.location.city() },
      { id: "location.streetAddress", title: "Улица и дом", generate: (f) => f.location.streetAddress() },
      {
        id: "location.address",
        title: "Полный адрес",
        generate: (f) => `${f.location.zipCode()}, ${f.location.city()}, ${f.location.streetAddress()}`
      },
      { id: "location.zipCode", title: "Почтовый индекс", generate: (f) => f.location.zipCode() },
      {
        id: "location.coordinates",
        title: "Координаты",
        generate: (f) => `${f.location.latitude()}, ${f.location.longitude()}`
      }
    ]
  },
  {
    id: "text",
    title: "📝 Текст",
    generators: [
      { id: "text.word", title: "Слово", generate: (f) => f.word.sample() },
      { id: "text.words", title: "Несколько слов", generate: (f) => f.lorem.words({ min: 3, max: 7 }) },
      { id: "text.sentence", title: "Предложение", generate: (f) => f.lorem.sentence() },
      { id: "text.paragraph", title: "Абзац", generate: (f) => f.lorem.paragraph() },
      { id: "text.slug", title: "URL slug", generate: (f) => f.lorem.slug() }
    ]
  },
  {
    id: "company",
    title: "🏢 Бизнес",
    generators: [
      { id: "company.name", title: "Компания", generate: (f) => f.company.name() },
      { id: "commerce.product", title: "Название товара", generate: (f) => f.commerce.productName() },
      { id: "commerce.description", title: "Описание товара", generate: (f) => f.commerce.productDescription() },
      { id: "commerce.price", title: "Цена", generate: (f) => f.commerce.price({ min: 100, max: 100000 }) },
      { id: "finance.iban", title: "IBAN", generate: (f) => f.finance.iban({ formatted: true }) }
    ]
  },
  {
    id: "date",
    title: "📅 Дата и числа",
    generators: [
      { id: "date.birthdate", title: "Дата рождения", generate: (f) => isoDate(f.date.birthdate({ min: 18, max: 75, mode: "age" })) },
      { id: "date.recent", title: "Недавняя дата", generate: (f) => isoDate(f.date.recent({ days: 30 })) },
      { id: "date.dateTime", title: "Дата и время", generate: (f) => localDateTime(f.date.recent({ days: 30 })) },
      { id: "date.month", title: "Месяц", generate: (f) => isoDate(f.date.recent({ days: 365 })).slice(0, 7) },
      { id: "number.integer", title: "Целое число", generate: (f) => String(f.number.int({ min: 1, max: 10000 })) },
      { id: "number.decimal", title: "Десятичное число", generate: (f) => String(f.number.float({ min: 0, max: 1000, fractionDigits: 2 })) }
    ]
  },
  {
    id: "system",
    title: "🔧 Системные",
    generators: [
      { id: "system.uuid", title: "UUID", generate: (f) => f.string.uuid() },
      { id: "system.mongoId", title: "MongoDB ObjectId", generate: (f) => f.database.mongodbObjectId() },
      { id: "system.numeric", title: "8 цифр", generate: (f) => f.string.numeric(8) },
      { id: "system.alphanumeric", title: "12 букв и цифр", generate: (f) => f.string.alphanumeric(12) },
      { id: "system.color", title: "HEX-цвет", generate: (f) => f.color.rgb() },
      { id: "system.ipv4", title: "IPv4", generate: (f) => f.internet.ipv4() },
      { id: "system.json", title: "JSON-профиль", generate: (f) => JSON.stringify({ id: f.string.uuid(), name: f.person.fullName(), email: f.internet.email() }, null, 2) }
    ]
  }
];

const generatorMap = new Map(
  categories.flatMap((category) => category.generators.map((generator) => [generator.id, generator] as const))
);

export function getGenerator(generatorId: string): GeneratorDefinition | undefined {
  return generatorMap.get(generatorId);
}

export function generateValue(generatorId: string, locale: Locale): string | undefined {
  const definition = getGenerator(generatorId);
  if (!definition) return undefined;
  return definition.generate(locale === "en" ? fakerEN : fakerRU);
}
