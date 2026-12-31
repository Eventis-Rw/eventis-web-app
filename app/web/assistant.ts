"use client";
import { accessToken, api, RequestError, sessionChanged } from "./api";
import {
  createAssistantChat,
  type AskAssistant,
  type AssistantChat,
  type AssistantPlatform,
  type AssistantReply,
} from "../lib/assistant-chat";

/** Evie, the support assistant. Contract: Eventis-api docs/guides/assistant.md. */

export type AssistantConfig = { welcome: string; suggestions: string[] };

const WELCOME =
  "Hey there! 👋 I'm Evie, your personal assistant. I'm here to help you discover events, make connections and get the most out of Eventis and FindLove. What can I help you with today?";

/** Shown until the server's own copy arrives, and when it can't be reached. */
export const ASSISTANT_DEFAULTS: Record<AssistantPlatform, AssistantConfig> = {
  EVENTIS: {
    welcome: WELCOME,
    suggestions: [
      "How do I book a ticket?",
      "Where are my tickets?",
      "How do refunds work?",
      "How do I publish an event?",
    ],
  },
  FINDLOVE: {
    welcome: WELCOME,
    suggestions: [
      "How does FindLove work?",
      "Why do you need my ID?",
      "How do I connect with someone?",
      "How do I stay safe?",
    ],
  },
};

export const getAssistantConfig = (platform: AssistantPlatform) =>
  api<AssistantConfig>("/assistant/config?platform=" + platform);

/** The server gives up on the AI after 25 seconds; wait a little longer than that. */
const REPLY_TIMEOUT_MS = 35_000;

const ask: AskAssistant = async (input) => {
  let timer: number | undefined;
  try {
    return await Promise.race([
      api<AssistantReply>("/assistant/messages", "POST", input),
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(
          () => reject(new Error("Evie took too long to reply. Please try again.")),
          REPLY_TIMEOUT_MS,
        );
      }),
    ]);
  } catch (error) {
    // The browser's own network errors ("Failed to fetch") mean nothing to a visitor.
    if (error instanceof TypeError)
      throw new Error("Couldn't reach Evie. Check your connection and try again.");
    if (error instanceof RequestError && error.status >= 500)
      throw new Error("Evie couldn't reply. Please try again.");
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
};

const chats: Record<AssistantPlatform, AssistantChat> = {
  EVENTIS: createAssistantChat("EVENTIS", ask),
  FINDLOVE: createAssistantChat("FINDLOVE", ask),
};

/** Each platform has its own chat. */
export const getAssistantChat = (platform: AssistantPlatform) => chats[platform];

/** Signing in or out clears both, so nobody sees another person's questions. */
if (typeof window !== "undefined") {
  const isSignedIn = () => accessToken() !== null;
  let signedIn = isSignedIn();
  const check = () => {
    const now = isSignedIn();
    if (now === signedIn) return; // A renewed token is still the same person.
    signedIn = now;
    Object.values(chats).forEach((chat) => chat.reset());
  };
  window.addEventListener(sessionChanged, check);
  window.addEventListener("storage", check);
}
