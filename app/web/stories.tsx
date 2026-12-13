"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Icon } from "./icons";
import { Artwork } from "./presentation";
import { useData, useToken } from "./ui";

type Story = {
  id: string;
  user_id: string;
  organisation_id?: string | null;
  owner: { id: string; name: string; avatar_url?: string | null };
  media_url: string | null;
  media_type: "image" | "video" | "text";
  caption: string | null;
  fit?: "contain" | "cover";
  background?: string;
  overlays?: {
    id: string;
    text: string;
    x: number;
    y: number;
    color: string;
    size: number;
    style: string;
  }[];
  event_id?: string | null;
  created_at: string;
  expires_at: string;
};
type StoryGroup = {
  id: string;
  name: string;
  avatar?: string | null;
  own: boolean;
  items: Story[];
};

export function Stories() {
  const token = useToken();
  return <StoryTray key={token || "guest"} signedIn={!!token} />;
}

function StoryTray({ signedIn }: { signedIn: boolean }) {
  const [version, setVersion] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [viewed, setViewed] = useState<Set<string>>(() => new Set());
  const feed = useData<Story[]>(signedIn ? "/statuses/feed" : null, version);
  const mine = useData<Story[]>(signedIn ? "/statuses/me" : null, version);
  const person = useData<{ displayName?: string; avatarUrl?: string }>(
    signedIn ? "/auth/me" : null,
  );
  const mineIds = new Set(mine?.value?.map((story) => story.id));
  const loading = signedIn && (!feed || !mine);
  const error = feed?.error || mine?.error;

  useEffect(() => {
    function refresh() {
      if (document.visibilityState !== "visible") return;
      setNow(Date.now());
      setVersion((n) => n + 1);
    }
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      clearInterval(timer);
    };
  }, []);

  const unique = new Map(
    [...(mine?.value || []), ...(feed?.value || [])].map((story) => [
      story.id,
      story,
    ]),
  );
  const grouped = new Map<string, StoryGroup>();
  for (const story of unique.values()) {
    if (
      Date.parse(story.expires_at) <= now ||
      !Number.isFinite(Date.parse(story.expires_at))
    )
      continue;
    const id = story.organisation_id || story.user_id || story.owner.id;
    let group = grouped.get(id);
    if (!group) {
      group = {
        id,
        name: story.owner.name || "Eventis member",
        avatar: story.owner.avatar_url,
        own: false,
        items: [],
      };
      grouped.set(id, group);
    }
    group.own ||= mineIds.has(story.id);
    group.items.push(story);
  }
  const groups = Array.from(grouped.values());
  for (const group of groups)
    group.items.sort(
      (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at),
    );
  groups.sort(
    (a, b) =>
      Number(b.own) - Number(a.own) ||
      Date.parse(b.items.at(-1)!.created_at) -
        Date.parse(a.items.at(-1)!.created_at),
  );
  const stories = groups.flatMap((group) => group.items);
  const activeIndex = stories.findIndex((story) => story.id === activeId);
  const active = stories[activeIndex];
  const hasOwn = groups.some((group) => group.own);
  const createHref = signedIn
    ? "/business/create-story"
    : "/auth/login?next=%2Fbusiness%2Fcreate-story";

  function open(story: Story) {
    setActiveId(story.id);
    setViewed((current) => new Set(current).add(story.id));
    if (signedIn && !mineIds.has(story.id))
      void api(
        "/statuses/" + encodeURIComponent(story.id) + "/views",
        "POST",
      ).catch(() => {});
  }

  return (
    <section className="story-section" aria-label="Stories">
      <h2>Stories</h2>
      <div className="story-strip">
        {!hasOwn && (
          <Link
            className="story-item story-create"
            href={createHref}
            aria-label="Add your story"
          >
            <span className="story-ring story-ring-create">
              <Artwork
                className="story-avatar"
                src={person?.value?.avatarUrl}
                initial={person?.value?.displayName?.[0]}
                icon="user"
              />
              <span className="story-add-badge">
                <Icon name="plus" size={14} />
              </span>
            </span>
            <span>Your story</span>
          </Link>
        )}
        {groups.map((group) => {
          const unseen = group.items.some((story) => !viewed.has(story.id));
          return (
            <div className="story-item" key={group.id}>
              <button
                className="story-open"
                aria-label={
                  (group.own ? "Your story" : group.name + " stories") +
                  (unseen ? ", unwatched" : ", watched")
                }
                onClick={() =>
                  open(
                    group.items.find((story) => !viewed.has(story.id)) ||
                      group.items[0],
                  )
                }
              >
                <span
                  className={
                    "story-ring" + (unseen ? "" : " story-ring-viewed")
                  }
                >
                  <Artwork
                    className="story-avatar"
                    src={group.avatar}
                    initial={group.name[0]}
                    icon="user"
                  />
                </span>
                <span>{group.own ? "Your story" : group.name}</span>
              </button>
              {group.own && (
                <Link
                  href={createHref}
                  className="story-add-badge"
                  aria-label="Add to your story"
                >
                  <Icon name="plus" size={14} />
                </Link>
              )}
            </div>
          );
        })}
        {loading && !groups.length ? (
          <div className="story-loading" role="status">
            <span className="sr-only">Loading stories…</span>
            {[0, 1, 2].map((i) => (
              <span className="story-skeleton" key={i} aria-hidden="true">
                <span />
                <span />
              </span>
            ))}
          </div>
        ) : !stories.length && !error ? (
          <p className="story-empty">
            {signedIn
              ? "Share a moment with your community."
              : "Sign in to share your story."}
            <span>Stories stay here for 24 hours.</span>
          </p>
        ) : null}
      </div>
      {error && (
        <div className="story-error" role="alert">
          <span>{error.message}</span>
          <button onClick={() => setVersion((n) => n + 1)}>
            Retry stories
          </button>
        </div>
      )}
      {active && (
        <StoryViewer
          story={active}
          count={stories.length}
          index={activeIndex}
          own={mineIds.has(active.id)}
          previous={
            activeIndex > 0 ? () => open(stories[activeIndex - 1]) : undefined
          }
          next={() =>
            activeIndex + 1 < stories.length
              ? open(stories[activeIndex + 1])
              : setActiveId(null)
          }
          close={() => setActiveId(null)}
        />
      )}
    </section>
  );
}

