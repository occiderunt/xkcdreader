export interface Comic {
  num: number;
  title: string;
  safe_title: string;
  img: string;
  alt: string;
  year: string;
  month: string;
  day: string;
  news: string;
  link: string;
  transcript: string;
}

export interface BookmarkEntry {
  num: number;
  title: string;
  savedAt: number;
}

export interface HistoryEntry {
  num: number;
  title: string;
  viewedAt: number;
}

export type LibraryTab = "saved" | "recent";

export type LoadStatus = "loading" | "ready" | "error";

export type ImageStatus = "idle" | "loading" | "ready" | "error";

export type ReaderErrorKind = "notFound" | "network" | "server" | "invalid" | "unknown";

export type RequestTarget =
  | { mode: "latest" }
  | { mode: "specific"; num: number };

export type ToastTone = "success" | "info" | "error";

export interface ToastMessage {
  id: number;
  message: string;
  tone: ToastTone;
}
