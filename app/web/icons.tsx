import type { CSSProperties } from "react";

const paths = {
  broadcast:
    "M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8m-2-4a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  mic: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0V5Zm-3 6v1a6 6 0 0 0 12 0v-1m-6 7v4m-3 0h6",
  refresh:
    "M20 7v5h-5M4 17v-5h5M5.2 7a8 8 0 0 1 13.2-2L20 7M4 17l1.6 2A8 8 0 0 0 18.8 17",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  moreCircle:
    "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM8 12h.01M12 12h.01M16 12h.01",
  sparkles:
    "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z",
  verified:
    "M12 2.5l2.3 1.7 2.8-.2 1.2 2.6 2.5 1.3-.3 2.8 1.5 2.4-1.5 2.4.3 2.8-2.5 1.3-1.2 2.6-2.8-.2L12 21.5l-2.3-1.7-2.8.2-1.2-2.6-2.5-1.3.3-2.8L2 10.9l1.5-2.4-.3-2.8 2.5-1.3 1.2-2.6 2.8.2L12 2.5Zm-2.5 9.8 1.8 1.8 3.7-3.9",
  chevron: "m6 9 6 6 6-6",
  chevronLeft: "m15 5-7 7 7 7",
  arrowUp: "M12 19V5m-6 6 6-6 6 6",
  reply: "m9 5-6 6 6 6M3 11h10a8 8 0 0 1 8 8",
  copy: "M9 9h12v12H9zM5 15H3V3h12v2",
  edit: "m15 4 5 5M4 16 16 4a3.5 3.5 0 0 1 5 5L9 21H4v-5Z",
  attach: "m8 13 7-7a3 3 0 0 1 4 4l-9 9a5 5 0 0 1-7-7L13 2m-6 9 8-8",
  check: "m5 12 4 4L19 6",
  checks: "m2 12 4 4L16 6m-4 10 10-10",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  phone: "M4 3h4l2 5-3 2a15 15 0 0 0 7 7l2-3 5 2v4c-1 5-19-2-18-15Z",
  home: "m3 10 9-7 9 7v10H15v-7H9v7H3z",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 8 0 0 1 16 0",
  live: "M3 6h12v12H3zM15 10l6-4v12l-6-4",
  menu: "M3 6h18M3 12h18M3 18h18",
  close: "m6 6 12 12M18 6 6 18",
  exit: "M10 4H4v16h6m4-12 4 4-4 4M8 12h11",
  compass: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-7-3-2 4-4 2 2-4 4-2Z",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  wallet: "M3 7V5l15-2v4M3 7h18v13H3zM21 11h-6v5h6",
  chart: "M3 3v18h18M7 16v-4m5 4V8m5 8V5",
  ticket: "M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4V5Zm12 2v2m0 2v2m0 2v2",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3",
  settings:
    "M4 7h7m4 0h5M4 17h2m4 0h10M15 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m-5 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  back: "M19 12H5m6-6-6 6 6 6",
  flag: "M4 21V3m0 1c5-4 10 4 16 0v10c-6 4-11-4-16 0",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 3",
  search: "m21 21-4.4-4.4M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0",
  heart:
    "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  directions: "M12 2 21 12l-9 10-9-10L12 2Zm-2 12v-3a1 1 0 0 1 1-1h4m-2-2 2 2-2 2",
  globe:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM2.5 12h19M12 2c2.8 3 4.2 6.3 4.2 10s-1.4 7-4.2 10c-2.8-3-4.2-6.3-4.2-10S9.2 5 12 2Z",
  diamond: "M6 3h12l4 6-10 12L2 9l4-6Zm-4 6h20M12 21 8.5 9 12 3l3.5 6L12 21Z",
  peoplePlus:
    "M15 20v-1.5a3.5 3.5 0 0 0-3.5-3.5H6.5A3.5 3.5 0 0 0 3 18.5V20M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM19 8v6m-3-3h6",
  shield: "M12 3 4.5 6v5.5c0 4.8 3.2 8.7 7.5 9.8 4.3-1.1 7.5-5 7.5-9.8V6L12 3Z",
  coffee: "M4 8h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Zm12 1h1.5a2.5 2.5 0 0 1 0 5H16M6 21h10",
  ring: "M12 7a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm0-4 2 3h-4l2-3Z",
  palette:
    "M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1.8 1.8 0 0 1 1-3.3h3a3 3 0 0 0 3-3c0-4.4-4-8-9-8Z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  music:
    "M9 18V5l12-2v13M9 8l12-2M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
  briefcase: "M3 7h18v14H3zM8 7V3h8v4M3 12q9 6 18 0",
  people:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0m3-3a4 4 0 0 1 0 8m6 10v-2a4 4 0 0 0-3-3.9",
  moon: "M21 13a9 9 0 0 1-10-10 9 9 0 1 0 10 10",
  food: "M4 3v6a3 3 0 0 0 6 0V3M7 3v18M20 21V3c-5 3-5 9 0 9",
  tech: "M6 6h12v12H6zM9 9h6v6H9zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4",
  art: "M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1.8 1.8 0 0 1 1-3.3h3a3 3 0 0 0 3-3c0-4.4-4-8-9-8ZM7 8h.01M12 6h.01M17 8h.01M6 13h.01",
  sport:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 3l3 6-3 5-6 1m18 0-6-1-3-5 3-6m-6 11-1 6m7-6 1 6",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  plus: "M12 5v14M5 12h14",
} as const;

