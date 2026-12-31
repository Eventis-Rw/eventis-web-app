import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assistantLinkPath,
  createAssistantChat,
} from "../app/lib/assistant-chat.ts";

const settle = () => new Promise((resolve) => setImmediate(resolve));
const reply = (text, conversationId = "c1") => ({
  conversationId,
  messageId: "m",
  reply: text,
  outcome: "ANSWERED",
  actions: [],
});

test("sends a question, shows the reply and keeps the conversation id", async () => {
  const calls = [];
  const chat = createAssistantChat("FINDLOVE", async (input) => {
    calls.push(input);
    return reply("Answer");
  });
  assert.equal(chat.send("  Hello  "), true);
  assert.equal(chat.getState().sending, true);
  assert.equal(chat.send("too soon"), false);
  await settle();
  chat.send("Again");
  await settle();
  assert.deepEqual(
    chat.getState().messages.map((m) => m.text),
    ["Hello", "Answer", "Again", "Answer"],
  );
  assert.equal(calls[0].platform, "FINDLOVE");
  assert.equal(calls[0].conversationId, undefined);
  assert.equal(calls[1].conversationId, "c1");
});

test("ignores blank questions and trims very long ones", async () => {
  let sent = "";
  const chat = createAssistantChat("EVENTIS", async ({ message }) => {
    sent = message;
    return reply("ok");
  });
  assert.equal(chat.send("   "), false);
  chat.send("a".repeat(1500));
  await settle();
  assert.equal(sent.length, 1000);
});

test("retry sends the failed question again without repeating it", async () => {
  let fail = true;
  const chat = createAssistantChat("EVENTIS", async () => {
    if (fail) throw new Error("Too many attempts.");
    return reply("Better");
  });
  chat.send("Help");
  await settle();
  assert.equal(chat.getState().error, "Too many attempts.");
  fail = false;
  chat.retry();
  await settle();
  assert.equal(chat.getState().error, null);
  assert.deepEqual(
    chat.getState().messages.map((m) => m.text),
    ["Help", "Better"],
  );
});

test("a reply that arrives after a new chat starts is dropped", async () => {
  let finish;
  const chat = createAssistantChat(
    "EVENTIS",
    () => new Promise((resolve) => (finish = resolve)),
  );
  chat.send("Old question");
  chat.reset();
  finish(reply("Old answer"));
  await settle();
  assert.deepEqual(chat.getState().messages, []);
  assert.equal(chat.getState().sending, false);
});

test("only Eventis pages become links", () => {
  assert.equal(
    assistantLinkPath("https://eventis.today/legal/refunds"),
    "/legal/refunds",
  );
  for (const url of [
    "https://eventis.today.evil.com/x",
    "http://eventis.today/x",
    "javascript:alert(1)",
    "/help",
  ])
    assert.equal(assistantLinkPath(url), null);
});
