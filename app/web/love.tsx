"use client";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { api, upload } from "./api";
import { ActionForm, Field, Links, Member, Result, useData } from "./ui";
import { Artwork, EmptyState, PageIntro } from "./presentation";
import { Icon } from "./icons";
import { Payments } from "./organiser";
import { LoveChat } from "./love-chat";
import { ChatPopover } from "./chat-controls";
import type { List } from "./events";

type Profile = {
  id: string;
  username: string;
  age: number;
  bio?: string;
  country: string;
  city?: string;
  dateOfBirth: string;
  photos: { url: string; key: string; role?: string; position?: number }[];
  interests?: string[];
  neighborhood?: string;
  occupation?: string;
  relationshipGoal?: string;
  lastActiveAt?: string;
  gender: string;
  interestedIn: string;
};
type Connection = {
  id: string;
  otherProfile: Profile;
  message?: string;
  status: string;
};
export type Notice = {
  id: string;
  title: string;
  body?: string;
  message?: string;
  readAt?: string;
  createdAt: string;
};
const nav: [string, string][] = [
  ["Discover", "/love"],
  ["Connections", "/love/connections"],
  ["Messages", "/love/messages"],
  ["My profile", "/love/me"],
  ["Membership", "/love/membership"],
  ["Payments", "/love/payments"],
  ["Notifications", "/love/notifications"],
  ["Passcode", "/love/passcode"],
  ["Policies", "/love/policies"],
];
const hex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const hash = async (id: string, salt: string, pin: string) =>
  hex(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(
          ["eventis", "findlove", "pin", "v1", id, salt, pin].join(":"),
        ),
      ),
    ),
  );
