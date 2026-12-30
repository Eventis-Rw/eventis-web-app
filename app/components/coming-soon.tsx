"use client";

import Link from "next/link";
import { useState } from "react";
import { EvieChatDrawer } from "./evie-chat";
import { HandsParticleCanvas } from "./hands-particle-canvas";
import "./coming-soon.css";

export const LEGAL_FOOTER_LINKS: { label: string; href: string }[] = [
  { label: "Privacy Policy", href: "/legal/privacy" },
  { label: "Terms & Conditions", href: "/legal/terms" },
  { label: "Cancellation Policy", href: "/legal/refunds" },
  { label: "Help Center", href: "/help" },
  { label: "Cookie Policy", href: "/legal/cookies" },
  { label: "Community Guidelines", href: "/legal/guidelines" },
  { label: "Organiser Terms", href: "/legal/organiser" },
  { label: "Find Love Terms", href: "/legal/findloveTerms" },
  { label: "Find Love Privacy", href: "/legal/findlovePrivacy" },
  { label: "Find Love Guidelines", href: "/legal/findloveGuidelines" },
];

export function GetAppModal({
  open,
  onClose,
  testingPhase = false,
}: {
  open: boolean;
  onClose: () => void;
  testingPhase?: boolean;
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="get-app-title"
      className="cs-modal-backdrop"
      onClick={onClose}
    >
      <div className="cs-modal" onClick={(event) => event.stopPropagation()}>
        <div className="cs-modal-head">
          <div>
            {testingPhase ? (
              <span className="cs-modal-badge">
                <span className="cs-modal-badge-dot" aria-hidden="true" />
                Available in testing phase
              </span>
            ) : null}
            <h2 id="get-app-title" className="cs-modal-title">
              {testingPhase ? "Eventis Web is in Testing" : "Get the Eventis App"}
            </h2>
            <p className="cs-modal-desc">
              {testingPhase
                ? "Eventis Web is currently available in testing phase. Download the Eventis mobile app on iOS and Android to get started right away."
                : "Discover events, join live rooms, and connect on iOS and Android while Eventis Web is in development."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="cs-icon-close"
          >
            ✕
          </button>
        </div>

        <div className="cs-store-grid">
          <a
            href="https://apps.apple.com"
            target="_blank"
            rel="noreferrer"
            className="cs-store-btn"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.62-.75 1.04-1.8 0.92-2.85-.9.04-2 .6-2.65 1.35-.58.66-1.09 1.73-.95 2.76.99.08 2.04-.51 2.68-1.26z" />
            </svg>
            <span>
              <small>Download on the</small>
              <strong>App Store</strong>
            </span>
          </a>

          <a
            href="https://play.google.com"
            target="_blank"
            rel="noreferrer"
            className="cs-store-btn"
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M3.609 1.814L13.793 12 3.61 22.186a2.03 2.03 0 0 1-.61-1.465V3.279c0-.585.228-1.119.609-1.465zm11.255 11.257l2.257 2.257-11.458 6.51 9.201-8.767zm2.257-2.257L14.864 8.56 5.663 3.328l11.458 6.486zm1.189 1.189l2.793 1.587c.725.412.725 1.085 0 1.497l-2.793 1.587-2.115-2.336 2.115-2.335z" />
            </svg>
            <span>
              <small>Get it on</small>
              <strong>Google Play</strong>
            </span>
          </a>
        </div>
      </div>
    </div>
  );
}

export function EventisWordmark() {
  return (
    <span className="cs-wordmark" aria-label="Eventis">
      <svg
        viewBox="8 0 128 126"
        fill="none"
        aria-hidden="true"
        className="cs-wordmark-e"
      >
        <circle cx="108" cy="13" r="11" fill="#FFFFFF" />
        <path
          fill="#FFFFFF"
          fillRule="evenodd"
          d="M63 28c-27 0-47 19-47 46s20 46 47 46c21 0 37-11 47-28l-18-9c-6 12-16 19-29 19-16 0-27-9-30-23l50-1 47-47c5-5 0-12-6-9L91 42C83 33 74 28 63 28Zm-29 35c4-13 14-20 29-20 12 0 21 6 25 17l-54 3Z"
        />
      </svg>
      <span className="cs-wordmark-rest" aria-hidden="true">
        ventis
      </span>
    </span>
  );
}

export function LegalFooter({ activeHref }: { activeHref?: string }) {
  const year = new Date().getFullYear();

  return (
    <footer className="cs-footer" aria-label="Legal and support documents">
      <div className="cs-pillars">
        {LEGAL_FOOTER_LINKS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`cs-footer-link${activeHref === item.href ? " is-active" : ""}`}
          >
            {item.label}
          </Link>
        ))}
      </div>
      <p className="cs-copyright">
        © {year} Eventis{" "}
        <span className="cs-copyright-sep" aria-hidden>
          |
        </span>{" "}
        All rights reserved.
      </p>
    </footer>
  );
}