function StoryViewer({
  story,
  index,
  count,
  own,
  previous,
  next,
  close,
}: {
  story: Story;
  index: number;
  count: number;
  own: boolean;
  previous?: () => void;
  next: () => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const overlays = Array.isArray(story.overlays)
    ? story.overlays
        .filter(
          (item) => item && typeof item.text === "string" && item.text.trim(),
        )
        .slice(0, 8)
    : [];
  const caption = story.caption?.trim();
  const duplicateCaption =
    overlays.map((layer) => layer.text.trim()).join("\n") === caption;
  return (
    <dialog
      ref={dialog}
      className="story-dialog"
      aria-label={"Stories from " + story.owner.name}
      onClose={close}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        )
          dialog.current?.close();
      }}
      onKeyDown={(e) => {
        if (e.target instanceof HTMLVideoElement) return;
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          previous?.();
        }
        if (e.key === "ArrowRight") {
          e.preventDefault();
          next();
        }
      }}
    >
      <header className="story-dialog-heading">
        <Artwork
          className="avatar-art"
          src={story.owner.avatar_url}
          initial={story.owner.name?.[0]}
        />
        <div>
          <strong>{own ? "Your story" : story.owner.name}</strong>
          <small>
            {new Date(story.created_at).toLocaleString(undefined, {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </small>
        </div>
        <button
          aria-label="Close story"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="close" />
        </button>
      </header>
      <div
        className="story-canvas"
        style={{ backgroundColor: story.background || "#101827" }}
      >
        {story.media_url &&
          (story.media_type === "video" ? (
            <video
              key={story.id}
              src={story.media_url}
              controls
              playsInline
              preload="metadata"
              style={{ objectFit: story.fit || "contain" }}
            />
          ) : (
            <Artwork
              key={story.id}
              className={"story-image story-fit-" + (story.fit || "contain")}
              src={story.media_url}
              alt={caption || "Story from " + story.owner.name}
            />
          ))}
        {overlays.map((layer, i) => (
          <span
            key={layer.id || i}
            className={
              "story-overlay" +
              (layer.style === "label" ? " story-overlay-label" : "")
            }
            style={{
              left: `${Math.max(0, Math.min(1, layer.x)) * 100}%`,
              top: `${Math.max(0, Math.min(1, layer.y)) * 100}%`,
              color: layer.color || "#fff",
              fontSize: `${Math.max(1, Math.min(200, layer.size || 24)) / 3.6}cqw`,
              fontWeight: layer.style === "classic" ? 500 : 700,
            }}
          >
            {layer.text}
          </span>
        ))}
        {story.media_type === "text" && !overlays.length && (
          <p className="story-text">{caption}</p>
        )}
      </div>
      {caption &&
        !duplicateCaption &&
        (story.media_type !== "text" || overlays.length > 0) && (
          <p className="story-caption">{caption}</p>
        )}
      {(story.event_id || own) && (
        <div className="story-links">
          {story.event_id && (
            <Link href={"/event/" + encodeURIComponent(story.event_id)}>
              View event
              <Icon name="arrow" size={15} />
            </Link>
          )}
          {own && (
            <Link href="/business/create-story">
              <Icon name="plus" size={15} />
              Add a story
            </Link>
          )}
        </div>
      )}
      <footer className="story-controls">
        <button
          aria-label="Previous story"
          disabled={!previous}
          onClick={previous}
        >
          <Icon name="back" size={18} />
        </button>
        <span aria-live="polite">
          {index + 1} of {count}
        </span>
        <button
          aria-label={index + 1 === count ? "Finish stories" : "Next story"}
          onClick={next}
        >
          <Icon name="arrow" size={18} />
        </button>
      </footer>
    </dialog>
  );
}
