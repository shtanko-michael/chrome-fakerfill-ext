export type Locale = "ru" | "en";
export type InsertMode = "replace" | "cursor";

export interface Settings {
  locale: Locale;
  insertMode: InsertMode;
  showToast: boolean;
}

export interface FieldContext {
  type: string;
  autocomplete: string;
  clues: string;
}

export interface InsertMessage {
  type: "insert-generated-value";
  value: string;
  mode: InsertMode;
  showToast: boolean;
  label: string;
}

export interface ContextRequestMessage {
  type: "get-field-context";
}

export type ContentMessage = InsertMessage | ContextRequestMessage;