function LockedArea({ id, children }: { id: string; children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  useEffect(() => {
    const lock = () => setUnlocked(false);
    window.addEventListener("eventis-love-lock", lock);
    return () => window.removeEventListener("eventis-love-lock", lock);
  }, []);
  const raw = localStorage.getItem("@findlove_passcode_v1:" + id);
  if (raw && !unlocked)
    return (
      <section className="web-panel passcode-panel">
        <span className="empty-symbol">
          <Icon name="lock" size={25} />
        </span>
        <h2>Unlock FindLove</h2>
        <ActionForm
          label="Unlock"
          submit={async (f) => {
            const record = JSON.parse(raw);
            if (
              (await hash(id, record.salt, String(f.get("pin")))) !==
              record.hash
            )
              throw new Error("Incorrect passcode.");
            setUnlocked(true);
          }}
        >
          <Pin />
        </ActionForm>
      </section>
    );
  return children;
}
function Pin() {
  return (
    <label>
      Six-digit passcode
      <input
        className="passcode-input"
        type="password"
        name="pin"
        required
        inputMode="numeric"
        pattern="[0-9]{6}"
        maxLength={6}
      />
    </label>
  );
}
export function LoveLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const isChat = path === "/love/messages" || path.startsWith("/love/chat/");
  return (
    <div
      className={
        "love-space" +
        (isChat ? " love-chat-space" : "") +
        (path.startsWith("/love/chat/") ? " has-love-thread" : "")
      }
    >
      <div className="love-title-row">
        <Icon name="heart" size={29} />
        <PageIntro title="FindLove" />
        <Link
          className="web-icon-link"
          href="/love/notifications"
          aria-label="FindLove notifications"
        >
          <Icon name="bell" />
        </Link>
        {isChat && (
          <ChatPopover label="FindLove options">
            {(close) => (
              <>
                {nav.slice(5).map(([label, href]) => (
                  <Link key={href} href={href} onClick={close}>
                    {label}
                  </Link>
                ))}
              </>
            )}
          </ChatPopover>
        )}
      </div>
      <Member>
        <Result<{ id: string }> path="/auth/me">
          {(u) => (
            <LockedArea key={u.id} id={u.id}>
              <Links
                active={
                  isChat
                    ? "/love/messages"
                    : path === "/love/edit"
                      ? "/love/me"
                      : undefined
                }
                items={nav.slice(0, 5)}
              />
              {!isChat && (
                <div className="love-secondary-links">
                  {nav.slice(5).map(([label, href]) => (
                    <Link
                      key={href}
                      aria-current={path === href ? "page" : undefined}
                      href={href}
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              )}
              <div className="love-content">{children}</div>
            </LockedArea>
          )}
        </Result>
      </Member>
    </div>
  );
}
export function Notifications({ love = false }: { love?: boolean }) {
  const path = love ? "/findlove/notifications" : "/me/notifications";
  const [v, update] = useState(0);
  return (
    <>
      <ActionForm
        label="Mark all as read"
        submit={async () => {
          await api(path + "/read-all", "POST");
          update((v) => v + 1);
        }}
      />
      <Result<List<Notice>> path={path} version={v}>
        {(r) =>
          r.items.length ? (
            r.items.map((n) => (
              <div className="web-panel" key={n.id}>
                <strong>{n.title}</strong>
                <p>{n.body || n.message}</p>
                {!n.readAt && (
                  <ActionForm
                    label="Mark as read"
                    submit={async () => {
                      await api(
                        path + "/" + n.id + "/read",
                        love ? "POST" : "PATCH",
                      );
                      update((n) => n + 1);
                    }}
                  />
                )}
                <small>{new Date(n.createdAt).toLocaleString()}</small>
              </div>
            ))
          ) : (
            <EmptyState icon="bell" title="No notifications yet" />
          )
        }
      </Result>
    </>
  );
}
function Editor({ profile }: { profile?: Profile }) {
  const router = useRouter();
  return (
    <ActionForm
      label="Save profile"
      submit={async (f) => {
        const body: Record<string, unknown> = Object.fromEntries(f);
        delete body.photos;
        body.interests = String(f.get("interests") || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        body.relationshipGoal = f.get("relationshipGoal") || null;
        if (profile) delete body.username;
        const files = (f.getAll("photos") as File[]).filter((x) => x.size);
        if (files.length) {
          if (files.length < 2 || files.length > 4)
            throw new Error("Choose between two and four photos.");
          body.photoKeys = await Promise.all(
            files.map(async (file) => (await upload(file, "LOVE_PHOTO")).key),
          );
        }
        await api("/findlove/profile", profile ? "PATCH" : "POST", body);
        router.push("/love/me");
      }}
    >
      {!profile && <Field label="Username" name="username" />}
      <Field
        label="Date of birth"
        name="dateOfBirth"
        type="date"
        defaultValue={profile?.dateOfBirth}
      />
      <label>
        Gender
        <select name="gender" defaultValue={profile?.gender}>
          <option value="MAN">Man</option>
          <option value="WOMAN">Woman</option>
          <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
        </select>
      </label>
      <label>
        Interested in
        <select name="interestedIn" defaultValue={profile?.interestedIn}>
          <option value="EVERYONE">Everyone</option>
          <option value="WOMEN">Women</option>
          <option value="MEN">Men</option>
        </select>
      </label>
      <Field label="Country" name="country" defaultValue={profile?.country} />
      <Field
        label="City"
        name="city"
        required={false}
        defaultValue={profile?.city}
      />
      <Field
        label="Occupation"
        name="occupation"
        required={false}
        defaultValue={profile?.occupation}
      />
      <label>
        Relationship goal
        <select
          name="relationshipGoal"
          defaultValue={profile?.relationshipGoal || ""}
        >
          <option value="">Choose a goal</option>
          {Object.entries({
            FRIENDSHIP: "Friendship",
            LONG_TERM: "Long-term relationship",
            SHORT_TERM: "Short-term relationship",
            MARRIAGE: "Marriage",
            CASUAL: "Casual",
            NOT_SURE: "Not sure yet",
          }).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Field
        label="Interests (separated by commas)"
        name="interests"
        required={false}
        defaultValue={profile?.interests?.join(", ")}
      />
      <Field
        type="textarea"
        label="Bio"
        name="bio"
        required={false}
        defaultValue={profile?.bio}
      />
      <Field
        label="Profile photos (2–4)"
        type="file"
        accept="image/*"
        name="photos"
        multiple
        required={!profile}
      />
    </ActionForm>
  );
}
function ProfileCard({ p, own = false }: { p: Profile; own?: boolean }) {
  const [index, select] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const photos = (p.photos || []).filter(
    (photo) =>
      photo.url &&
      /^(https?:\/\/|\/[^/])/i.test(photo.url) &&
      !failed.includes(photo.url),
  );
  const primary =
    photos.find((photo) => photo.role === "PROFILE" || photo.position === 0) ||
    photos[0];
  const covers = photos.filter((photo) => photo !== primary);
  const gallery = covers.length ? covers : photos;
  const selected = index % (gallery.length || 1);
  const photo = gallery[selected];
  return (
    <article className="love-profile">
      <div className="love-portrait">
        {photo ? (
          <img
            src={photo.url}
            alt={p.username + ", photo " + (selected + 1)}
            loading="lazy"
            onError={() => setFailed((prev) => [...prev, photo.url])}
          />
        ) : (
          <div
            className="portrait-fallback"
            aria-label="Profile photo unavailable"
          >
            <span>
              {p.username?.[0]?.toUpperCase() || <Icon name="user" />}
            </span>
          </div>
        )}
        {gallery.length > 1 && (
          <div className="gallery-controls">
            <button
              aria-label="Previous photo"
              onClick={() =>
                select((selected + gallery.length - 1) % gallery.length)
              }
            >
              <Icon name="back" size={15} />
            </button>
            <span>
              {selected + 1} / {gallery.length}
            </span>
            <button
              aria-label="Next photo"
              onClick={() => select(selected + 1)}
            >
              <Icon name="arrow" size={15} />
            </button>
          </div>
        )}
      </div>
      <div className="love-bio">
        <Artwork
          className="love-avatar"
          src={primary?.url}
          initial={p.username?.[0]}
          icon="user"
        />
        <h2>
          {p.username}, {p.age}
        </h2>
        {(p.city || p.country) && (
          <p className="event-meta">
            <Icon name="pin" size={15} />
            {[p.city, p.country].filter(Boolean).join(", ")}
          </p>
        )}
        {p.bio && <p>{p.bio}</p>}
        {!!p.interests?.length && (
          <div className="interest-tags">
            {p.interests.slice(0, 5).map((interest) => (
              <span key={interest}>{interest}</span>
            ))}
          </div>
        )}
      </div>
      {!own && (
        <div className="love-actions">
          <ActionForm
            icon="heart"
            label="Like"
            success="Like sent."
            submit={() => api("/findlove/likes", "POST", { profileId: p.id })}
          />
          <ActionForm
            icon="chat"
            label="Connect"
            success="Connection requested."
            submit={() =>
              api("/findlove/connections", "POST", { profileId: p.id })
            }
          />
        </div>
      )}
    </article>
  );
}
function Discover() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const params = new URLSearchParams({ page: String(page), ...filters });
  return (
    <Result<{ step: string }> path="/findlove/onboarding">
      {({ step }) =>
        step === "complete" ? (
          <>
            <details className="love-filters">
              <summary>
                <Icon name="settings" size={16} /> Filters
                {Object.keys(filters).length
                  ? " · " + Object.keys(filters).length
                  : ""}
              </summary>
              <ActionForm
                key={JSON.stringify(filters)}
                label="Apply filters"
                submit={async (f) => {
                  if (
                    f.get("minAge") &&
                    f.get("maxAge") &&
                    Number(f.get("minAge")) > Number(f.get("maxAge"))
                  )
                    throw new Error(
                      "Minimum age must be less than maximum age.",
                    );
                  setFilters(
                    Object.fromEntries(
                      Array.from(f)
                        .filter(([, value]) => String(value).trim())
                        .map(([key, value]) => [key, String(value).trim()]),
                    ),
                  );
                  setPage(1);
                }}
              >
                <label>
                  Gender
                  <select name="gender" defaultValue={filters.gender || ""}>
                    <option value="">Everyone</option>
                    <option value="MAN">Men</option>
                    <option value="WOMAN">Women</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </select>
                </label>
                <label>
                  Minimum age
                  <input
                    name="minAge"
                    type="number"
                    min="18"
                    max="100"
                    defaultValue={filters.minAge}
                  />
                </label>
                <label>
                  Maximum age
                  <input
                    name="maxAge"
                    type="number"
                    min="18"
                    max="100"
                    defaultValue={filters.maxAge}
                  />
                </label>
                <Field
                  label="Country code"
                  name="country"
                  required={false}
                  defaultValue={filters.country}
                />
              </ActionForm>
              {!!Object.keys(filters).length && (
                <button
                  onClick={() => {
                    setFilters({});
                    setPage(1);
                  }}
                >
                  Clear filters
                </button>
              )}
            </details>
            <h2 className="section-heading">People around the world</h2>
            <Result<List<Profile>> path={"/findlove/discover?" + params}>
              {(r) => (
                <>
                  {r.items.length ? (
                    <div className="love-grid">
                      {r.items.map((p) => (
                        <ProfileCard key={p.id} p={p} />
                      ))}
                    </div>
                  ) : (
                    <EmptyState icon="heart" title="No profiles available" />
                  )}
                  <div className="web-actions">
                    {page > 1 && (
                      <button onClick={() => setPage(page - 1)}>
                        Previous
                      </button>
                    )}
                    {page * r.limit < r.total && (
                      <button onClick={() => setPage(page + 1)}>
                        Next profiles
                      </button>
                    )}
                  </div>
                </>
              )}
            </Result>
          </>
        ) : (
          <section className="web-panel">
            <h2>Set up FindLove</h2>
            <Link
              className="web-cta"
              href={
                step === "verification"
                  ? "/love/verify"
                  : step === "profile"
                    ? "/love/create"
                    : "/love/membership"
              }
            >
              {step === "verification"
                ? "Verify your age"
                : step === "profile"
                  ? "Create your profile"
                  : "Choose a membership"}
            </Link>
          </section>
        )
      }
    </Result>
  );
}
function LoveAccount({ profile }: { profile: Profile }) {
  const user = useData<{ id: string }>("/auth/me")?.value;
  const subscription = useData<{
    account_type: string;
    has_active_subscription: boolean;
    subscription?: { expires_at?: string };
  }>("/findlove/subscription");
  const verification = useData<{ status: string } | null>(
    "/findlove/age-verification",
  );
  const locked =
    !!user && !!localStorage.getItem("@findlove_passcode_v1:" + user.id);
  return (
    <div className="love-account">
      <ProfileCard p={profile} own />
      <div className="love-account-settings">
        <section className="membership-summary">
          <span className="tile-icon">
            <Icon name="ticket" />
          </span>
          <div>
            <h3>{subscription?.value?.account_type || "Membership"}</h3>
            <p>
              {subscription?.error
                ? "Membership status unavailable"
                : !subscription
                  ? "Loading membership…"
                  : subscription.value?.has_active_subscription
                    ? subscription.value.subscription?.expires_at
                      ? "Until " +
                        new Date(
                          subscription.value.subscription.expires_at,
                        ).toLocaleDateString()
                      : "Active membership"
                    : "No active membership"}
            </p>
          </div>
          <Link className="web-cta" href="/love/membership">
            Plan
          </Link>
        </section>
        <div className="settings-list">
          {[
            ["Edit profile", "/love/edit", "user", ""],
            ["Passcode lock", "/love/passcode", "lock", locked ? "On" : "Off"],
            [
              "Verification",
              "/love/verify",
              "lock",
              verification?.value?.status?.replaceAll("_", " ").toLowerCase() ||
                "",
            ],
            ["Payments", "/love/payments", "wallet", ""],
            ["Privacy & terms", "/love/policies", "settings", ""],
          ].map(([label, href, icon, status]) => (
            <Link key={href} href={href}>
              <Icon
                name={icon as "user" | "lock" | "wallet" | "settings"}
                size={18}
              />
              <strong>{label}</strong>
              <small>{status}</small>
              <Icon name="arrow" size={16} />
            </Link>
          ))}
        </div>
        {locked && (
          <button
            className="love-lock-button"
            onClick={() => window.dispatchEvent(new Event("eventis-love-lock"))}
          >
            <Icon name="lock" size={17} />
            Lock FindLove
          </button>
        )}
      </div>
    </div>
  );
}
export function Love({ section = "", id }: { section?: string; id?: string }) {
  const [direction, choose] = useState("incoming"),
    [v, update] = useState(0);
  if (["membership", "wallet", "payments"].includes(section))
    return (
      <>
        <Result<{
          account_type: string;
          has_active_subscription: boolean;
          subscription?: { expires_at?: string };
        }>
          path="/findlove/subscription"
          version={v}
        >
          {(r) => (
            <section className="web-panel">
              <h2>My membership</h2>
              <p>
                {r.account_type} ·{" "}
                {r.has_active_subscription ? "Active" : "No active plan"}{" "}
                {r.subscription?.expires_at &&
                  "until " +
                    new Date(r.subscription.expires_at).toLocaleDateString()}
              </p>
              {!r.has_active_subscription && (
                <ActionForm
                  label="Change account type"
                  submit={async (f) => {
                    await api("/findlove/account-type", "PATCH", {
                      account_type: f.get("account"),
                    });
                    update((n) => n + 1);
                  }}
                >
                  <label>
                    Account type
                    <select defaultValue={r.account_type} name="account">
                      <option value="public">Public</option>
                      <option value="private">Private</option>
                    </select>
                  </label>
                </ActionForm>
              )}
            </section>
          )}
        </Result>
        <Payments platform="findlove" checkout={section === "membership"} />
      </>
    );
  if (section === "passcode")
    return (
      <Result<{ id: string }> path="/auth/me">
        {(u) => (
          <>
            <ActionForm
              label="Set passcode"
              success="Passcode saved for this browser."
              submit={async (f) => {
                const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
                localStorage.setItem(
                  "@findlove_passcode_v1:" + u.id,
                  JSON.stringify({
                    version: 1,
                    salt,
                    hash: await hash(u.id, salt, String(f.get("pin"))),
                    updatedAt: new Date().toISOString(),
                  }),
                );
              }}
            >
              <Pin />
            </ActionForm>
            <details>
              <summary>Remove passcode</summary>
              <ActionForm
                label="Remove this browser’s passcode"
                success="Passcode removed."
                submit={async (f) => {
                  const key = "@findlove_passcode_v1:" + u.id,
                    raw = localStorage.getItem(key);
                  if (!raw) throw new Error("No passcode is set.");
                  const rec = JSON.parse(raw);
                  if (
                    (await hash(u.id, rec.salt, String(f.get("pin")))) !==
                    rec.hash
                  )
                    throw new Error("Incorrect passcode.");
                  localStorage.removeItem(key);
                }}
              >
                <Pin />
              </ActionForm>
            </details>
          </>
        )}
      </Result>
    );
  if (section === "policies")
    return (
      <Links
        items={[
          ["FindLove terms", "/legal/findloveTerms"],
          ["Privacy notice", "/legal/findlovePrivacy"],
          ["Community guidelines", "/legal/findloveGuidelines"],
        ]}
      />
    );
  if (section === "notifications") return <Notifications love />;
  if (section === "verify")
    return (
      <section className="web-panel">
        <h2>Age verification</h2>
        <Result<{ status: string; rejectionReason?: string } | null>
          path="/findlove/age-verification"
          version={v}
        >
          {(r) => (
            <p>
              {r?.status} {r?.rejectionReason}
            </p>
          )}
        </Result>
        <ActionForm
          label="Submit verification"
          success="Verification submitted."
          submit={async (f) => {
            const front = await upload(f.get("front") as File, "AGE_ID");
            const back = f.get("back") as File;
            await api("/findlove/age-verification", "POST", {
              documentType: f.get("documentType"),
              frontKey: front.key,
              backKey: back?.size ? (await upload(back, "AGE_ID")).key : null,
              dateOfBirth: f.get("dob"),
              adultConfirmed: f.get("adult") === "on",
            });
            update((v) => v + 1);
          }}
        >
          <label>
            Document type
            <select name="documentType">
              <option value="NATIONAL_ID">National ID</option>
              <option value="PASSPORT">Passport</option>
            </select>
          </label>
          <Field
            label="Front of document"
            type="file"
            accept="image/*"
            name="front"
          />
          <Field
            label="Back of document"
            type="file"
            accept="image/*"
            name="back"
            required={false}
          />
          <Field name="dob" label="Date of birth" type="date" />
          <label>
            <input type="checkbox" name="adult" required /> I confirm I am 18 or
            older.
          </label>
        </ActionForm>
      </section>
    );
  if (section === "create") return <Editor />;
  if (section === "me" || section === "edit")
    return (
      <Result<Profile | null> path="/findlove/profile">
        {(p) =>
          p ? (
            section === "edit" ? (
              <Editor profile={p} />
            ) : (
              <LoveAccount profile={p} />
            )
          ) : (
            <Link href="/love/create">Create your profile</Link>
          )
        }
      </Result>
    );
  if (section === "connections" || section === "connected")
    return (
      <>
        <label>
          Connections
          <select value={direction} onChange={(e) => choose(e.target.value)}>
            {["incoming", "outgoing", "accepted"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <Result<List<Connection>>
          path={"/findlove/connections?direction=" + direction}
          version={v}
        >
          {(r) =>
            r.items.length ? (
              r.items.map((c) => (
                <article key={c.id} className="web-panel">
                  <strong>{c.otherProfile?.username}</strong>
                  <p>{c.message}</p>
                  {direction === "accepted" ? (
                    <Link href={"/love/chat/" + c.otherProfile.id}>
                      Message
                    </Link>
                  ) : null}
                  <div className="web-actions">
                    {(direction === "incoming"
                      ? ["ACCEPTED", "DECLINED"]
                      : ["REMOVED"]
                    ).map((status) => (
                      <ActionForm
                        key={status}
                        label={
                          {
                            ACCEPTED: "Accept",
                            DECLINED: "Decline",
                            REMOVED: "Remove",
                          }[status] || status
                        }
                        submit={async () => {
                          await api("/findlove/connections/" + c.id, "PATCH", {
                            status,
                          });
                          update((v) => v + 1);
                        }}
                      />
                    ))}
                  </div>
                </article>
              ))
            ) : (
              <EmptyState
                icon="heart"
                title={"No " + direction + " connections"}
              />
            )
          }
        </Result>
      </>
    );
  if (section === "messages" || (section === "chat" && id))
    return <LoveChat id={section === "chat" ? id : undefined} />;
  if (section && /^[a-f0-9-]{36}$/i.test(section))
    return (
      <Result<Profile> path={"/findlove/profiles/" + section}>
        {(p) => <ProfileCard p={p} />}
      </Result>
    );
  return <Discover />;
}
