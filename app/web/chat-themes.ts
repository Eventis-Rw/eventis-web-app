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
    name: "Classic Blue",
    group: "Eye Comfort",
    description: "Pure OLED black with ocean-blue bubbles & cerulean accent",
    canvas: "#000000",
    outgoingStart: "#0B77B8",
    outgoingEnd: "#07639C",
    incoming: "#1B1E24",
    accent: "#18A0FB",
  },
  {
    id: "obsidian-calm",
    name: "Obsidian Calm",
    group: "Eye Comfort",
    description: "Low-glare charcoal canvas with neutral slate bubbles",
    canvas: "#08080A",
    outgoingStart: "#272730",
    outgoingEnd: "#1D1D25",
    incoming: "#151519",
    accent: "#F5B82E",
  },
  {
    id: "amber-gold",
    name: "Eventis Gold",
    group: "Signature",
    description: "Luxury obsidian paired with warm Amber-Gold bubbles",
    canvas: "#08080A",
    outgoingStart: "#B57E10",
    outgoingEnd: "#8F6008",
    incoming: "#151519",
    accent: "#F5B82E",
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
