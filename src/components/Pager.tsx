import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import type { Comic } from "../types";

interface PagerProps {
  comic: Comic | null;
  latestNum: number | null;
  busy: boolean;
  previousNum: number | null;
  nextNum: number | null;
  onPrevious: () => void;
  onNext: () => void;
  onLatest: () => void;
}

export function Pager({
  comic,
  latestNum,
  busy,
  previousNum,
  nextNum,
  onPrevious,
  onNext,
  onLatest,
}: PagerProps) {
  const isLatest =
    comic !== null && latestNum !== null && comic.num === latestNum;

  const previousLabel =
    previousNum !== null
      ? `Issue #${previousNum}`
      : comic
        ? "Start of the archive"
        : "Previous";

  const nextLabel =
    nextNum !== null
      ? `Issue #${nextNum}`
      : comic && latestNum !== null && comic.num >= latestNum
        ? "You're all caught up"
        : "Next";

  return (
    <footer className="pager" aria-label="Comic navigation">
      <button
        type="button"
        className="pager-button pager-button--prev"
        onClick={onPrevious}
        disabled={busy || previousNum === null}
        aria-label={
          previousNum !== null
            ? `Previous comic, issue ${previousNum}`
            : "No previous comic"
        }
      >
        <span className="pager-arrow pager-arrow--sky" aria-hidden="true">
          <ArrowLeft size={19} strokeWidth={2.4} />
        </span>
        <span className="pager-copy">
          <small>Previous</small>
          <strong>{previousLabel}</strong>
        </span>
      </button>

      <div className="pager-center">
        {busy ? (
          <span className="pager-status" role="status">
            <span className="mini-spinner" aria-hidden="true" />
            Fetching comic…
          </span>
        ) : (
          <>
            {comic && !isLatest ? (
              <button type="button" className="back-latest" onClick={onLatest}>
                <Sparkles size={14} aria-hidden="true" />
                Back to latest
              </button>
            ) : null}
            <div className="shortcut-hints" aria-label="Keyboard shortcuts">
              <span>
                <kbd>←</kbd>
                <kbd>→</kbd> browse
              </span>
              <span>
                <kbd>R</kbd> random
              </span>
              <span>
                <kbd>B</kbd> save
              </span>
            </div>
          </>
        )}
      </div>

      <button
        type="button"
        className="pager-button pager-button--next"
        onClick={onNext}
        disabled={busy || nextNum === null}
        aria-label={
          nextNum !== null
            ? `Next comic, issue ${nextNum}`
            : isLatest
              ? "You're reading the latest comic"
              : "No next comic"
        }
      >
        <span className="pager-copy pager-copy--right">
          <small>Next</small>
          <strong>{nextLabel}</strong>
        </span>
        <span className="pager-arrow pager-arrow--apricot" aria-hidden="true">
          <ArrowRight size={19} strokeWidth={2.4} />
        </span>
      </button>
    </footer>
  );
}
