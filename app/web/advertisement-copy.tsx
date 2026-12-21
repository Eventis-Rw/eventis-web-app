"use client";

import { useState } from "react";
import { Icon } from "./icons";

export function AdvertisementPromoCode({ code }: { code: string }) {
  const [message, setMessage] = useState("");

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Copied");
    } catch {
      setMessage("Copy failed. Select the code and copy it manually.");
    }
  }

  return (
    <div className="advertisement-promo-code">
      <code>{code}</code>
      <button type="button" onClick={() => void copyCode()}>
        Copy
      </button>
      <span aria-live="polite">{message}</span>
    </div>
  );
}

export function AdvertisementShareButton({ title }: { title: string }) {
  const [message, setMessage] = useState("");

  async function shareAdvertisement() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setMessage("Link copied");
      }
    } catch {
      setMessage("Unable to share this ad right now.");
    }
  }

  return (
    <div className="advertisement-share">
      <button
        type="button"
        aria-label="Share advertisement"
        onClick={() => void shareAdvertisement()}
      >
        <Icon name="share" size={17} />
      </button>
      <span aria-live="polite">{message}</span>
    </div>
  );
}