export type IconName =
  | keyof typeof paths
  | "chat"
  | "share"
  | "bookmark"
  | "impressions";

type ActionIconProps = {
  size?: number;
  className?: string;
  style?: CSSProperties;
};

/** Signature Eventis Comment icon — organic oval bubble with comma tail + 3 dots */
export function EventisCommentIcon({
  size = 20,
  className = "",
  style,
}: ActionIconProps) {
  return (
    <svg
      className={"web-icon eventis-action-icon " + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={style}
    >
      <path
        d="M12 3.75C6.95 3.75 3.25 7.15 3.25 11.4C3.25 13.45 4.1 15.28 5.52 16.62C5.25 17.92 4.68 19.12 3.92 20.02C5.52 19.92 7.22 19.35 8.55 18.45C9.63 18.84 10.79 19.05 12 19.05C17.05 19.05 20.75 15.65 20.75 11.4C20.75 7.15 17.05 3.75 12 3.75Z"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="8.5" cy="11.4" r="1.1" fill="currentColor" />
      <circle cx="12" cy="11.4" r="1.1" fill="currentColor" />
      <circle cx="15.5" cy="11.4" r="1.1" fill="currentColor" />
    </svg>
  );
}

/** Signature Eventis Share icon — sweeping curved forward arrow */
export function EventisShareIcon({
  size = 20,
  className = "",
  style,
}: ActionIconProps) {
  return (
    <svg
      className={"web-icon eventis-action-icon " + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={style}
    >
      <path
        d="M14.25 5.25L20.25 10.5L14.25 15.75"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.85 10.5H11.6C7.45 10.5 4 13.35 4 17.55V18.75"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Signature Eventis Save / Keepsake icon — curved tag + (+) unsaved / Amber-Gold filled + check saved */
export function EventisSaveIcon({
  size = 20,
  saved = false,
  className = "",
  style,
}: ActionIconProps & { saved?: boolean }) {
  if (saved) {
    return (
      <svg
        className={"web-icon eventis-action-icon eventis-save-filled " + className}
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        style={style}
      >
        <path
          d="M6.5 3.5H17.5C18.88 3.5 20 4.62 20 6V17.4C20 19.35 17.85 20.48 16.25 19.38C14.78 18.36 13.45 17.9 12 17.9C10.55 17.9 9.22 18.36 7.75 19.38C6.15 20.48 4 19.35 4 17.4V6C4 4.62 5.12 3.5 6.5 3.5Z"
          fill="#F5B82E"
          stroke="#F5B82E"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <path
          d="M8.9 10.85L11.05 13L15.35 8.7"
          stroke="#141108"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg
      className={"web-icon eventis-action-icon " + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={style}
    >
      <path
        d="M6.5 3.5H17.5C18.88 3.5 20 4.62 20 6V17.4C20 19.35 17.85 20.48 16.25 19.38C14.78 18.36 13.45 17.9 12 17.9C10.55 17.9 9.22 18.36 7.75 19.38C6.15 20.48 4 19.35 4 17.4V6C4 4.62 5.12 3.5 6.5 3.5Z"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 8.25V13.75M9.25 11H14.75"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Signature Eventis Impressions / Views icon — 3-bar ascending signal glyph */
export function EventisImpressionsIcon({
  size = 19,
  className = "",
  style,
}: ActionIconProps) {
  return (
    <svg
      className={"web-icon eventis-action-icon " + className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={style}
    >
      <path
        d="M6.5 18.25V12.75"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M12 18.25V6.25"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M17.5 18.25V10.25"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Eventis Amber-Gold + FindLove Vivid Rose dual-heart bridge emblem */
export function EventisDualHeartIcon({
  size = 56,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={"eventis-dual-heart " + className}
      width={size}
      height={size}
      viewBox="0 0 64 56"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M23.5 14C19.6 10.2 13.2 10.4 9.5 14.3C5.8 18.2 5.9 24.4 9.7 28.2L23.5 41.6L37.3 28.2C41.1 24.4 41.2 18.2 37.5 14.3C33.8 10.4 27.4 10.2 23.5 14Z"
        fill="#F5B82E"
        fillOpacity="0.92"
      />
      <path
        d="M40.5 17C36.6 13.2 30.2 13.4 26.5 17.3C22.8 21.2 22.9 27.4 26.7 31.2L40.5 44.6L54.3 31.2C58.1 27.4 58.2 21.2 54.5 17.3C50.8 13.4 44.4 13.2 40.5 17Z"
        fill="#FF1F6B"
        stroke="#07070B"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Bespoke rounded duotone category icons crafted for Eventis's Nunito + obsidian aesthetic */
export function CategoryIcon({
  category,
  active = false,
  size = 21,
}: {
  category: string;
  active?: boolean;
  size?: number;
}) {
  const fillOpacity = active ? 0.24 : 0.12;
  const sw = active ? 1.9 : 1.7;

  switch (category) {
    case "All":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.2" y="3.2" width="7.4" height="7.4" rx="2.4" fill="currentColor" fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} />
          <rect x="13.4" y="3.2" width="7.4" height="7.4" rx="3.7" fill="currentColor" fillOpacity={active ? 0.38 : 0.18} stroke="currentColor" strokeWidth={sw} />
          <rect x="3.2" y="13.4" width="7.4" height="7.4" rx="2.4" fill="currentColor" fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} />
          <rect x="13.4" y="13.4" width="7.4" height="7.4" rx="2.4" fill="currentColor" fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} />
        </svg>
      );

    case "Music":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9.5 17.5V6.2c0-.8.56-1.48 1.34-1.64l7.4-1.48c1.05-.21 2.01.6 2.01 1.66v10.76" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M9.5 9.6 20.25 7.5" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          <circle cx="6.75" cy="17.75" r="2.85" fill="currentColor" fillOpacity={fillOpacity + 0.12} stroke="currentColor" strokeWidth={sw} />
          <circle cx="17.4" cy="15.75" r="2.85" fill="currentColor" fillOpacity={fillOpacity + 0.12} stroke="currentColor" strokeWidth={sw} />
        </svg>
      );

    case "Sports":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M7.5 4.2h9v5.4a4.5 4.5 0 0 1-9 0V4.2Z" fill="currentColor" fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} strokeLinejoin="round" />
          <path d="M7.5 6.2H5.1a1.6 1.6 0 0 0-1.6 1.6v.6a3.4 3.4 0 0 0 3.4 3.4h.9M16.5 6.2h2.4a1.6 1.6 0 0 1 1.6 1.6v.6a3.4 3.4 0 0 1-3.4 3.4h-.9" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          <path d="M12 14.1v4.2M8.4 19.8h7.2a1 1 0 0 0 0-1.5h-7.2a1 1 0 0 0 0 1.5Z" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case "Business":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3.2" y="7.2" width="17.6" height="12.6" rx="3" fill="currentColor" fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} />
          <path d="M8.6 7.2V5.6a2 2 0 0 1 2-2h2.8a2 2 0 0 1 2 2v1.6" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          <path d="M3.5 12.2c2.7 1.35 5.6 2 8.5 2s5.8-.65 8.5-2" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          <circle cx="12" cy="14" r="1.15" fill="currentColor" />
        </svg>
      );

    case "Food":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4.2 15.8h15.6c0-4.3-3.5-7.8-7.8-7.8s-7.8 3.5-7.8 7.8Z" fill="currentColor" fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} strokeLinejoin="round" />
          <path d="M2.8 18.6h18.4" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          <circle cx="12" cy="6.2" r="1.4" fill="currentColor" fillOpacity={fillOpacity + 0.15} stroke="currentColor" strokeWidth={sw} />
          <path d="M8.5 12.6c.7-.9 1.9-1.5 3.5-1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
        </svg>
      );

    case "Tech":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="6.2" y="6.2" width="11.6" height="11.6" rx="2.8" fill="currentColor" fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} />
          <rect x="9.6" y="9.6" width="4.8" height="4.8" rx="1.2" fill="currentColor" fillOpacity={active ? 0.5 : 0.25} stroke="currentColor" strokeWidth="1.5" />
          <path d="M9.5 3.2v3M14.5 3.2v3M9.5 17.8v3M14.5 17.8v3M3.2 9.5h3M3.2 14.5h3M17.8 9.5h3M17.8 14.5h3" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
        </svg>
      );

    case "Art":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3.2a8.8 8.8 0 1 0 0 17.6h1.2a2.1 2.1 0 0 0 1.48-3.58 1.9 1.9 0 0 1 1.35-3.24h2.17a2.6 2.6 0 0 0 2.6-2.6C20.8 6.8 16.9 3.2 12 3.2Z" fill="currentColor" fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} strokeLinejoin="round" />
          <circle cx="8" cy="10.2" r="1.25" fill="currentColor" />
          <circle cx="11.4" cy="7.6" r="1.25" fill="currentColor" />
          <circle cx="15.4" cy="8.8" r="1.25" fill="currentColor" />
          <circle cx="7.8" cy="14.4" r="1.25" fill="currentColor" />
        </svg>
      );

    case "Nightlife":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M19.4 14.3A7.8 7.8 0 0 1 9.7 4.6a7.8 7.8 0 1 0 9.7 9.7Z" fill="currentColor" fillOpacity={fillOpacity + 0.08} stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M17.5 4.2v3.2M15.9 5.8h3.2" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
          <circle cx="20.2" cy="9.4" r="1" fill="currentColor" />
        </svg>
      );

    case "Community":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="9.2" cy="8.2" r="3" fill="currentColor" fillOpacity={fillOpacity + 0.08} stroke="currentColor" strokeWidth={sw} />
          <path d="M3.6 19.2c0-2.9 2.5-5 5.6-5s5.6 2.1 5.6 5" fill="currentColor" fillOpacity={fillOpacity} stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
          <circle cx="16.4" cy="9.4" r="2.35" stroke="currentColor" strokeWidth={sw} />
          <path d="M16.6 14.5c2.2.35 3.9 2 3.9 4.5" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" />
        </svg>
      );

    default:
      return <Icon name="calendar" size={size} strokeWidth={sw} />;
  }
}

export function Icon({
  name,
  size = 20,
  style,
  saved,
  strokeWidth = 1.75,
  filled = false,
}: {
  name: IconName;
  size?: number;
  style?: CSSProperties;
  saved?: boolean;
  strokeWidth?: number;
  filled?: boolean;
}) {
  if (name === "chat") return <EventisCommentIcon size={size} style={style} />;
  if (name === "share") return <EventisShareIcon size={size} style={style} />;
  if (name === "bookmark")
    return <EventisSaveIcon size={size} saved={saved} style={style} />;
  if (name === "impressions")
    return <EventisImpressionsIcon size={size} style={style} />;
  return (
    <svg
      className="web-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
