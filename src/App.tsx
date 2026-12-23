import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  CheckCircle2,
  CircleAlert,
  ExternalLink,
  Info,
  Lightbulb,
  Menu,
  Shuffle,
} from "lucide-react";
import { ComicCard } from "./components/ComicCard";
import { Lightbox } from "./components/Lightbox";
import { Pager } from "./components/Pager";
import { Sidebar } from "./components/Sidebar";
import { ErrorState, LoadingSkeleton } from "./components/States";
import { useStoredList } from "./hooks/useStoredList";
import {
  fetchComicById,
  fetchComicImage,
  fetchLatestComic,
  getCachedImage,
  isTauriRuntime,
  toReaderError,
  type ReaderError,
} from "./lib/api";
import {
  explainXkcdUrl,
  formatIssueNumber,
  formatShortDate,
  pickRandomIssue,
  stepIssue,
  xkcdPermalink,
} from "./lib/format";
import type {
  BookmarkEntry,
  Comic,
  HistoryEntry,
  ImageStatus,
  LibraryTab,
  LoadStatus,
  RequestTarget,
  ToastMessage,
  ToastTone,
} from "./types";

const BOOKMARKS_KEY = "xkcd-reader:bookmarks";
const HISTORY_KEY = "xkcd-reader:history";
const HISTORY_LIMIT = 30;

function resolveTargetLabel(target: RequestTarget | null): string {
  if (!target) {
    return "Loading";
  }
  return target.mode === "latest"
    ? "Latest issue"
    : `Issue ${formatIssueNumber(target.num)}`;
}

