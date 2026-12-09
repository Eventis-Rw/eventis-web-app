"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { ActionForm, Field, Member, Result } from "./ui";
import type { EventRow, List } from "./events";
type Person = {
  userId: string;
  role: string;
  profile?: { username: string; displayName: string };
};
type Thread = {
  id: string;
  title?: string;
  description?: string;
  inviteCode?: string;
  participants: Person[];
};
type Fields = {
  id?: string;
  conversationId?: string;
  messageId?: string;
  loveProfileId?: string;
};
export function Invite({ token }: { token: string }) {
  const router = useRouter();
  return (
    <div className="web-sequence">
      <h1>Chat invitation</h1>
      <Member>
        <ActionForm
          label="Accept invitation"
          submit={async () => {
            const r = await api<{ conversation: { id: string } }>(
              "/chat/invitations/accept",
              "POST",
              { token },
            );
            router.push("/chat/" + r.conversation.id);
          }}
        />
      </Member>
    </div>
  );
}
export function GroupInfo({ id }: { id: string }) {
  const base = "/chat/conversations/" + encodeURIComponent(id);
  return (
    <Result<Thread> path={base}>
      {(thread) => (
        <>
          <h2>{thread.title || "Group details"}</h2>
          <p>{thread.description}</p>
          {thread.inviteCode && <p>Invite code: {thread.inviteCode}</p>}
          {thread.participants.map((p) => (
            <div className="web-row" key={p.userId}>
              <strong>
                {p.profile?.username || p.profile?.displayName || "Member"}
              </strong>
              <small>{p.role}</small>
            </div>
          ))}
          <ActionForm
            label="Save group settings"
            success="Group updated."
            submit={(f) => api(base + "/group", "PATCH", Object.fromEntries(f))}
          >
            <Field
              label="Group name"
              name="title"
              defaultValue={thread.title}
            />
            <Field
              label="Description"
              name="description"
              defaultValue={thread.description}
              required={false}
            />
          </ActionForm>
          <ActionForm
            label="Update group photo"
            success="Photo updated."
            submit={(f) => api(base + "/group/avatar", "POST", f)}
          >
            <Field
              type="file"
              name="file"
              label="Group photo"
              accept="image/*"
            />
          </ActionForm>
          <ActionForm
            label="Report group"
            success="Report sent."
            submit={(f) =>
              api("/chat/reports", "POST", {
                conversationId: id,
                reason: f.get("reason"),
              })
            }
          >
            <Field name="reason" label="Reason for reporting" />
          </ActionForm>
        </>
      )}
    </Result>
  );
}
export function ChatTools({
  mode,
  target,
  query,
}: {
  mode: string;
  target?: string;
  query: Fields;
}) {
  const router = useRouter(),
    conv = query.conversationId || query.id;
  return (
    <div className="web-sequence">
      <h1>
        {
          {
            "group-info": "Group information",
            contact: "Contact information",
            "edit-contact": "Edit contact",
            forward: "Forward message",
            "create-poll": "Create poll",
            "share-event": "Share event",
            groups: "Find groups",
          }[mode]
        }
      </h1>
      <Member>
        {mode === "groups" ? (
          <>
            <ActionForm
              label="Join by code"
              submit={async (f) => {
                const r = await api<Thread>(
                  "/chat/groups/join-by-code",
                  "POST",
                  { inviteCode: f.get("code") },
                );
                router.push("/chat/" + r.id);
              }}
            >
              <Field label="Invite code" name="code" />
            </ActionForm>
            <Result<List<Thread>> path="/chat/groups/search">
              {(r) =>
                r.items.map((g) => (
                  <section className="web-panel" key={g.id}>
                    <h2>{g.title}</h2>
                    <p>{g.description}</p>
                    <ActionForm
                      label="Join group"
                      success="Request sent."
                      submit={() =>
                        api("/chat/conversations/" + g.id + "/join", "POST")
                      }
                    />
                  </section>
                ))
              }
            </Result>
          </>
        ) : mode === "forward" && query.messageId ? (
          <Result<List<Thread>> path="/chat/conversations">
            {(r) => (
              <ActionForm
                label="Forward message"
                submit={async (f) => {
                  const id = String(f.get("id"));
                  await api(
                    "/chat/messages/" + query.messageId + "/forward",
                    "POST",
                    { conversationIds: [id] },
                  );
                  router.push("/chat/" + id);
                }}
              >
                <label>
                  Conversation
                  <select name="id">
                    {r.items.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.title ||
                          c.participants
                            .map((p) => p.profile?.username)
                            .filter(Boolean)
                            .join(", ")}
                      </option>
                    ))}
                  </select>
                </label>
              </ActionForm>
            )}
          </Result>
        ) : mode === "create-poll" && conv ? (
          <ActionForm
            label="Publish poll"
            submit={async (f) => {
              await api(
                "/chat/conversations/" + conv + "/messages/poll",
                "POST",
                {
                  question: f.get("question"),
                  options: String(f.get("choices"))
                    .split("\n")
                    .map((x) => x.trim())
                    .filter(Boolean),
                },
              );
              router.push("/chat/" + conv);
            }}
          >
            <Field name="question" label="Question" />
            <label>
              Options (one per line)
              <textarea name="choices" required />
            </label>
          </ActionForm>
        ) : mode === "share-event" && (conv || query.loveProfileId) ? (
          <Result<List<EventRow>> path="/events?limit=50">
            {(r) => (
              <ActionForm
                label="Share event"
                success="Event shared."
                submit={async (f) => {
                  const message = location.origin + "/event/" + f.get("event");
                  await api(
                    conv
                      ? "/chat/conversations/" + conv + "/messages"
                      : "/findlove/chats/" + query.loveProfileId + "/messages",
                    "POST",
                    conv ? { content: message } : { text: message },
                  );
                }}
              >
                <label>
                  Event
                  <select name="event">
                    {r.items.map((e) => (
                      <option value={e.id} key={e.id}>
                        {e.title}
                      </option>
                    ))}
                  </select>
                </label>
              </ActionForm>
            )}
          </Result>
        ) : mode === "group-info" && conv ? (
          <GroupInfo id={conv} />
        ) : mode === "contact" && target ? (
          <>
            {conv && <Link href={"/chat/" + conv}>Open conversation</Link>}
            <ActionForm
              label="Block contact"
              success="Contact blocked."
              submit={() => api("/chat/blocks", "POST", { userId: target })}
            />
            <ActionForm
              label="Report contact"
              success="Report sent."
              submit={(f) =>
                api("/chat/reports", "POST", {
                  userId: target,
                  reason: f.get("reason"),
                })
              }
            >
              <Field label="Report reason" name="reason" />
            </ActionForm>
          </>
        ) : mode === "edit-contact" && target ? (
          <ActionForm
            label="Save contact"
            success="Contact saved."
            submit={(f) =>
              api("/chat/contacts/aliases", "PATCH", Object.fromEntries(f))
            }
          >
            <Field
              name="phoneNumber"
              label="Phone number"
              type="tel"
              defaultValue={target.startsWith("+") ? target : ""}
            />
            <Field name="firstName" label="First name" />
            <Field name="lastName" label="Last name" required={false} />
          </ActionForm>
        ) : (
          <Link href="/chat">Choose a conversation</Link>
        )}
      </Member>
    </div>
  );
}
