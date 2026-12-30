"use client";

import { useSyncExternalStore } from "react";

export type ChatThemeId =
  | "classic-blue"
  | "obsidian-calm"
  | "amber-gold"
  | "midnight-rose";

export type ChatThemeDefinition = {
  id: ChatThemeId;
  name: string;
  group: "Eye Comfort" | "Signature";
  description: string;
  canvas: string;
  outgoingStart: string;
  outgoingEnd: string;
  incoming: string;
  accent: string;
};

export const CHAT_THEMES: ChatThemeDefinition[] = [
  {
    id: "classic-blue",
    name: "Eventis Blue",
    group: "Eye Comfort",
    description: "Pure OLED black with Eventis Blue bubbles & crisp white text",
    canvas: "#000000",
    outgoingStart: "#0A84FF",
    outgoingEnd: "#0066D6",
    incoming: "#1C1C1E",
    accent: "#0A84FF",
  },
  {
    id: "obsidian-calm",
    name: "Obsidian Calm",
    group: "Eye Comfort",
    description: "Low-glare OLED canvas with neutral charcoal bubbles",
    canvas: "#000000",
    outgoingStart: "#272730",
    outgoingEnd: "#1C1C1E",
    incoming: "#151519",
    accent: "#0A84FF",
  },
  {
    id: "amber-gold",
    name: "Deep Ocean",
    group: "Signature",
    description: "Midnight navy paired with bright electric blue accents",
    canvas: "#000000",
    outgoingStart: "#0C3B75",
    outgoingEnd: "#08274F",
    incoming: "#1C1C1E",
    accent: "#64B5FF",
  },
  {
    id: "midnight-rose",
    name: "Midnight Rose",
    group: "Signature",
    description: "Midnight obsidian with vivid rose highlights",
    canvas: "#07070B",
    outgoingStart: "#C91454",
    outgoingEnd: "#920D3C",
    incoming: "#19161E",
    accent: "#FF1F6B",
  },
];

const STORAGE_KEY = "@eventis_chat_theme_v1";
const THEME_EVENT = "eventis-chat-theme-changed";

function readTheme(): ChatThemeId {
  if (typeof window === "undefined") return "classic-blue";
  const stored = localStorage.getItem(STORAGE_KEY) as ChatThemeId | null;
  if (stored && CHAT_THEMES.some((t) => t.id === stored)) return stored;
  return "classic-blue";
}

function subscribeTheme(cb: () => void) {
  window.addEventListener(THEME_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(THEME_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function setChatTheme(id: ChatThemeId) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, id);
  window.dispatchEvent(new Event(THEME_EVENT));
}

export function useChatTheme(): ChatThemeId {
  return useSyncExternalStore(
    subscribeTheme,
    readTheme,
    () => "classic-blue",
  );
}
