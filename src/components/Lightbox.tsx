import { useEffect, useRef, type MouseEvent } from "react";
import { X } from "lucide-react";
import type { Comic } from "../types";

interface LightboxProps {
  comic: Comic;
  imageSrc: string;
  onClose: () => void;
}

export function Lightbox({ comic, imageSrc, onClose }: LightboxProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }

      // The close button is the only control in the dialog, so keep focus on it.
      if (event.key === "Tab") {
        event.preventDefault();
        closeButtonRef.current?.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  function handleBackdropClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) {
      onClose();
    }
  }

  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-title"
      onMouseDown={handleBackdropClick}
    >
      <div className="lightbox-top">
        <div className="lightbox-meta">
          <span className="lightbox-issue">No. {comic.num}</span>
          <h2 id="lightbox-title" className="lightbox-title">
            {comic.title}
          </h2>
        </div>
        <button
          ref={closeButtonRef}
          type="button"
          className="lightbox-close"
          onClick={onClose}
          aria-label="Close full-screen view"
          title="Close (Esc)"
        >
          <X size={22} />
        </button>
      </div>

      <div className="lightbox-stage" onMouseDown={handleBackdropClick}>
        <img
          className="lightbox-image"
          src={imageSrc}
          alt={`Comic #${comic.num}: ${comic.title}`}
          draggable={false}
        />
      </div>

      <div className="lightbox-caption">
        <span className="lightbox-caption-label">Alt text</span>
        <p>{comic.alt.trim() || "No alt text for this one."}</p>
      </div>
    </div>
  );
}
