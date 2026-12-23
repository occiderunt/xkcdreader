import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Clock,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { BrandMark } from "./BrandMark";
import { formatIssueNumber } from "../lib/format";
import type {
  BookmarkEntry,
  HistoryEntry,
  LibraryTab,
  LoadStatus,
  RequestTarget,
} from "../types";

const SUGGESTED_ISSUE = 614;

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  status: LoadStatus;
  requested: RequestTarget | null;
  currentNum: number | null;
  latestNum: number | null;
  bookmarks: BookmarkEntry[];
  history: HistoryEntry[];
  libraryTab: LibraryTab;
  onLibraryTabChange: (tab: LibraryTab) => void;
  onLatest: () => void;
  onRandom: () => void;
  onOpenComic: (num: number) => void;
  onRemoveBookmark: (num: number) => void;
  onClearHistory: () => void;
  onOpenExternal: (url: string) => void;
}

interface LibraryRowProps {
  num: number;
  title: string;
  active: boolean;
  kind: LibraryTab;
  onOpen: () => void;
  onRemove?: () => void;
}

function LibraryRow({
  num,
  title,
  active,
  kind,
  onOpen,
  onRemove,
}: LibraryRowProps) {
  const issue = formatIssueNumber(num);

  return (
    <div className={`library-row${active ? " is-active" : ""}`}>
      <button
        type="button"
        className="library-open"
        onClick={onOpen}
        aria-label={`Open issue ${issue}: ${title}`}
        aria-current={active ? "page" : undefined}
      >
        <span className={`library-row-icon library-row-icon--${kind}`}>
          {kind === "saved" ? (
            <Bookmark size={13} fill="currentColor" strokeWidth={2.2} />
          ) : (
            <Clock size={14} strokeWidth={2.2} />
          )}
        </span>
        <span className="library-row-copy">
          <span className="library-row-num">{issue}</span>
          <span className="library-row-title">{title}</span>
        </span>
      </button>
      {onRemove ? (
        <button
          type="button"
          className="library-remove"
          onClick={onRemove}
          aria-label={`Remove issue ${issue} from saved comics`}
          title="Remove from saved"
        >
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
}

export function Sidebar({
  open,
  onClose,
  status,
  requested,
  currentNum,
  latestNum,
  bookmarks,
  history,
  libraryTab,
  onLibraryTabChange,
  onLatest,
  onRandom,
  onOpenComic,
  onRemoveBookmark,
  onClearHistory,
  onOpenExternal,
}: SidebarProps) {
  const [jumpValue, setJumpValue] = useState("");
  const [jumpError, setJumpError] = useState<string | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  // The sidebar is an off-canvas drawer below 980px. Move focus into it when
  // opened and hand focus back to the menu button when it closes.
  useEffect(() => {
    if (open) {
      closeButtonRef.current?.focus();
    } else if (wasOpenRef.current) {
      const active = document.activeElement;
      if (
        !active ||
        active === document.body ||
        (active instanceof HTMLElement && active.closest(".sidebar"))
      ) {
        document.querySelector<HTMLButtonElement>(".menu-button")?.focus();
      }
    }
    wasOpenRef.current = open;
  }, [open]);

  const latestActive = requested?.mode === "latest" && status !== "error";
  const latestBusy = status === "loading" && requested?.mode === "latest";

  function handleJumpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = jumpValue.trim().replace(/^#/, "");

    if (!raw) {
      setJumpError(`Type a comic number first — try ${SUGGESTED_ISSUE}.`);
      return;
    }

    if (!/^\d+$/.test(raw)) {
      setJumpError("Comic numbers only use digits, like 614.");
      return;
    }

    const num = Number(raw);
    if (!Number.isSafeInteger(num) || num < 1) {
      setJumpError("Comic numbers start at #1.");
      return;
    }

    if (num === 404) {
      setJumpError("#404 is famously missing from xkcd. Pick another number.");
      return;
    }

    if (latestNum !== null && num > latestNum) {
      setJumpError(`That's past the latest issue (${formatIssueNumber(latestNum)}).`);
      return;
    }

    setJumpError(null);
    setJumpValue("");
    onOpenComic(num);
    onClose();
  }

  function handleOpenComic(num: number) {
    onOpenComic(num);
    onClose();
  }

  function handleLatest() {
    onLatest();
    onClose();
  }

  function handleRandom() {
    onRandom();
    onClose();
  }

  const rangeHint =
    latestNum !== null
      ? `1 – ${latestNum.toLocaleString("en-US")} · Try ${SUGGESTED_ISSUE}`
      : `Any issue number · Try ${SUGGESTED_ISSUE}`;

  const visibleItems = libraryTab === "saved" ? bookmarks : history;

  return (
    <>
      <div
        className={`sidebar-scrim${open ? " is-open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        id="reader-sidebar"
        className={`sidebar${open ? " is-open" : ""}`}
        aria-label="Reader sidebar"
      >
        <div className="brand-row">
          <div className="brand">
            <BrandMark size={50} />
            <div className="brand-copy">
              <div className="brand-name">
                xkcd <span className="brand-pill">reader</span>
              </div>
              <p className="brand-tagline">Stick figures, served fresh.</p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="sidebar-close"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={19} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Quick actions">
          <button
            type="button"
            className={`nav-card${latestActive ? " is-active" : ""}`}
            onClick={handleLatest}
            disabled={latestBusy}
          >
            <span className="nav-card-icon nav-card-icon--sky">
              <Sparkles size={18} />
            </span>
            <span className="nav-card-copy">
              <strong>Latest comic</strong>
              <small>Straight from xkcd.com</small>
            </span>
            <ArrowUpRight className="nav-card-arrow" size={17} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="nav-card"
            onClick={handleRandom}
            disabled={latestNum === null}
            title="Random comic (R)"
          >
            <span className="nav-card-icon nav-card-icon--apricot">
              <Shuffle size={17} />
            </span>
            <span className="nav-card-copy">
              <strong>Surprise me</strong>
              <small>Jump to a random issue</small>
            </span>
            <ArrowUpRight className="nav-card-arrow" size={17} aria-hidden="true" />
          </button>
        </nav>

        <form className="jump-form" onSubmit={handleJumpSubmit} noValidate>
          <label className="section-label" htmlFor="jump-input">
            Jump to an issue
          </label>
          <div className={`jump-control${jumpError ? " has-error" : ""}`}>
            <span className="jump-hash" aria-hidden="true">
              #
            </span>
            <input
              id="jump-input"
              name="issue"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              placeholder={String(SUGGESTED_ISSUE)}
              value={jumpValue}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, "").slice(0, 6);
                setJumpValue(digits);
                if (jumpError) {
                  setJumpError(null);
                }
              }}
              aria-invalid={Boolean(jumpError)}
              aria-describedby="jump-help"
              maxLength={7}
            />
            <button
              type="submit"
              className="jump-submit"
              aria-label="Go to issue"
              title="Go to issue"
            >
              <ArrowRight size={18} />
            </button>
          </div>
          <p
            id="jump-help"
            className={`jump-help${jumpError ? " is-error" : ""}`}
            role={jumpError ? "alert" : undefined}
          >
            {jumpError ?? rangeHint}
          </p>
        </form>

        <section className="library" aria-label="Your library">
          <div className="library-head">
            <span className="section-label">Your library</span>
            <div
              className="library-tabs"
              role="tablist"
              aria-label="Library lists"
            >
              <button
                type="button"
                role="tab"
                id="tab-saved"
                aria-selected={libraryTab === "saved"}
                aria-controls="library-panel"
                className={`library-tab${libraryTab === "saved" ? " is-active" : ""}`}
                onClick={() => onLibraryTabChange("saved")}
              >
                Saved <span>{bookmarks.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                id="tab-recent"
                aria-selected={libraryTab === "recent"}
                aria-controls="library-panel"
                className={`library-tab${libraryTab === "recent" ? " is-active" : ""}`}
                onClick={() => onLibraryTabChange("recent")}
              >
                Recent <span>{history.length}</span>
              </button>
            </div>
          </div>

          <div
            className="library-panel"
            id="library-panel"
            role="tabpanel"
            aria-labelledby={`tab-${libraryTab}`}
          >
            {visibleItems.length === 0 ? (
              <div className="library-empty">
                <span className="library-empty-icon">
                  {libraryTab === "saved" ? (
                    <Bookmark size={18} />
                  ) : (
                    <Clock size={18} />
                  )}
                </span>
                <strong>
                  {libraryTab === "saved"
                    ? "Nothing saved yet"
                    : "No recent comics yet"}
                </strong>
                <p>
                  {libraryTab === "saved" ? (
                    <>
                      Tap <strong>Save</strong> on a comic to keep it here for
                      later.
                    </>
                  ) : (
                    "Comics you read will show up here."
                  )}
                </p>
              </div>
            ) : (
              <div className="library-list">
                {bookmarks.length > 0 && libraryTab === "saved"
                  ? bookmarks.map((item) => (
                      <LibraryRow
                        key={item.num}
                        num={item.num}
                        title={item.title}
                        active={currentNum === item.num}
                        kind="saved"
                        onOpen={() => handleOpenComic(item.num)}
                        onRemove={() => onRemoveBookmark(item.num)}
                      />
                    ))
                  : null}
                {history.length > 0 && libraryTab === "recent"
                  ? history.map((item) => (
                      <LibraryRow
                        key={item.num}
                        num={item.num}
                        title={item.title}
                        active={currentNum === item.num}
                        kind="recent"
                        onOpen={() => handleOpenComic(item.num)}
                      />
                    ))
                  : null}
              </div>
            )}
          </div>

          {libraryTab === "recent" && history.length > 0 ? (
            <button
              type="button"
              className="clear-history"
              onClick={onClearHistory}
            >
              <Trash2 size={13} aria-hidden="true" />
              Clear reading history
            </button>
          ) : null}
        </section>

        <div className="sidebar-foot">
          <p className="sidebar-credit">
            Comics from{" "}
            <button
              type="button"
              className="inline-link"
              onClick={() => onOpenExternal("https://xkcd.com/")}
            >
              xkcd.com
            </button>
          </p>
          <p className="sidebar-credit sidebar-credit--muted">
            Unofficial reader · comics by Randall Munroe
          </p>
        </div>
      </aside>
    </>
  );
}
