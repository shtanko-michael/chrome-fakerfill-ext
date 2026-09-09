import { categories, generateValue, getGenerator } from "./generators";
import { inferGeneratorId } from "./inference";
import type { FieldContext, Settings } from "./types";

const ROOT_ID = "faker-fill.root";
const AUTO_ID = "faker-fill.auto";
const REPEAT_ID = "faker-fill.repeat";
const DEFAULT_SETTINGS: Settings = {
  locale: "ru",
  insertMode: "replace",
  showToast: true
};

function isMissingContentScript(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /Could not establish connection|Receiving end does not exist|message port closed/i.test(message);
}

async function sendToContent<T>(
  tabId: number,
  frameId: number,
  message: unknown
): Promise<T> {
  try {
    return await chrome.tabs.sendMessage(tabId, message, { frameId }) as T;
  } catch (error: unknown) {
    if (!isMissingContentScript(error)) throw error;
    await chrome.scripting.executeScript({
      target: { tabId, frameIds: [frameId] },
      files: ["content.js"]
    });
    return await chrome.tabs.sendMessage(tabId, message, { frameId }) as T;
  }
}

function createMenu(id: string, title: string, parentId?: string): void {
  chrome.contextMenus.create({
    id,
    title,
    parentId,
    contexts: ["editable"]
  });
}

async function rebuildMenus(): Promise<void> {
  await chrome.contextMenus.removeAll();
  createMenu(ROOT_ID, "🎭 Сгенерировать данные");
  createMenu(AUTO_ID, "✨ Угадать по полю", ROOT_ID);
  createMenu(REPEAT_ID, "↻ Ещё такого же типа", ROOT_ID);
  chrome.contextMenus.create({
    id: "faker-fill.separator",
    type: "separator",
    parentId: ROOT_ID,
    contexts: ["editable"]
  });

  for (const category of categories) {
    const categoryId = `faker-fill.category.${category.id}`;
    createMenu(categoryId, category.title, ROOT_ID);
    for (const generator of category.generators) {
      createMenu(`faker-fill.generate.${generator.id}`, generator.title, categoryId);
    }
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void rebuildMenus();
  void chrome.storage.sync.get({ ...DEFAULT_SETTINGS }).then((stored) => chrome.storage.sync.set(stored));
});

async function resolveGeneratorId(
  menuItemId: string,
  tabId: number,
  frameId: number
): Promise<string | undefined> {
  if (menuItemId === AUTO_ID) {
    const context = await sendToContent<FieldContext | undefined>(
      tabId,
      frameId,
      { type: "get-field-context" }
    );
    return context ? inferGeneratorId(context) : undefined;
  }

  if (menuItemId === REPEAT_ID) {
    const stored = await chrome.storage.local.get("lastGeneratorId");
    return typeof stored.lastGeneratorId === "string" ? stored.lastGeneratorId : "person.fullName";
  }

  const prefix = "faker-fill.generate.";
  return menuItemId.startsWith(prefix) ? menuItemId.slice(prefix.length) : undefined;
}

export async function handleMenuClick(
  info: chrome.contextMenus.OnClickData,
  tab?: chrome.tabs.Tab
): Promise<void> {
  if (!tab?.id || typeof info.menuItemId !== "string") return;

  const frameId = info.frameId ?? 0;
  const generatorId = await resolveGeneratorId(info.menuItemId, tab.id, frameId);
  if (!generatorId) return;

  const settings = (await chrome.storage.sync.get({ ...DEFAULT_SETTINGS })) as unknown as Settings;
  const value = generateValue(generatorId, settings.locale);
  const definition = getGenerator(generatorId);
  if (value === undefined || !definition) return;

  await sendToContent(
    tab.id,
    frameId,
    {
      type: "insert-generated-value",
      value,
      mode: settings.insertMode,
      showToast: settings.showToast,
      label: definition.title
    }
  );
  await chrome.storage.local.set({ lastGeneratorId: generatorId });
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  void handleMenuClick(info, tab).catch((error: unknown) => {
    console.warn("Faker Fill could not insert a value", error);
  });
});
