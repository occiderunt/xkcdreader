import type { Comic } from "../types";

type DateFields = Pick<Comic, "day" | "month" | "year">;

function parseComicDate(comic: DateFields): Date | null {
  const year = Number(comic.year);
  const month = Number(comic.month);
  const day = Number(comic.day);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

export function formatLongDate(comic: DateFields): string {
  const date = parseComicDate(comic);
  if (!date) {
    return "Date unknown";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function formatShortDate(comic: DateFields): string {
  const date = parseComicDate(comic);
  if (!date) {
    return "";
  }
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function xkcdPermalink(num: number): string {
  return `https://xkcd.com/${num}/`;
}

export function explainXkcdUrl(num: number): string {
  return `https://www.explainxkcd.com/wiki/index.php/${num}`;
}

/** Turn the API's optional `link` field into an absolute http(s) URL. */
export function resolveComicLink(link: string): string | null {
  const trimmed = link.trim();
  if (!trimmed) {
    return null;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith("//")) {
    return `https:${trimmed}`;
  }
  return `https://xkcd.com/${trimmed.replace(/^\/+/, "")}`;
}

export function formatIssueNumber(num: number): string {
  return `#${num}`;
}

/** Previous/next issue, skipping xkcd's permanently missing #404. */
export function stepIssue(
  current: number,
  direction: 1 | -1,
  latestNum: number | null,
): number | null {
  let candidate = current + direction;

  if (candidate < 1) {
    return null;
  }
  if (direction === 1 && latestNum !== null && candidate > latestNum) {
    return null;
  }

  if (candidate === 404) {
    candidate += direction;
    if (candidate < 1) {
      return null;
    }
    if (direction === 1 && latestNum !== null && candidate > latestNum) {
      return null;
    }
  }

  return candidate;
}

/** Pick a random published issue, avoiding #404 and the comic already on screen. */
export function pickRandomIssue(
  latestNum: number,
  currentNum: number | null,
  random: () => number = Math.random,
): number {
  if (latestNum <= 1) {
    return 1;
  }

  let pick = 1;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    pick = Math.floor(random() * latestNum) + 1;
    if (pick !== 404 && pick !== currentNum) {
      return pick;
    }
  }

  // Deterministic fallback for tiny or unlucky random sequences.
  for (let candidate = 1; candidate <= latestNum; candidate += 1) {
    if (candidate !== 404 && candidate !== currentNum) {
      return candidate;
    }
  }

  return 1;
}