export default function App() {
  const [comic, setComic] = useState<Comic | null>(null);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState<ReaderError | null>(null);
  const [latestNum, setLatestNum] = useState<number | null>(null);
  const [requested, setRequested] = useState<RequestTarget | null>({
    mode: "latest",
  });

  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [imageStatus, setImageStatus] = useState<ImageStatus>("idle");
  const [imageError, setImageError] = useState<string | null>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [libraryTab, setLibraryTab] = useState<LibraryTab>("saved");

  const [bookmarks, setBookmarks] = useStoredList<BookmarkEntry>(BOOKMARKS_KEY);
  const [history, setHistory] = useStoredList<HistoryEntry>(HISTORY_KEY);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const requestSeq = useRef(0);
  const currentNumRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastIdRef = useRef(0);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "success") => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastIdRef.current += 1;
      setToast({ id: toastIdRef.current, message, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 2800);
    },
    [],
  );

  useEffect(
    () => () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    },
    [],
  );

  const failRequest = useCallback((caught: unknown, requestId: number) => {
    if (requestId !== requestSeq.current) {
      return;
    }
    setError(toReaderError(caught));
    setStatus("error");
    setImageSrc(null);
    setImageStatus("idle");
    setImageError(null);
    setLightboxOpen(false);
  }, []);

  /**
   * Show metadata immediately, record it in history, then load the drawing in
   * the background. Stale responses are ignored using the request sequence.
   */
  const applyComic = useCallback(
    async (nextComic: Comic, requestId: number) => {
      if (requestId !== requestSeq.current) {
        return;
      }

      currentNumRef.current = nextComic.num;
      setComic(nextComic);
      setStatus("ready");
      setError(null);
      setImageError(null);
      setHistory((previous) =>
        [
          { num: nextComic.num, title: nextComic.title, viewedAt: Date.now() },
          ...previous.filter((item) => item.num !== nextComic.num),
        ].slice(0, HISTORY_LIMIT),
      );

      const cachedImage = getCachedImage(nextComic.img);
      if (cachedImage) {
        setImageSrc(cachedImage);
        setImageStatus("ready");
        return;
      }

      setImageSrc(null);
      setImageStatus("loading");

      try {
        const dataUrl = await fetchComicImage(nextComic.img);
        if (requestId !== requestSeq.current) {
          return;
        }
        setImageSrc(dataUrl);
        setImageStatus("ready");
      } catch (caught) {
        if (requestId !== requestSeq.current) {
          return;
        }
        setImageStatus("error");
        setImageError(toReaderError(caught).message);
      }
    },
    [setHistory],
  );

  /** Latest comic: https://xkcd.com/info.0.json */
  const loadLatest = useCallback(
    async (announce = false) => {
      const requestId = ++requestSeq.current;
      const wasViewing = currentNumRef.current;

      setRequested({ mode: "latest" });
      setStatus("loading");
      setError(null);
      setImageSrc(null);
      setImageStatus("idle");
      setImageError(null);
      setLightboxOpen(false);
      setSidebarOpen(false);

      try {
        const result = await fetchLatestComic();
        if (requestId !== requestSeq.current) {
          return;
        }

        setLatestNum(result.num);
        void applyComic(result, requestId);

        if (announce && wasViewing === result.num) {
          showToast(
            `You're all caught up — issue ${formatIssueNumber(result.num)} is the latest comic.`,
            "info",
          );
        }
      } catch (caught) {
        failRequest(caught, requestId);
      }
    },
    [applyComic, failRequest, showToast],
  );

  /** Specific comic: https://xkcd.com/<comic_id>/info.0.json */
  const loadComicById = useCallback(
    async (id: number) => {
      const requestId = ++requestSeq.current;

      setRequested({ mode: "specific", num: id });
      setStatus("loading");
      setError(null);
      setImageSrc(null);
      setImageStatus("idle");
      setImageError(null);
      setLightboxOpen(false);
      setSidebarOpen(false);

      try {
        const result = await fetchComicById(id);
        if (requestId !== requestSeq.current) {
          return;
        }
        void applyComic(result, requestId);
      } catch (caught) {
        failRequest(caught, requestId);
      }
    },
    [applyComic, failRequest],
  );

  useEffect(() => {
    void loadLatest();
  }, [loadLatest]);

  const handleLatest = useCallback(() => {
    void loadLatest(true);
  }, [loadLatest]);

  const handleRandom = useCallback(() => {
    if (latestNum === null) {
      return;
    }
    const pick = pickRandomIssue(latestNum, currentNumRef.current);
    void loadComicById(pick);
  }, [latestNum, loadComicById]);

  const retryRequest = useCallback(() => {
    if (requested?.mode === "specific") {
      void loadComicById(requested.num);
    } else {
      void loadLatest(false);
    }
  }, [loadComicById, loadLatest, requested]);

  const retryImage = useCallback(async () => {
    if (!comic) {
      return;
    }

    const requestId = ++requestSeq.current;
    setImageError(null);
    setImageStatus("loading");

    try {
      const dataUrl = await fetchComicImage(comic.img);
      if (requestId !== requestSeq.current) {
        return;
      }
      setImageSrc(dataUrl);
      setImageStatus("ready");
    } catch (caught) {
      if (requestId !== requestSeq.current) {
        return;
      }
      setImageStatus("error");
      setImageError(toReaderError(caught).message);
    }
  }, [comic]);

  const openExternal = useCallback(
    async (rawUrl: string) => {
      let safeUrl: string;

      try {
        const parsed = new URL(rawUrl);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          throw new Error("Unsupported link protocol");
        }
        safeUrl = parsed.toString();
      } catch {
        showToast("That link doesn't look safe to open.", "error");
        return;
      }

      try {
        if (isTauriRuntime) {
          await openUrl(safeUrl);
        } else {
          window.open(safeUrl, "_blank", "noopener,noreferrer");
        }
      } catch {
        showToast("Couldn't open that link in your browser.", "error");
      }
    },
    [showToast],
  );

  const handleOpenExternal = useCallback(
    (url: string) => {
      void openExternal(url);
    },
    [openExternal],
  );

  const handleOpenOnXkcd = useCallback(() => {
    if (comic) {
      void openExternal(xkcdPermalink(comic.num));
    }
  }, [comic, openExternal]);

  const handleExplain = useCallback(() => {
    if (comic) {
      void openExternal(explainXkcdUrl(comic.num));
    }
  }, [comic, openExternal]);

  const isSaved = comic
    ? bookmarks.some((item) => item.num === comic.num)
    : false;

  const toggleBookmark = useCallback(() => {
    if (!comic) {
      return;
    }

    const { num, title } = comic;
    if (bookmarks.some((item) => item.num === num)) {
      setBookmarks((previous) =>
        previous.filter((item) => item.num !== num),
      );
      showToast(`Removed ${formatIssueNumber(num)} from your library.`, "info");
    } else {
      setBookmarks((previous) => [
        { num, title, savedAt: Date.now() },
        ...previous.filter((item) => item.num !== num),
      ]);
      showToast(`Saved ${formatIssueNumber(num)} to your library.`);
    }
  }, [bookmarks, comic, setBookmarks, showToast]);

  const removeBookmark = useCallback(
    (num: number) => {
      setBookmarks((previous) => previous.filter((item) => item.num !== num));
      showToast(`Removed ${formatIssueNumber(num)} from your library.`, "info");
    },
    [setBookmarks, showToast],
  );

  const clearHistory = useCallback(() => {
    setHistory([]);
    showToast("Reading history cleared.", "info");
  }, [setHistory, showToast]);

  const openLightbox = useCallback(() => {
    if (imageStatus === "ready" && imageSrc) {
      setSidebarOpen(false);
      setLightboxOpen(true);
    }
  }, [imageSrc, imageStatus]);

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
  }, []);

  const pagerComic = status === "ready" ? comic : null;
  const previousNum = useMemo(
    () => (pagerComic ? stepIssue(pagerComic.num, -1, latestNum) : null),
    [pagerComic, latestNum],
  );
  const nextNum = useMemo(
    () => (pagerComic ? stepIssue(pagerComic.num, 1, latestNum) : null),
    [pagerComic, latestNum],
  );

  const goToPrevious = useCallback(() => {
    if (previousNum !== null) {
      void loadComicById(previousNum);
    }
  }, [loadComicById, previousNum]);

  const goToNext = useCallback(() => {
    if (nextNum !== null) {
      void loadComicById(nextNum);
    }
  }, [loadComicById, nextNum]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }

      if (lightboxOpen) {
        return;
      }

      const key = event.key.toLowerCase();

      if (key === "escape" && sidebarOpen) {
        setSidebarOpen(false);
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (status === "loading") {
        return;
      }

      if (event.key === "ArrowLeft") {
        if (status === "ready" && previousNum !== null) {
          event.preventDefault();
          goToPrevious();
        }
      } else if (event.key === "ArrowRight") {
        if (status === "ready" && nextNum !== null) {
          event.preventDefault();
          goToNext();
        }
      } else if (key === "r") {
        // Random and latest also work from the error screen as an escape hatch.
        if (latestNum !== null) {
          event.preventDefault();
          handleRandom();
        }
      } else if (key === "l") {
        event.preventDefault();
        handleLatest();
      } else if (status === "ready" && key === "b") {
        event.preventDefault();
        toggleBookmark();
      } else if (status === "ready" && key === "e") {
        event.preventDefault();
        handleExplain();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    goToNext,
    goToPrevious,
    handleExplain,
    handleLatest,
    handleRandom,
    latestNum,
    lightboxOpen,
    nextNum,
    previousNum,
    sidebarOpen,
    status,
    toggleBookmark,
  ]);

  const isLatest =
    status === "ready" &&
    comic !== null &&
    latestNum !== null &&
    comic.num === latestNum;

  let crumbLabel: string;
  if (status === "ready" && comic) {
    crumbLabel = `Issue ${formatIssueNumber(comic.num)}`;
  } else {
    crumbLabel = resolveTargetLabel(requested);
  }

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  return (
    <div className="app">
      <Sidebar
        open={sidebarOpen}
        onClose={closeSidebar}
        status={status}
        requested={requested}
        currentNum={status === "ready" && comic ? comic.num : null}
        latestNum={latestNum}
        bookmarks={bookmarks}
        history={history}
        libraryTab={libraryTab}
        onLibraryTabChange={setLibraryTab}
        onLatest={handleLatest}
        onRandom={handleRandom}
        onOpenComic={(num) => void loadComicById(num)}
        onRemoveBookmark={removeBookmark}
        onClearHistory={clearHistory}
        onOpenExternal={handleOpenExternal}
      />

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              aria-controls="reader-sidebar"
              aria-expanded={sidebarOpen}
            >
              <Menu size={19} />
            </button>

            <div className="topbar-crumb" aria-live="polite">
              <span className="eyebrow">Now reading</span>
              <span className="crumb-dot" aria-hidden="true" />
              <span className="crumb-main">{crumbLabel}</span>
              {status === "ready" && comic ? (
                <>
                  <span className="crumb-dot" aria-hidden="true" />
                  <span className="crumb-date">{formatShortDate(comic)}</span>
                </>
              ) : null}
              {isLatest ? <span className="topbar-latest">Latest</span> : null}
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="icon-button"
              onClick={handleRandom}
              disabled={latestNum === null || status === "loading"}
              aria-label="Random comic"
              title="Random comic (R)"
            >
              <Shuffle size={17} />
            </button>
            <span className="topbar-divider" aria-hidden="true" />
            <button
              type="button"
              className="top-button"
              onClick={handleExplain}
              disabled={status !== "ready" || !comic}
              title="Open Explain xkcd in your browser (E)"
            >
              <Lightbulb size={16} aria-hidden="true" />
              <span>Explain</span>
            </button>
            <button
              type="button"
              className="top-button"
              onClick={handleOpenOnXkcd}
              disabled={status !== "ready" || !comic}
              title="Open this comic on xkcd.com"
            >
              <ExternalLink size={16} aria-hidden="true" />
              <span>xkcd.com</span>
            </button>
          </div>
        </header>

        <main className="stage" id="main-content">
          <div className="stage-inner">
            {status === "loading" ? (
              <LoadingSkeleton target={requested} />
            ) : status === "error" && error ? (
              <ErrorState
                error={error}
                onRetry={retryRequest}
                onGoLatest={
                  requested?.mode === "specific" ? handleLatest : null
                }
              />
            ) : comic ? (
              <ComicCard
                key={`${comic.num}-${comic.img}`}
                comic={comic}
                latestNum={latestNum}
                imageSrc={imageSrc}
                imageStatus={imageStatus}
                imageError={imageError}
                isSaved={isSaved}
                onToggleSave={toggleBookmark}
                onRetryImage={() => void retryImage()}
                onOpenLightbox={openLightbox}
                onOpenExternal={handleOpenExternal}
              />
            ) : null}
          </div>
        </main>

        <Pager
          comic={pagerComic}
          latestNum={latestNum}
          busy={status === "loading"}
          previousNum={previousNum}
          nextNum={nextNum}
          onPrevious={goToPrevious}
          onNext={goToNext}
          onLatest={handleLatest}
        />
      </div>

      {lightboxOpen && comic && imageSrc ? (
        <Lightbox
          comic={comic}
          imageSrc={imageSrc}
          onClose={closeLightbox}
        />
      ) : null}

      {toast ? (
        <div
          key={toast.id}
          className={`toast toast--${toast.tone}`}
          role="status"
          aria-live="polite"
        >
          <span className="toast-icon" aria-hidden="true">
            {toast.tone === "success" ? (
              <CheckCircle2 size={17} />
            ) : toast.tone === "error" ? (
              <CircleAlert size={17} />
            ) : (
              <Info size={17} />
            )}
          </span>
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
