import type { CSSProperties } from "react";

const paths = {
  broadcast:
    "M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8m-2-4a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  mic: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0V5Zm-3 6v1a6 6 0 0 0 12 0v-1m-6 7v4m-3 0h6",
  refresh:
    "M20 7v5h-5M4 17v-5h5M5.2 7a8 8 0 0 1 13.2-2L20 7M4 17l1.6 2A8 8 0 0 0 18.8 17",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  chevron: "m6 9 6 6 6-6",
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
  chat: "M21 11.5a9 9 0 0 1-9 9H4l-2 1.5 1.2-6.8a9 9 0 1 1 17.8-3.7",
  bookmark: "M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1",
  share: "m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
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
export type IconName = keyof typeof paths;
export function Icon({
  name,
  size = 20,
  style,
}: {
  name: IconName;
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      className="web-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={style}
    >
      <path d={paths[name]} />
    </svg>
  );
}
