"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { api } from "./api";
import { ActionForm, Field, Links, Member, Result, useData } from "./ui";
import { Artwork, EmptyState, PageIntro } from "./presentation";
import { EventisDualHeartIcon, Icon } from "./icons";
import { Payments } from "./organiser";
import { LoveChat } from "./love-chat";
import { ChatDialog, ChatPopover } from "./chat-controls";
import {
  FindLoveOnboarding,
  FindLoveSplash,
  LoveAgeVerification,
} from "./love-onboarding";
import { FindLoveCreateProfile, type LoveProfileData } from "./love-create";
import { LoveSwipeDeck } from "./love-deck";
import type { List } from "./events";

type Profile = LoveProfileData;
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
  ["Connect", "/love"],
  ["Connections", "/love/connections"],
  ["Messages", "/love/messages"],
  ["Me", "/love/me"],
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
  const raw =
    typeof window !== "undefined"
      ? localStorage.getItem("@findlove_passcode_v1:" + id)
      : null;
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
  const isOnboarding = path === "/love/onboarding";
  return (
    <div
      className={
        "love-space" +
        (isChat ? " love-chat-space" : "") +
        (path.startsWith("/love/chat/") ? " has-love-thread" : "") +
        (isOnboarding ? " is-onboarding-view" : "")
      }
    >
      {!isOnboarding && (
        <div className="love-title-row">
          <EventisDualHeartIcon size={30} />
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
      )}
      <Member>
        <Result<{ id: string }> path="/auth/me">
          {(u) => (
            <LockedArea key={u.id} id={u.id}>
              {!isOnboarding && (
                <>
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
                </>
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

function ProfileCard({ p }: { p: Profile }) {
  const photos = (p.photos || []).filter(
    (photo) => photo.url && /^(https?:\/\/|\/[^/])/i.test(photo.url),
  );
  const primary =
    photos.find((photo) => photo.role === "PROFILE" || photo.position === 0) ||
    photos[0];
  const cover = photos.find((photo) => photo !== primary) || primary;
  return (
    <article className="love-profile">
      <div className="love-portrait">
        {cover ? (
          <img src={cover.url} alt={p.username} loading="lazy" />
        ) : (
          <div className="portrait-fallback">
            <span>{p.username?.[0]?.toUpperCase() || <Icon name="user" />}</span>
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
            {p.interests.slice(0, 6).map((interest) => (
              <span key={interest}>{interest}</span>
            ))}
          </div>
        )}
      </div>
      <div className="love-actions">
        <ActionForm
          icon="peoplePlus"
          label="Connect"
          success="Connection requested."
          submit={() =>
            api("/findlove/connections", "POST", { profileId: p.id })
          }
        />
        <ActionForm
          icon="heart"
          label="Like"
          success="Like sent."
          submit={() => api("/findlove/likes", "POST", { profileId: p.id })}
        />
      </div>
    </article>
  );
}

function Discover() {
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const onboarding = useData<{ step: string }>("/findlove/onboarding");
  const params = new URLSearchParams({ page: String(page), ...filters });
  const discoverResult = useData<List<Profile>>(
    onboarding?.value?.step === "complete"
      ? "/findlove/discover?" + params
      : null,
  );

  if (!onboarding) return <FindLoveSplash />;
  if (onboarding.error) {
    return (
      <p role="alert">{onboarding.error.message}</p>
    );
  }

  const step = onboarding.value?.step;
  if (step !== "complete") {
    return <FindLoveOnboarding step={step} returning />;
  }

  const activeFilterCount = Object.keys(filters).length;

  return (
    <div className="love-connect-view">
      <div className="love-connect-toolbar">
        <h2>Connect</h2>
        <button
          type="button"
          className="love-filter-pill"
          onClick={() => setFilterOpen(true)}
        >
          <Icon name="settings" size={15} />
          <span>Filters{activeFilterCount ? ` · ${activeFilterCount}` : ""}</span>
        </button>
      </div>

      {!discoverResult ? (
        <FindLoveSplash />
      ) : discoverResult.error ? (
        <p role="alert">{discoverResult.error.message}</p>
      ) : (
        <LoveSwipeDeck
          profiles={discoverResult.value?.items || []}
          onExhausted={() => {
            if (
              discoverResult.value &&
              page * discoverResult.value.limit < discoverResult.value.total
            ) {
              setPage((p) => p + 1);
            }
          }}
        />
      )}

      <ChatDialog
        title="Discovery filters"
        open={filterOpen}
        close={() => setFilterOpen(false)}
      >
        <ActionForm
          key={JSON.stringify(filters)}
          label="Apply filters"
          submit={async (f) => {
            if (
              f.get("minAge") &&
              f.get("maxAge") &&
              Number(f.get("minAge")) > Number(f.get("maxAge"))
            )
              throw new Error("Minimum age must be less than maximum age.");
            setFilters(
              Object.fromEntries(
                Array.from(f)
                  .filter(([, value]) => String(value).trim())
                  .map(([key, value]) => [key, String(value).trim()]),
              ),
            );
            setPage(1);
            setFilterOpen(false);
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
        {activeFilterCount > 0 && (
          <button
            type="button"
            className="web-button"
            style={{ marginTop: 12 }}
            onClick={() => {
              setFilters({});
              setPage(1);
              setFilterOpen(false);
            }}
          >
            Clear filters
          </button>
        )}
      </ChatDialog>
    </div>
  );
}

function profileCompleteness(p: Profile) {
  const checks = [
    Boolean(p.username),
    Boolean(p.photos?.length >= 2),
    Boolean(p.bio && p.bio.trim().length >= 10),
    Boolean(p.interests && p.interests.length >= 5),
    Boolean(p.relationshipGoal),
    Boolean(p.city || p.country),
    Boolean(p.occupation),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

/** Open-canvas Midnight Obsidian (#07070B) + Vivid Rose (#FF1F6B) Me Tab */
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
    typeof window !== "undefined" &&
    !!user &&
    !!localStorage.getItem("@findlove_passcode_v1:" + user.id);

  const photos = (profile.photos || []).filter(
    (photo) => photo.url && /^(https?:\/\/|\/[^/])/i.test(photo.url),
  );
  const primary =
    photos.find((photo) => photo.role === "PROFILE" || photo.position === 0) ||
    photos[0];
  const cover = photos.find((photo) => photo !== primary) || primary;
  const completeness = profileCompleteness(profile);

  return (
    <div className="love-me-canvas">
      {/* Full-bleed cover fading into #07070B obsidian */}
      <div className="love-me-cover">
        {cover ? (
          <img src={cover.url} alt="" />
        ) : (
          <div className="love-me-cover-fallback" />
        )}
        <div className="love-me-cover-fade" />
      </div>

      <div className="love-me-inner">
        <header className="love-me-hero">
          <div className="love-me-avatar-wrap">
            <Artwork
              className="avatar-art love-me-avatar"
              src={primary?.url}
              initial={profile.username?.[0]}
              icon="user"
            />
          </div>
          <h1>
            {profile.username}, {profile.age}
          </h1>
          {(profile.city || profile.country) && (
            <p className="love-me-loc">
              <Icon name="pin" size={14} />
              <span>
                {[profile.city, profile.country].filter(Boolean).join(", ")}
              </span>
            </p>
          )}
        </header>

        {/* Profile completeness bar */}
        <section className="love-me-completeness">
          <div className="love-me-completeness-row">
            <span>Profile completeness</span>
            <strong>{completeness}%</strong>
          </div>
          <div className="love-progress-track">
            <div
              className="love-progress-fill"
              style={{ width: `${completeness}%` }}
            />
          </div>
        </section>

        {/* Open About & Interests preview */}
        {profile.bio && (
          <section className="love-me-open-block">
            <h3>About</h3>
            <p>{profile.bio}</p>
          </section>
        )}

        {!!profile.interests?.length && (
          <section className="love-me-open-block">
            <h3>Interests</h3>
            <div className="love-deck-chips">
              {profile.interests.map((interest) => (
                <span key={interest}>{interest}</span>
              ))}
            </div>
          </section>
        )}

        {/* Translucent membership strip — bare diamond icon, zero circular background */}
        <section className="love-membership-strip">
          <Icon name="diamond" size={22} />
          <div>
            <strong>
              {subscription?.value?.account_type
                ? `${subscription.value.account_type} membership`
                : "FindLove Membership"}
            </strong>
            <small>
              {subscription?.error
                ? "Membership status unavailable"
                : !subscription
                  ? "Loading membership…"
                  : subscription.value?.has_active_subscription
                    ? subscription.value.subscription?.expires_at
                      ? "Active until " +
                        new Date(
                          subscription.value.subscription.expires_at,
                        ).toLocaleDateString()
                      : "Active membership"
                    : "Unlock unlimited connections"}
            </small>
          </div>
          <Link className="love-strip-cta" href="/love/membership">
            Manage
          </Link>
        </section>

        {/* Open hairline settings rows — bare icons, no card box */}
        <nav className="love-hairline-settings" aria-label="FindLove settings">
          {(
            [
              ["Edit profile", "/love/edit", "user", ""],
              ["Passcode lock", "/love/passcode", "lock", locked ? "On" : "Off"],
              [
                "Verification",
                "/love/verify",
                "shield",
                verification?.value?.status
                  ?.replaceAll("_", " ")
                  .toLowerCase() || "",
              ],
              ["Payments", "/love/payments", "wallet", ""],
              ["Privacy & terms", "/love/policies", "settings", ""],
            ] as const
          ).map(([label, href, icon, status]) => (
            <Link key={href} href={href} className="love-hairline-row">
              <Icon name={icon} size={18} />
              <strong>{label}</strong>
              {status && <small>{status}</small>}
              <Icon name="arrow" size={15} />
            </Link>
          ))}
        </nav>

        {locked && (
          <button
            type="button"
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

  if (section === "onboarding") {
    return <FindLoveOnboarding returning />;
  }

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
            <section className="love-open-section">
              <h2>My membership</h2>
              <p className="web-muted">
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
  if (section === "verify") return <LoveAgeVerification />;
  if (section === "create") return <FindLoveCreateProfile />;
  if (section === "me" || section === "edit")
    return (
      <Result<Profile | null> path="/findlove/profile">
        {(p) =>
          p ? (
            section === "edit" ? (
              <FindLoveCreateProfile profile={p} />
            ) : (
              <LoveAccount profile={p} />
            )
          ) : (
            <FindLoveOnboarding step="profile" returning={false} />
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
