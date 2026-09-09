import type { ContentMessage, FieldContext, InsertMode } from "./types";

type EditableElement = HTMLInputElement | HTMLTextAreaElement | HTMLElement;

let lastEditable: EditableElement | null = null;
let lastRange: Range | null = null;

function isEditable(element: EventTarget): element is EditableElement {
  if (!(element instanceof HTMLElement)) return false;
  if (element instanceof HTMLInputElement) {
    const excluded = new Set(["button", "checkbox", "color", "file", "hidden", "image", "radio", "range", "reset", "submit"]);
    return !element.disabled && !element.readOnly && !excluded.has(element.type);
  }
  if (element instanceof HTMLTextAreaElement) return !element.disabled && !element.readOnly;
  return element.isContentEditable;
}

function selectionBelongsTo(target: HTMLElement, range: Range): boolean {
  const container = range.commonAncestorContainer;
  const node = container.nodeType === Node.TEXT_NODE ? container.parentElement : container;
  return node instanceof Node && (node === target || target.contains(node));
}

document.addEventListener(
  "contextmenu",
  (event) => {
    let target = event.composedPath().find(isEditable) ?? null;
    if (target && !(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) {
      while (target.parentElement?.isContentEditable) target = target.parentElement;
    }
    lastEditable = target;
    lastRange = null;

    if (target && !(target instanceof HTMLInputElement) && !(target instanceof HTMLTextAreaElement)) {
      const selection = document.getSelection();
      if (selection?.rangeCount) {
        const range = selection.getRangeAt(0);
        if (selectionBelongsTo(target, range)) lastRange = range.cloneRange();
      }
    }
  },
  true
);

function describeField(): FieldContext | undefined {
  const target = lastEditable;
  if (!target || !target.isConnected) return undefined;

  const labels = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
    ? Array.from(target.labels ?? []).map((label) => label.textContent ?? "")
    : [];
  const labelledBy = target.getAttribute("aria-labelledby")
    ?.split(/\s+/)
    .map((id) => document.getElementById(id)?.textContent ?? "") ?? [];
  const clues = [
    target.id,
    target.getAttribute("name"),
    target.getAttribute("placeholder"),
    target.getAttribute("aria-label"),
    ...labels,
    ...labelledBy
  ]
    .filter(Boolean)
    .join(" ");

  return {
    type: target instanceof HTMLInputElement
      ? target.type
      : target instanceof HTMLTextAreaElement
        ? "textarea"
        : "contenteditable",
    autocomplete: target.getAttribute("autocomplete") ?? "",
    clues
  };
}

function dispatchInputEvents(target: HTMLElement, value: string, mode: InsertMode): boolean {
  const beforeInput = new InputEvent("beforeinput", {
    bubbles: true,
    cancelable: true,
    composed: true,
    data: value,
    inputType: mode === "replace" ? "insertReplacementText" : "insertText"
  });
  return target.dispatchEvent(beforeInput);
}

function insertIntoFormControl(
  target: HTMLInputElement | HTMLTextAreaElement,
  value: string,
  mode: InsertMode
): boolean {
  const oldValue = target.value;
  let nextValue = value;
  let caret = value.length;

  if (mode === "cursor") {
    try {
      const start = target.selectionStart ?? oldValue.length;
      const end = target.selectionEnd ?? start;
      nextValue = `${oldValue.slice(0, start)}${value}${oldValue.slice(end)}`;
      caret = start + value.length;
    } catch {
      nextValue = value;
    }
  }

  if (!dispatchInputEvents(target, value, mode)) return false;

  const prototype = target instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (setter) setter.call(target, nextValue);
  else target.value = nextValue;

  target.focus({ preventScroll: true });
  try {
    target.setSelectionRange(caret, caret);
  } catch {
    // Some specialized input types do not expose text selection.
  }
  target.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    composed: true,
    data: value,
    inputType: mode === "replace" ? "insertReplacementText" : "insertText"
  }));
  target.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function insertIntoContentEditable(target: HTMLElement, value: string, mode: InsertMode): boolean {
  target.focus({ preventScroll: true });
  const selection = document.getSelection();
  if (!selection) return false;

  let range: Range;
  if (mode === "cursor" && lastRange && selectionBelongsTo(target, lastRange)) {
    range = lastRange.cloneRange();
  } else {
    range = document.createRange();
    range.selectNodeContents(target);
    if (mode === "cursor") range.collapse(false);
  }

  selection.removeAllRanges();
  selection.addRange(range);
  if (!dispatchInputEvents(target, value, mode)) return false;

  range.deleteContents();
  const text = document.createTextNode(value);
  range.insertNode(text);
  range.setStartAfter(text);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  target.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    composed: true,
    data: value,
    inputType: mode === "replace" ? "insertReplacementText" : "insertText"
  }));
  target.dispatchEvent(new Event("change", { bubbles: true }));
  lastRange = range.cloneRange();
  return true;
}

function showToast(label: string): void {
  document.getElementById("faker-fill-toast-host")?.remove();
  const host = document.createElement("div");
  host.id = "faker-fill-toast-host";
  host.style.cssText = "all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647;pointer-events:none";
  const shadow = host.attachShadow({ mode: "closed" });
  const toast = document.createElement("div");
  toast.setAttribute("role", "status");
  toast.textContent = `✓ ${label} вставлено`;
  toast.style.cssText = [
    "font:600 13px/1.35 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif",
    "color:#f8fafc",
    "background:#111827",
    "border:1px solid rgba(255,255,255,.12)",
    "border-radius:10px",
    "box-shadow:0 12px 32px rgba(15,23,42,.28)",
    "padding:10px 14px",
    "opacity:0",
    "transform:translateY(8px)",
    "transition:opacity .16s ease,transform .16s ease"
  ].join(";");
  shadow.append(toast);
  document.documentElement.append(host);
  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
  });
  window.setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    window.setTimeout(() => host.remove(), 180);
  }, 1800);
}

chrome.runtime.onMessage.addListener((message: ContentMessage, _sender, sendResponse) => {
  if (message.type === "get-field-context") {
    sendResponse(describeField());
    return;
  }

  const target = lastEditable;
  if (!target || !target.isConnected) {
    sendResponse({ inserted: false });
    return;
  }

  const inserted = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
    ? insertIntoFormControl(target, message.value, message.mode)
    : insertIntoContentEditable(target, message.value, message.mode);

  if (inserted && message.showToast) showToast(message.label);
  sendResponse({ inserted });
});
