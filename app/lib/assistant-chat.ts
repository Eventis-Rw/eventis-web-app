/** One conversation with Evie, kept outside React so closing the drawer or changing page keeps it. */

export type AssistantPlatform = "EVENTIS" | "FINDLOVE";

export type AssistantAction =
  | { type: "link"; label: string; url: string }
  | { type: "contact_support"; label: string };

export type AssistantReply = {
  conversationId: string;
  messageId: string;
  reply: string;
  outcome: "ANSWERED" | "UNANSWERED" | "NEEDS_SUPPORT" | "UNAVAILABLE";
  actions: AssistantAction[];
};

export type AssistantMessage = {
  id: string;
  role: "user" | "evie";
  text: string;
  actions?: AssistantAction[];
};

export type AssistantChatState = {
  messages: AssistantMessage[];
  sending: boolean;
  /** Set when the last question got no reply; retry() sends it again. */
  error: string | null;
};

export type AskAssistant = (input: {
  platform: AssistantPlatform;
  message: string;
  conversationId?: string;
}) => Promise<AssistantReply>;

export const ASSISTANT_MESSAGE_MAX = 1000;
export const EMPTY_CHAT: AssistantChatState = {
  messages: [],
  sending: false,
  error: null,
};
const FAILED = "Evie couldn't reply. Please try again.";

export type AssistantChat = ReturnType<typeof createAssistantChat>;

export function createAssistantChat(
  platform: AssistantPlatform,
  ask: AskAssistant,
) {
  let state = EMPTY_CHAT;
  let conversationId: string | undefined;
  let nextId = 0;
  // Bumped by reset() so a reply to the previous conversation is ignored.
  let generation = 0;
  const listeners = new Set<() => void>();

  function set(next: Partial<AssistantChatState>) {
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  }

  function append(message: Omit<AssistantMessage, "id">) {
    nextId += 1;
    return [...state.messages, { ...message, id: String(nextId) }];
  }

  async function request(message: string) {
    const current = generation;
    set({ sending: true, error: null });
    try {
      const reply = await ask({ platform, message, conversationId });
      if (current !== generation) return;
      if (!reply?.reply) throw new Error(FAILED);
      conversationId = reply.conversationId;
      set({
        sending: false,
        messages: append({
          role: "evie",
          text: reply.reply,
          actions: reply.actions,
        }),
      });
    } catch (error) {
      if (current !== generation) return;
      set({
        sending: false,
        error: error instanceof Error && error.message ? error.message : FAILED,
      });
    }
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Returns false when there is nothing to send or a reply is still on its way. */
    send(text: string): boolean {
      const message = text.trim().slice(0, ASSISTANT_MESSAGE_MAX);
      if (!message || state.sending) return false;
      set({ messages: append({ role: "user", text: message }) });
      void request(message);
      return true;
    },
    retry() {
      const last = state.messages.at(-1);
      if (state.sending || !state.error || last?.role !== "user") return;
      void request(last.text);
    },
    reset() {
      generation += 1;
      conversationId = undefined;
      set(EMPTY_CHAT);
    },
  };
}

/** Links Evie may open: Eventis pages only, as paths so they stay in this app. */
export function assistantLinkPath(url: string): string | null {
  try {
    const { origin, pathname, search, hash } = new URL(url);
    return origin === "https://eventis.today" ? pathname + search + hash : null;
  } catch {
    return null;
  }
}
