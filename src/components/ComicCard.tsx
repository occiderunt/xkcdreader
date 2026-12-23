import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  ImageOff,
  Lightbulb,
  Link2,
  Maximize2,
  Megaphone,
  Quote,
  RotateCw,
} from "lucide-react";
import {
  explainXkcdUrl,
  formatLongDate,
  resolveComicLink,
  xkcdPermalink,
} from "../lib/format";
import type { Comic, ImageStatus } from "../types";

interface ComicCardProps {
  comic: Comic;
  latestNum: number | null;
  imageSrc: string | null;
  imageStatus: ImageStatus;
  imageError: string | null;
  isSaved: boolean;
  onToggleSave: () => void;
  onRetryImage: () => void;
  onOpenLightbox: () => void;
  onOpenExternal: (url: string) => void;
}

export function ComicCard({
  comic,
  latestNum,
  imageSrc,
  imageStatus,
  imageError,
  isSaved,
  onToggleSave,
  onRetryImage,
  onOpenLightbox,
  onOpenExternal,
}: ComicCardProps) {
  const isLatest = latestNum !== null && comic.num === latestNum;
  const showImage = imageStatus === "ready" && imageSrc !== null;
  const dateLabel = formatLongDate(comic);
  const relatedLink = resolveComicLink(comic.link);
  const issueLabel = `#${comic.num}`;

  return (
    <article className="comic-card" aria-labelledby="comic-title">
      <header className="comic-head">
        <div className="comic-heading">
          <div className="comic-kicker">
            <span className="issue-chip">No. {comic.num}</span>
            <span className="kicker-sep" aria-hidden="true" />
            <span className="comic-date">{dateLabel}</span>
            {isLatest ? (
              <span className="latest-badge">
                <span className="latest-badge-dot" aria-hidden="true" />
                Latest issue
              </span>
            ) : null}
          </div>
          <h1 id="comic-title" className="comic-title">
            {comic.title}
          </h1>
        </div>

        <button
          type="button"
          className={`save-button${isSaved ? " is-saved" : ""}`}
          onClick={onToggleSave}
          aria-pressed={isSaved}
          title={isSaved ? "Remove from saved comics (B)" : "Save this comic (B)"}
        >
          {isSaved ? (
            <BookmarkCheck size={18} strokeWidth={2.2} aria-hidden="true" />
          ) : (
            <Bookmark size={18} strokeWidth={2.2} aria-hidden="true" />
          )}
          <span>{isSaved ? "Saved" : "Save"}</span>
        </button>
      </header>

      <div className={`comic-frame${showImage ? " has-image" : ""}`}>
        {showImage ? (
          <button
            type="button"
            className="image-button"
            onClick={onOpenLightbox}
            aria-label={`View comic ${issueLabel} at full size`}
          >
            <img
              className="comic-image"
              src={imageSrc}
              alt={`Comic ${issueLabel}: ${comic.title}`}
              draggable={false}
            />
            <span className="zoom-hint" aria-hidden="true">
              <Maximize2 size={14} />
              Click to zoom
            </span>
          </button>
        ) : imageStatus === "error" ? (
          <div className="image-fallback" role="alert">
            <span className="image-fallback-icon" aria-hidden="true">
              <ImageOff size={24} />
            </span>
            <div className="image-fallback-copy">
              <strong>The drawing didn&apos;t load.</strong>
              <p>
                {imageError ??
                  "xkcd.com didn't send the image. Check your connection and try again."}
              </p>
            </div>
            <button
              type="button"
              className="btn btn--ink btn--small"
              onClick={onRetryImage}
            >
              <RotateCw size={15} aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : (
          <div className="image-loading" role="status" aria-live="polite">
            <span className="orbit-loader" aria-hidden="true" />
            <p>Unfolding the comic…</p>
          </div>
        )}
      </div>

      <section className="alt-note" aria-label="Alt text">
        <div className="alt-note-head">
          <span className="alt-note-icon" aria-hidden="true">
            <Quote size={13} fill="currentColor" strokeWidth={0} />
          </span>
          <span className="alt-note-label">Alt text</span>
          <span className="alt-note-sub">the joke under the comic</span>
        </div>
        <p className="alt-note-text">
          {comic.alt.trim() || "No alt text for this one."}
        </p>
      </section>

      <footer className="comic-foot">
        <div className="comic-extras">
          {comic.news.trim() ? (
            <p className="comic-news">
              <Megaphone size={15} aria-hidden="true" />
              <span>{comic.news.trim()}</span>
            </p>
          ) : null}
          {relatedLink ? (
            <button
              type="button"
              className="comic-link"
              onClick={() => onOpenExternal(relatedLink)}
            >
              <Link2 size={15} aria-hidden="true" />
              Related link
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="comic-links">
          <button
            type="button"
            className="comic-link"
            onClick={() => onOpenExternal(explainXkcdUrl(comic.num))}
            title="Open Explain xkcd in your browser (E)"
          >
            <Lightbulb size={15} aria-hidden="true" />
            Explain this comic
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="comic-link"
            onClick={() => onOpenExternal(xkcdPermalink(comic.num))}
          >
            <ExternalLink size={15} aria-hidden="true" />
            xkcd.com/{comic.num}
            <ArrowUpRight size={14} aria-hidden="true" />
          </button>
        </div>
      </footer>
    </article>
  );
}
