import { invoke } from "@tauri-apps/api/core";
import type { Comic, ReaderErrorKind } from "../types";

/**
 * Inside Tauri, all requests go through Rust commands so xkcd's JSON endpoints
 * work without CORS and comic images can be loaded and cached as data URLs.
 * The browser fallback below is only used by `npm run dev` in a regular browser,
 * where Vite proxies /xkcd-api to https://xkcd.com.
 */
export const isTauriRuntime =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const ERROR_KINDS: ReaderErrorKind[] = [
  "notFound",
  "network",
  "server",
  "invalid",
  "unknown",
];

export class ReaderError extends Error {
  kind: ReaderErrorKind;

  constructor(kind: ReaderErrorKind, message: string) {
    super(message);
    this.name = "ReaderError";
    this.kind = kind;
  }
}

export function toReaderError(error: unknown): ReaderError {
  if (error instanceof ReaderError) {
    return error;
  }

  if (typeof error === "object" && error !== null) {
    const candidate = error as { kind?: unknown; message?: unknown };
    const kind = ERROR_KINDS.includes(candidate.kind as ReaderErrorKind)
      ? (candidate.kind as ReaderErrorKind)
      : "unknown";
    const message =
      typeof candidate.message === "string" && candidate.message.trim()
        ? candidate.message
        : "Something unexpected went wrong. Please try again.";
    return new ReaderError(kind, message);
  }

  if (typeof error === "string" && error.trim()) {
    return new ReaderError("unknown", error);
  }

  return new ReaderError(
    "unknown",
    "Something unexpected went wrong. Please try again.",
  );
}

function textField(source: Record<string, unknown>, key: string): string {
  const value = source[key];
  return typeof value === "string" ? value : "";
}

function normalizeImageAddress(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("//")) {
    return `https:${trimmed}`;
  }
  if (trimmed.startsWith("/")) {
    return `https://xkcd.com${trimmed}`;
  }
  return trimmed;
}

function normalizeComic(raw: unknown): Comic {
  if (typeof raw !== "object" || raw === null) {
    throw new ReaderError(
      "server",
      "xkcd.com sent a comic we couldn't read. Please try again.",
    );
  }

  const source = raw as Record<string, unknown>;
  const num = Number(source.num);
  const img = normalizeImageAddress(textField(source, "img"));
  const safeTitle = textField(source, "safe_title");
  const title =
    textField(source, "title").trim() || safeTitle.trim() || `Comic #${num}`;

  if (!Number.isInteger(num) || num < 1 || !img) {
    throw new ReaderError(
      "server",
      "xkcd.com sent an incomplete comic. Please try again.",
    );
  }

  return {
    num,
    title,
    safe_title: safeTitle,
    img,
    alt: textField(source, "alt"),
    year: textField(source, "year"),
    month: textField(source, "month"),
    day: textField(source, "day"),
    news: textField(source, "news"),
    link: textField(source, "link"),
    transcript: textField(source, "transcript"),
  };
}

function notFoundMessage(num?: number): string {
  if (num === 404) {
    return "Issue #404 is famously missing from xkcd. Try another comic number.";
  }
  if (num !== undefined) {
    return `Issue #${num} doesn't exist on xkcd.com yet. It may not have been published.`;
  }
  return "The latest comic couldn't be found on xkcd.com. Please try again.";
}

async function browserRequest(path: string, num?: number): Promise<Comic> {
  let response: Response;

  try {
    response = await fetch(`/xkcd-api${path}`, {
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new ReaderError(
      "network",
      "Check your internet connection and try again.",
    );
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new ReaderError("notFound", notFoundMessage(num));
    }
    throw new ReaderError(
      "server",
      `xkcd.com replied with an error (${response.status}). Please try again in a moment.`,
    );
  }

  let raw: unknown;
  try {
    raw = await response.json();
  } catch {
    throw new ReaderError(
      "server",
      "xkcd.com sent a comic we couldn't read. Please try again.",
    );
  }

  return normalizeComic(raw);
}

/** Latest comic: https://xkcd.com/info.0.json */
export async function fetchLatestComic(): Promise<Comic> {
  if (!isTauriRuntime) {
    return browserRequest("/info.0.json");
  }

  try {
    const raw = await invoke<unknown>("fetch_latest_comic");
    return normalizeComic(raw);
  } catch (error) {
    throw toReaderError(error);
  }
}

/** Specific comic: https://xkcd.com/<comic_id>/info.0.json */
export async function fetchComicById(id: number): Promise<Comic> {
  if (!Number.isInteger(id) || id < 1) {
    throw new ReaderError(
      "invalid",
      "Comic numbers start at #1. Pick a positive number.",
    );
  }

  if (!isTauriRuntime) {
    return browserRequest(`/${id}/info.0.json`, id);
  }

  try {
    const raw = await invoke<unknown>("fetch_comic", { id });
    return normalizeComic(raw);
  } catch (error) {
    throw toReaderError(error);
  }
}

const imageCache = new Map<string, string>();

export function getCachedImage(url: string): string | undefined {
  return imageCache.get(url);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("Image could not be encoded."));
    reader.onerror = () => reject(new Error("Image could not be read."));
    reader.readAsDataURL(blob);
  });
}

/**
 * Returns a data URL for the comic drawing. Tauri fetches through Rust and
 * validates that the image is hosted on xkcd.com; the browser fallback fetches
 * the public image directly.
 */
export async function fetchComicImage(url: string): Promise<string> {
  const cached = imageCache.get(url);
  if (cached) {
    return cached;
  }

  if (isTauriRuntime) {
    try {
      const dataUrl = await invoke<string>("fetch_image", { url });
      if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
        throw new ReaderError(
          "server",
          "xkcd.com didn't return a valid image for this comic.",
        );
      }
      imageCache.set(url, dataUrl);
      return dataUrl;
    } catch (error) {
      throw toReaderError(error);
    }
  }

  let response: Response;
  try {
    response = await fetch(url);
  } catch {
    throw new ReaderError(
      "network",
      "Couldn't download the comic drawing. Check your connection and try again.",
    );
  }

  if (!response.ok) {
    throw new ReaderError(
      "server",
      `The comic drawing couldn't be loaded (xkcd.com replied with ${response.status}).`,
    );
  }

  const blob = await response.blob();
  if (!blob.type.startsWith("image/")) {
    throw new ReaderError(
      "server",
      "xkcd.com didn't return a valid image for this comic.",
    );
  }

  try {
    const dataUrl = await blobToDataUrl(blob);
    imageCache.set(url, dataUrl);
    return dataUrl;
  } catch {
    throw new ReaderError(
      "server",
      "The comic drawing couldn't be prepared for viewing. Please try again.",
    );
  }
}
