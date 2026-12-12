"use client";
import Link from "next/link";
import { useState } from "react";
import { api, storeTokens, upload, profileUpdated } from "./api";
import { ActionForm, Field, Links, Member, Result, useData } from "./ui";
import { ActionTile, Artwork, PageIntro } from "./presentation";
import { Icon } from "./icons";
import { Notifications } from "./love";
import type { List } from "./events";
type Me = {
  id: string;
  displayName: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  roles: string[];
};
const prefs = [
  "eventRecommendations",
  "categoryUpdates",
  "eventUpdates",
  "savedOrganiserUpdates",
  "promotional",
];
const human = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2");
function Verify({ deletion = false }: { deletion?: boolean }) {
  const [id, setId] = useState(""),
    [done, finish] = useState(false);
  const path = deletion ? "/me/deletion-challenges" : "/phone-verifications";
  if (done)
    return (
      <p role="status">
        {deletion ? "Account deletion requested." : "Phone number verified."}
      </p>
    );
  return id ? (
    <ActionForm
      label={deletion ? "Confirm account deletion" : "Verify phone number"}
      submit={async (f) => {
        await api(path + "/" + id + "/confirm", "POST", {
          code: f.get("code"),
        });
        finish(true);
        if (deletion) storeTokens(null);
      }}
    >
      <label>
        Verification code
        <input required name="code" inputMode="numeric" pattern="[0-9]{6}" />
      </label>
    </ActionForm>
  ) : (
    <ActionForm
      label="Send verification code"
      submit={async (f) => {
        const r = await api<{ id: string }>(
          path,
          "POST",
          deletion
            ? { channel: f.get("channel") }
            : { phone: f.get("phone"), purpose: "SETTINGS" },
        );
        setId(r.id);
      }}
    >
      {deletion ? (
        <label>
          Send code by
          <select name="channel">
            <option>EMAIL</option>
            <option>SMS</option>
          </select>
        </label>
      ) : (
        <Field label="Phone number" type="tel" name="phone" />
      )}
    </ActionForm>
  );
}
function Settings({ section }: { section: string }) {
  const [v, update] = useState(0);
  const orgs = useData<{ items: { id: string }[] }>("/me/organisations")?.value;
  const hasStudio = Boolean(orgs?.items?.length);
  if (section === "notifications") return <Notifications />;
  if (section === "verify-phone" || section === "delete-account")
    return <Verify deletion={section === "delete-account"} />;
  if (
    section === "preferences" ||
    section === "privacy-visibility" ||
    section === "settings"
  )
    return (
      <>
        <Link
          href={hasStudio ? "/organiser" : "/organiser/application"}
          className="profile-organiser-row"
        >
          <Icon name="briefcase" size={19} />
          <div>
            <strong>
              {hasStudio ? "Open Organiser Studio" : "Become an organiser"}
            </strong>
            <small>
              {hasStudio
                ? "Manage events, stories, analytics, and payouts"
                : "Host events, sell tickets, and build your community"}
            </small>
          </div>
          <Icon name="arrow" size={16} />
        </Link>
        <Result<{
          preferredLocation: string;
          language: string;
        }> path="/me/preferences">
          {(p) => (
            <>
              <h2>Event preferences</h2>
              <ActionForm
                label="Save preferences"
                success="Preferences saved."
                submit={(f) =>
                  api("/me/preferences", "PATCH", Object.fromEntries(f))
                }
              >
                <Field
                  name="preferredLocation"
                  label="Preferred location"
                  defaultValue={p.preferredLocation || ""}
                  required={false}
                />
                <Field
                  name="language"
                  label="Language code"
                  defaultValue={p.language || "en"}
                />
              </ActionForm>
            </>
          )}
        </Result>
        <Result<Record<string, boolean>> path="/me/notification-preferences">
          {(n) => (
            <>
              <h2>Notification preferences</h2>
              <ActionForm
                label="Save notifications"
                success="Notification settings saved."
                submit={(f) =>
                  api(
                    "/me/notification-preferences",
                    "PATCH",
                    Object.fromEntries(prefs.map((k) => [k, f.has(k)])),
                  )
                }
              >
                {prefs.map((k) => (
                  <label key={k}>
                    <span>
                      <input type="checkbox" name={k} defaultChecked={n[k]} />{" "}
                      {human(k)}
                    </span>
                  </label>
                ))}
              </ActionForm>
            </>
          )}
        </Result>
      </>
    );
  if (section === "help" || section === "report-problem")
    return (
      <>
        <ActionForm
          label="Send support report"
          reset
          success="Report submitted."
          submit={async (f) => {
            const file = f.get("screenshot") as File;
            await api("/support-reports", "POST", {
              category: f.get("category"),
              description: f.get("description"),
              contactEmail: f.get("email"),
              ...(file.size
                ? {
                    screenshotKey: (await upload(file, "SUPPORT_SCREENSHOT"))
                      .key,
                  }
                : {}),
            });
            update((x) => x + 1);
          }}
        >
          <label>
            Category
            <select name="category">
              {["EVENTS", "PAYMENTS", "ACCOUNT", "SAFETY", "BUG", "OTHER"].map(
                (k) => (
                  <option key={k}>{k}</option>
                ),
              )}
            </select>
          </label>
          <Field
            label="Describe the issue"
            type="textarea"
            name="description"
          />
          <Field label="Contact email" name="email" type="email" />
          <Field
            label="Screenshot (optional)"
            name="screenshot"
            type="file"
            accept="image/*"
            required={false}
          />
        </ActionForm>
        <Result<List<{ id: string; category: string; status: string }>>
          path="/me/support-reports"
          version={v}
        >
          {(r) =>
            r.items.map((x) => (
              <p key={x.id}>
                {x.category} · {x.status}
              </p>
            ))
          }
        </Result>
      </>
    );
  if (section === "security")
    return (
      <div className="tile-grid">
        <ActionTile title="Verify phone" href="/verify-phone" icon="lock" />
        <ActionTile
          title="FindLove passcode"
          href="/love/passcode"
          icon="heart"
        />
        <ActionTile title="Delete account" href="/delete-account" icon="user" />
      </div>
    );
  return (
    <Result<Me> path="/auth/me" version={v}>
      {(p) => (
        <section className="profile-editor">
          <div className="profile-banner" />
          <div className="profile-id">
            <div className="profile-hero-ring">
              <div className="profile-hero-ring-inner">
                <Artwork
                  className="account-avatar"
                  src={p.avatarUrl}
                  initial={p.displayName?.[0]}
                  icon="user"
                />
              </div>
            </div>
            <div>
              <h2>{p.displayName || "My account"}</h2>
              <p>{p.email || p.phone}</p>
            </div>
          </div>

          <Link
            href={hasStudio ? "/organiser" : "/organiser/application"}
            className="profile-organiser-row"
          >
            <Icon name="briefcase" size={19} />
            <div>
              <strong>
                {hasStudio ? "Open Organiser Studio" : "Become an organiser"}
              </strong>
              <small>
                {hasStudio
                  ? "Manage events, stories, analytics, and payouts"
                  : "Host events, sell tickets, and build your community"}
              </small>
            </div>
            <Icon name="arrow" size={16} />
          </Link>

          <h3>Personal details</h3>
          <ActionForm
            label="Save profile"
            success="Profile updated."
            submit={async (f) => {
              if (!(f.get("avatar_image") as File).size)
                f.delete("avatar_image");
              await api("/users/me", "PATCH", f);
              window.dispatchEvent(new Event(profileUpdated));
              update((x) => x + 1);
            }}
          >
            <Field
              label="Display name"
              name="displayName"
              defaultValue={p.displayName || ""}
            />
            <Field
              label="Profile photo"
              name="avatar_image"
              type="file"
              accept="image/*"
              required={false}
            />
          </ActionForm>
        </section>
      )}
    </Result>
  );
}
export function Account({ section = "profile" }: { section?: string }) {
  const title: Record<string, string> = {
    profile: "Your profile",
    settings: "Settings",
    preferences: "Preferences",
    "privacy-visibility": "Privacy and preferences",
    security: "Account security",
    "verify-phone": "Verify phone number",
    "delete-account": "Delete account",
    help: "Help and support",
    "report-problem": "Report a problem",
    notifications: "Notifications",
  };
  return (
    <div>
      <PageIntro title={title[section] || "Your profile"} />
      <Member>
        <div className="workspace-split">
          <Links
            side
            active={
              section === "profile"
                ? "/profile"
                : section === "verify-phone" || section === "delete-account"
                  ? "/security"
                  : undefined
            }
            items={[
              ["Profile", "/profile"],
              ["Tickets", "/tickets"],
              ["Saved events", "/saved-events"],
              ["Preferences", "/preferences"],
              ["Security", "/security"],
              ["Help", "/help"],
            ]}
          />
          <div
            className={
              "web-panel workspace-panel" +
              (section === "profile" ? " account-panel" : "")
            }
          >
            <Settings section={section} />
          </div>
        </div>
      </Member>
    </div>
  );
}
