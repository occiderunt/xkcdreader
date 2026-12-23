import {
  CircleAlert,
  RotateCw,
  SearchX,
  Sparkles,
  WifiOff,
} from "lucide-react";
import type { ReaderError } from "../lib/api";
import type { RequestTarget } from "../types";

interface LoadingSkeletonProps {
  target: RequestTarget | null;
}

export function LoadingSkeleton({ target }: LoadingSkeletonProps) {
  const message =
    target?.mode === "specific"
      ? `Looking up issue #${target.num} on xkcd.com…`
      : "Fetching the latest comic from xkcd.com…";

  return (
    <div
      className="comic-card comic-card--skeleton"
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <div className="comic-head">
        <div className="comic-heading">
          <div className="skeleton-row">
            <span className="skeleton-pill shimmer" />
            <span className="skeleton-pill skeleton-pill--short shimmer" />
          </div>
          <div className="skeleton-title shimmer" />
          <div className="skeleton-sub shimmer" />
        </div>
        <span className="skeleton-save shimmer" />
      </div>

      <div className="comic-frame comic-frame--skeleton">
        <span className="orbit-loader orbit-loader--large" aria-hidden="true" />
        <p className="skeleton-message">{message}</p>
      </div>

      <div className="skeleton-note">
        <span className="skeleton-pill skeleton-pill--short shimmer" />
        <span className="skeleton-line shimmer" />
        <span className="skeleton-line skeleton-line--medium shimmer" />
      </div>
    </div>
  );
}

function describeError(error: ReaderError): {
  eyebrow: string;
  title: string;
  icon: typeof CircleAlert;
} {
  switch (error.kind) {
    case "notFound":
      return {
        eyebrow: "Missing issue",
        title: "That comic isn't in the archive.",
        icon: SearchX,
      };
    case "network":
      return {
        eyebrow: "Connection hiccup",
        title: "We couldn't reach xkcd.com.",
        icon: WifiOff,
      };
    case "invalid":
      return {
        eyebrow: "Check that number",
        title: "That comic number looks off.",
        icon: CircleAlert,
      };
    case "server":
      return {
        eyebrow: "xkcd.com hiccup",
        title: "xkcd.com didn't answer properly.",
        icon: CircleAlert,
      };
    default:
      return {
        eyebrow: "Well, that didn't work",
        title: "Something went sideways.",
        icon: CircleAlert,
      };
  }
}

interface ErrorStateProps {
  error: ReaderError;
  onRetry: () => void;
  onGoLatest: (() => void) | null;
}

export function ErrorState({ error, onRetry, onGoLatest }: ErrorStateProps) {
  const { eyebrow, title, icon: Icon } = describeError(error);

  return (
    <section className="state-card" role="alert" aria-labelledby="state-title">
      <span className="state-icon" aria-hidden="true">
        <Icon size={32} strokeWidth={1.9} />
      </span>
      <span className="eyebrow">{eyebrow}</span>
      <h1 id="state-title" className="state-title">
        {title}
      </h1>
      <p className="state-message">{error.message}</p>
      <div className="state-actions">
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          <RotateCw size={16} aria-hidden="true" />
          Try again
        </button>
        {onGoLatest ? (
          <button type="button" className="btn btn--ghost" onClick={onGoLatest}>
            <Sparkles size={16} aria-hidden="true" />
            Go to latest
          </button>
        ) : null}
      </div>
      <p className="state-footnote">
        Tip: press <kbd>R</kbd> for a random comic or <kbd>L</kbd> for the
        latest one.
      </p>
    </section>
  );
}