export function ComingSoonLanding() {
  const [appModalMode, setAppModalMode] = useState<"closed" | "app" | "testing">(
    "closed",
  );
  const [evieOpen, setEvieOpen] = useState(false);

  return (
    <div className="cs-root">
      {/* Slim Top Rides App Announcement Banner */}
      <a
        href="https://www.rides.rw/download"
        target="_blank"
        rel="noopener noreferrer"
        className="cs-rides-banner"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/media/rides-logo.png" alt="Rides" className="cs-rides-logo" />
        <span className="cs-rides-sep" aria-hidden>
          ·
        </span>
        <span className="cs-rides-text">
          Heading out? Move smoothly to your next event with Rides.
        </span>
        <span className="cs-rides-cta">Get Rides App Now</span>
      </a>

      {/* Top Minimal Header */}
      <header className="cs-header">
        <Link href="/" className="cs-brand" style={{ textDecoration: "none" }}>
          <EventisWordmark />
        </Link>

        <nav aria-label="Primary navigation" className="cs-header-center">
          <Link href="/contact" className="cs-nav-link-back">
            Contact Us
          </Link>
        </nav>

        <div className="cs-header-right">
          <button
            type="button"
            onClick={() => setAppModalMode("app")}
            className="cs-header-cta"
          >
            Get App
          </button>
        </div>
      </header>

      {/* Center Hero Stage with Interactive Halftone Dot-Matrix Particle Hands */}
      <main className="cs-hero">
        <div aria-hidden className="cs-artwork-wrap">
          <HandsParticleCanvas />
        </div>

        <div className="cs-hero-copy">
          <h1 className="cs-headline">
            <span className="cs-headline-muted">Building the Next</span>
            <span className="cs-headline-strong">Eventis Connection.</span>
          </h1>

          <p className="cs-motto">Connecting people with possibilities.</p>

          <div className="cs-hero-actions">
            <div className="cs-hero-btn-wrap">
              <button
                type="button"
                aria-describedby="get-started-testing-tip"
                onClick={() => setAppModalMode("testing")}
                className="cs-hero-btn cs-hero-btn-primary"
              >
                <span>Get Started</span>
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14" />
                  <path d="m12 5 7 7-7 7" />
                </svg>
              </button>
              <span
                id="get-started-testing-tip"
                role="tooltip"
                className="cs-hero-tooltip"
              >
                <span className="cs-hero-tooltip-dot" aria-hidden="true" />
                Available in testing phase
              </span>
            </div>

            <button
              type="button"
              onClick={() => setEvieOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={evieOpen}
              className="cs-hero-btn cs-hero-btn-secondary"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="cs-hero-evie-icon"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>Chat with Evie</span>
            </button>
          </div>
        </div>
      </main>

      {/* Bottom Legal & Help Center Links Strip */}
      <LegalFooter />

      {/* Minimal Get App Modal */}
      <GetAppModal
        open={appModalMode !== "closed"}
        testingPhase={appModalMode === "testing"}
        onClose={() => setAppModalMode("closed")}
      />

      {/* Interactive Evie Assistant Chat Drawer */}
      <EvieChatDrawer
        open={evieOpen}
        onClose={() => setEvieOpen(false)}
        onOpenGetApp={() => setAppModalMode("app")}
      />
    </div>
  );
}
