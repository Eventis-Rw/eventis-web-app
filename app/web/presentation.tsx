"use client";
import Link from "next/link";
import Image from "next/image";
import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export function Artwork({
  src,
  alt = "",
  icon = "calendar",
  initial,
  className = "",
  priority = false,
}: {
  src?: string | null;
  alt?: string;
  icon?: IconName;
  initial?: string;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState("");
  const url =
    typeof src === "string" && /^(https?:\/\/|\/[^/])/i.test(src) ? src : "";
  return (
    <span className={"artwork " + className}>
      {url && failed !== url ? (
        <img
          src={url}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          onError={() => setFailed(url)}
        />
      ) : (
        <span className="artwork-fallback" aria-label={alt || undefined}>
          {initial || <Icon name={icon} size={30} />}
        </span>
      )}
    </span>
  );
}

export function PageIntro({
  title,
  children,
  art,
}: {
  title: string;
  children?: ReactNode;
  art?: "concert" | "stage" | "love" | "community";
}) {
  return (
    <header className={"page-intro" + (art ? " intro-art intro-" + art : "")}>
      <div>
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}

export function ActionTile({
  href,
  icon,
  title,
  text,
  photo,
}: {
  href: string;
  icon: IconName;
  title: string;
  text?: string;
  photo?: string;
}) {
  return (
    <Link className={"action-tile" + (photo ? " tile-photo" : "")} href={href}>
      {photo && (
        <Image
          src={photo}
          alt=""
          width={640}
          height={300}
          sizes="(max-width:530px) 76px, (max-width:900px) 42vw, 32vw"
        />
      )}
      <span className="tile-body">
        <span className="tile-icon">
          <Icon name={icon} />
        </span>
        <span className="tile-copy">
          <strong>{title}</strong>
          {text && <small>{text}</small>}
        </span>
        <Icon name="arrow" size={18} />
      </span>
    </Link>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: IconName;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-symbol">
        <Icon name={icon} size={28} />
      </span>
      <h3>{title}</h3>
      {text && (
        <p style={{ maxWidth: 340, margin: "6px auto 12px", color: "#94a3b8", fontSize: 14, lineHeight: 1.5 }}>
          {text}
        </p>
      )}
      {children}
    </div>
  );
}
