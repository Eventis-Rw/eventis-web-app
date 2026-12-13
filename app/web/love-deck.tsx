"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { api } from "./api";
import { Icon } from "./icons";
import type { LoveProfileData } from "./love-create";
import { EmptyState } from "./presentation";

export function LoveSwipeDeck({
  profiles,
  onExhausted,
}: {
  profiles: LoveProfileData[];
  onExhausted?: () => void;
}) {
  const [cursor, setCursor] = useState(0);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [exiting, setExiting] = useState<"left" | "right" | null>(null);
  const [status, setStatus] = useState("");
  const startXRef = useRef<number | null>(null);

  if (!profiles.length) {
    return (
      <EmptyState icon="heart" title="No profiles available right now">
        <p className="web-muted">
          Check back soon or adjust your discovery filters.
        </p>
      </EmptyState>
    );
  }

  const current = profiles[cursor % profiles.length];
  const next = profiles.length > 1 ? profiles[(cursor + 1) % profiles.length] : null;

  const validPhotos = (current.photos || []).filter(
    (p) => p.url && /^(https?:\/\/|\/[^/])/i.test(p.url),
  );
  const activePhoto = validPhotos[photoIndex % (validPhotos.length || 1)];

  const nextPhotos = (next?.photos || []).filter(
    (p) => p.url && /^(https?:\/\/|\/[^/])/i.test(p.url),
  );
  const nextPhoto = nextPhotos[0];

  async function advance(action: "pass" | "like" | "connect") {
    if (exiting) return;
    setExiting(action === "pass" ? "left" : "right");
    setDragX(action === "pass" ? -420 : 420);
    setStatus("");

    if (action === "like") {
      api("/findlove/likes", "POST", { profileId: current.id }).catch(() => {});
      setStatus(`Liked ${current.username}`);
    } else if (action === "connect") {
      api("/findlove/connections", "POST", { profileId: current.id }).catch(
        () => {},
      );
      setStatus(`Connection sent to ${current.username}`);
    }

    window.setTimeout(() => {
      setCursor((c) => {
        const nextIdx = c + 1;
        if (nextIdx >= profiles.length && onExhausted) {
          onExhausted();
        }
        return nextIdx;
      });
      setPhotoIndex(0);
      setDragX(0);
      setExiting(null);
    }, 240);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button, a")) return;
    startXRef.current = e.clientX;
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || startXRef.current === null) return;
    setDragX(e.clientX - startXRef.current);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging || startXRef.current === null) return;
    const dx = e.clientX - startXRef.current;
    setDragging(false);
    startXRef.current = null;
    if (dx > 96) {
      void advance("connect");
    } else if (dx < -96) {
      void advance("pass");
    } else {
      setDragX(0);
    }
  }

  function cyclePhoto(e: React.MouseEvent<HTMLDivElement>) {
    if (Math.abs(dragX) > 10 || validPhotos.length <= 1) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const tappedRight = e.clientX - rect.left > rect.width / 2;
    setPhotoIndex((idx) =>
      tappedRight
        ? (idx + 1) % validPhotos.length
        : (idx + validPhotos.length - 1) % validPhotos.length,
    );
  }

  return (
    <div className="love-deck-stage">
      <div className="love-deck-stack">
        {next && (
          <article className="love-deck-card is-underneath" aria-hidden="true">
            {nextPhoto ? (
              <img src={nextPhoto.url} alt="" />
            ) : (
              <div className="love-deck-fallback">
                <span>{next.username?.[0]?.toUpperCase() || "?"}</span>
              </div>
            )}
            <div className="love-deck-scrim" />
          </article>
        )}

        <article
          key={current.id + "-" + cursor}
          className={
            "love-deck-card is-active" +
            (dragging ? " is-dragging" : "") +
            (exiting ? " is-exiting-" + exiting : "")
          }
          style={{
            transform: `translate3d(${dragX}px, ${Math.abs(dragX) * 0.04}px, 0) rotate(${dragX * 0.035}deg)`,
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            setDragging(false);
            setDragX(0);
          }}
          onClick={cyclePhoto}
        >
          {activePhoto ? (
            <img
              src={activePhoto.url}
              alt={current.username}
              draggable={false}
            />
          ) : (
            <div className="love-deck-fallback">
              <span>{current.username?.[0]?.toUpperCase() || "?"}</span>
            </div>
          )}

          <div className="love-deck-scrim" />

          <div className="love-deck-overlay">
            <div className="love-deck-identity">
              <h2>
                <Link href={"/love/" + current.id}>
                  {current.username}, {current.age}
                </Link>
              </h2>
              {(current.city || current.country) && (
                <p className="love-deck-location">
                  <Icon name="pin" size={14} />
                  <span>
                    {[current.city, current.country].filter(Boolean).join(", ")}
                  </span>
                </p>
              )}
              {current.bio && <p className="love-deck-bio">{current.bio}</p>}
              {!!current.interests?.length && (
                <div className="love-deck-chips">
                  {current.interests.slice(0, 4).map((interest) => (
                    <span key={interest}>{interest}</span>
                  ))}
                </div>
              )}
            </div>

            {/* Seamless floating deck controls — Connect uses people + (+) icon instead of heart */}
            <div className="love-deck-controls">
              <button
                type="button"
                className="love-deck-btn is-pass"
                aria-label="Pass"
                onClick={() => void advance("pass")}
              >
                <Icon name="close" size={24} />
              </button>
              <button
                type="button"
                className="love-deck-btn is-connect"
                aria-label="Connect"
                onClick={() => void advance("connect")}
              >
                <Icon name="peoplePlus" size={24} />
              </button>
              <button
                type="button"
                className="love-deck-btn is-like"
                aria-label="Like"
                onClick={() => void advance("like")}
              >
                <Icon name="heart" size={22} />
              </button>
            </div>
          </div>
        </article>
      </div>

      {status && (
        <p className="love-deck-status" role="status">
          {status}
        </p>
      )}
    </div>
  );
}
