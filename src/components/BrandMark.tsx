import { useId } from "react";

interface BrandMarkProps {
  size?: number;
}

export function BrandMark({ size = 48 }: BrandMarkProps) {
  const clipId = useId();

  return (
    <svg
      className="brand-mark"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="xkcd reader logo"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="2" y="2" width="60" height="60" rx="17" />
        </clipPath>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="17"
        fill="#73C5F5"
      />
      <g clipPath={`url(#${clipId})`}>
        <path
          d="M0 56 C14 47 26 54 38 52 C50 50 58 46 64 50 L64 64 L0 64 Z"
          fill="#FFFDF8"
          opacity="0.6"
        />
        <circle cx="48" cy="16" r="9" fill="#F5A373" />
        <g
          fill="none"
          stroke="#17252E"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="24" cy="23" r="6" fill="#FFFDF8" />
          <path d="M24 29 L24 42" />
          <path d="M14 36 L24 34 L32 37" />
          <path d="M24 42 L19 51" />
          <path d="M24 42 L30 51" />
        </g>
      </g>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="17"
        fill="none"
        stroke="#17252E"
        strokeWidth="3"
      />
    </svg>
  );
}
