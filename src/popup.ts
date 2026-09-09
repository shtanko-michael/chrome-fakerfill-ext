import type { InsertMode, Locale, Settings } from "./types";

const DEFAULT_SETTINGS: Settings = {
  locale: "ru",
  insertMode: "replace",
  showToast: true
};

function getElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Popup control not found: ${selector}`);
  return element;
}

const localeSelect = getElement<HTMLSelectElement>("#locale");
const insertModeSelect = getElement<HTMLSelectElement>("#insert-mode");
const toastCheckbox = getElement<HTMLInputElement>("#show-toast");
const status = getElement<HTMLElement>("#save-status");

let statusTimer: number | undefined;

async function loadSettings(): Promise<void> {
  const settings = (await chrome.storage.sync.get({ ...DEFAULT_SETTINGS })) as unknown as Settings;
  localeSelect.value = settings.locale;
  insertModeSelect.value = settings.insertMode;
  toastCheckbox.checked = settings.showToast;
}

async function saveSettings(): Promise<void> {
  const settings: Settings = {
    locale: localeSelect.value as Locale,
    insertMode: insertModeSelect.value as InsertMode,
    showToast: toastCheckbox.checked
  };
  await chrome.storage.sync.set(settings);
  status.textContent = "Сохранено";
  status.classList.add("visible");
  window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => status.classList.remove("visible"), 1400);
}

localeSelect.addEventListener("change", () => void saveSettings());
insertModeSelect.addEventListener("change", () => void saveSettings());
toastCheckbox.addEventListener("change", () => void saveSettings());

void loadSettings();
