"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useState } from "react";
import {
  LEGAL_CONTENT,
  type LegalBlock,
  type LegalContentKey,
  type LegalDocument,
} from "@/app/lib/legal-content";
import {
  ComingSoonLanding,
  EventisWordmark,
  GetAppModal,
  LegalFooter,
} from "./coming-soon";
import { WorldMapBackground } from "./world-map-background";
import "./coming-soon.css";

const HELP_FAQS: { q: string; a: string }[] = [
  {
    q: "Where can I use Eventis right now?",
    a: "Eventis is live on mobile for iOS and Android. Our web platform is currently in development while we finalize the desktop experience.",
  },
  {
    q: "How do event tickets and cancellations work?",
    a: "Tickets booked through the Eventis mobile app are delivered straight to your account with a scannable QR code. Refund and cancellation eligibility is outlined in our Cancellation Policy.",
  },
  {
    q: "How does Find Love 18+ verification work?",
    a: "Find Love requires 18+ identity verification and profile photo review before members can connect, keeping Public and Private VIP spaces safe and authentic.",
  },
  {
    q: "How can I delete my account or request data support?",
    a: "You can delete your account directly from Settings inside the Eventis mobile app, or email info@eventis.today for data and privacy requests.",
  },
];

function slugifyHeading(heading: string, index: number): string {
  const base = heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base ? `sec-${base}` : `sec-${index + 1}`;
}

function renderInlineFormatted(text: string) {
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <Fragment key={lineIdx}>
        {lineIdx > 0 ? <br /> : null}
        {parts.map((part, idx) =>
          part.startsWith("**") && part.endsWith("**") ? (
            <strong key={idx} className="cs-doc-strong">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <Fragment key={idx}>{part}</Fragment>
          ),
        )}
      </Fragment>
    );
  });
}

function LegalBlockView({ block }: { block: LegalBlock }) {
  if (block.type === "subheading") {
    return <h3 className="cs-doc-h3">{block.text}</h3>;
  }
  if (block.type === "list") {
    return (
      <ul className="cs-doc-list">
        {block.items.map((item, j) => (
          <li key={j}>{renderInlineFormatted(item)}</li>
        ))}
      </ul>
    );
  }
  if (block.type === "table") {
    const [head, ...rows] = block.rows;
    return (
      <div className="cs-doc-table-wrap">
        <table className="cs-doc-table">
          {head ? (
            <thead>
              <tr>
                {head.map((cell, k) => (
                  <th key={k}>{renderInlineFormatted(cell)}</th>
                ))}
              </tr>
            </thead>
          ) : null}
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, k) => (
                  <td key={k}>{renderInlineFormatted(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return <p className="cs-doc-p">{renderInlineFormatted(block.text)}</p>;
}

function resolveLegalKey(pathname: string): LegalContentKey | null {
  if (pathname === "/privacy-policy") return "privacy";
  if (pathname === "/terms") return "terms";
  if (pathname.startsWith("/legal/")) {
    const slug = pathname.slice("/legal/".length).replace(/\/$/, "");
    if (Object.hasOwn(LEGAL_CONTENT, slug)) {
      return slug as LegalContentKey;
    }
  }
  return null;
}

function LegalFlatReader({ doc }: { doc: LegalDocument }) {
  return (
    <article className="cs-prose cs-prose-centered">
      <header className="cs-prose-head">
        <h1 className="cs-doc-title">{doc.title}</h1>
        <p className="cs-doc-subtitle">{doc.subtitle}</p>
      </header>

      {doc.preamble.length > 0 ? (
        <section className="cs-prose-section is-preamble">
          {doc.preamble.map((block, idx) => (
            <LegalBlockView key={idx} block={block} />
          ))}
        </section>
      ) : null}

      {doc.sections.map((section, idx) => (
        <section
          key={idx}
          id={slugifyHeading(section.heading, idx)}
          className="cs-prose-section"
        >
          <h2 className="cs-doc-h2">{section.heading}</h2>
          {section.blocks.map((block, bIdx) => (
            <LegalBlockView key={bIdx} block={block} />
          ))}
        </section>
      ))}
    </article>
  );
}

function ContactUsSection() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  const isFormReady =
    name.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    message.trim().length >= 5;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFeedback(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setFeedback({ kind: "error", text: "Please enter your name." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFeedback({
        kind: "error",
        text: "Please enter a valid email address.",
      });
      return;
    }
    if (trimmedMessage.length < 5) {
      setFeedback({
        kind: "error",
        text: "Please write a brief message before sending.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/contact-messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          message: trimmedMessage,
          ...(website ? { website } : {}),
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        message?: string;
        error?: { message?: string; fields?: Record<string, string[]> };
        fields?: Record<string, string[]>;
      } | null;

      if (!res.ok) {
        const fieldBag = payload?.fields ?? payload?.error?.fields;
        const firstFieldError = fieldBag
          ? Object.values(fieldBag)
              .flat()
              .find((m): m is string => typeof m === "string" && m.length > 0)
          : null;
        throw new Error(
          firstFieldError ??
            payload?.error?.message ??
            payload?.message ??
            "Could not send your message right now. Please try again.",
        );
      }

      setName("");
      setEmail("");
      setMessage("");
      setWebsite("");
      setFeedback({
        kind: "success",
        text: "Message sent — our team will reply to your email shortly.",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text:
          err instanceof Error
            ? err.message
            : "Could not send your message right now. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="cs-contact-full" aria-labelledby="contact-us-title">
      {/* Embossed dark obsidian continent background */}
      <WorldMapBackground />
      <div aria-hidden className="cs-contact-bg-scrim" />

      {/* Two-column minimal layout matching Eventis obsidian & gold aesthetic */}
      <div className="cs-contact-container">
        <div className="cs-contact-split">
          <div className="cs-contact-overlay">
            <h1 id="contact-us-title" className="cs-contact-heading">
              Contact us
            </h1>
            <p className="cs-contact-lead">
              Have a question or partnership inquiry? Send us a note.
            </p>

            <form
              className="cs-contact-form"
              onSubmit={handleSubmit}
              noValidate
            >
              {/* Silent honeypot field */}
              <input
                type="text"
                name="website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                className="cs-contact-hp"
              />

              <label className="cs-contact-field">
                <span className="cs-contact-field-label">Name</span>
                <input
                  type="text"
                  name="name"
                  required
                  maxLength={120}
                  autoComplete="name"
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={submitting}
                  className="cs-contact-input"
                />
              </label>

              <label className="cs-contact-field">
                <span className="cs-contact-field-label">Email</span>
                <input
                  type="email"
                  name="email"
                  required
                  maxLength={255}
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  className="cs-contact-input"
                />
              </label>

              <label className="cs-contact-field">
                <span className="cs-contact-field-label">Your message</span>
                <textarea
                  name="message"
                  required
                  rows={2}
                  maxLength={5000}
                  placeholder="Tell us how we can help..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  disabled={submitting}
                  className="cs-contact-textarea"
                />
              </label>

              <div className="cs-contact-actions">
                <button
                  type="submit"
                  disabled={submitting}
                  className={`cs-contact-submit${isFormReady ? " is-ready" : ""}`}
                >
                  {submitting ? "Sending..." : "Send"}
                </button>

                {feedback ? (
                  <p
                    role={feedback.kind === "error" ? "alert" : "status"}
                    className={`cs-contact-feedback ${
                      feedback.kind === "success" ? "is-success" : "is-error"
                    }`}
                  >
                    {feedback.text}
                  </p>
                ) : null}
              </div>
            </form>
          </div>

          <aside
            className="cs-contact-side"
            aria-label="Direct contact information"
          >
            <h2 className="cs-contact-info-title">Contact Information</h2>
            <dl className="cs-contact-dl">
              <div className="cs-contact-dl-row">
                <dt>Email</dt>
                <dd>
                  <a
                    href="mailto:info@eventis.today"
                    className="cs-contact-detail-link"
                  >
                    info@eventis.today
                  </a>
                </dd>
              </div>
            </dl>
          </aside>
        </div>
      </div>
    </section>
  );
}

export function DevelopmentGate() {
  const pathname = usePathname() || "/";
  const [appModalOpen, setAppModalOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number>(0);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname]);

  const isHelp = pathname === "/help" || pathname === "/help/";
  const isContact = pathname === "/contact" || pathname === "/contact/";
  const legalKey = resolveLegalKey(pathname);
  const activeHref = isHelp
    ? "/help"
    : isContact
      ? "/contact"
      : legalKey
        ? `/legal/${legalKey}`
        : "";

  if (!isHelp && !isContact && !legalKey) {
    return <ComingSoonLanding />;
  }

  const doc = legalKey ? LEGAL_CONTENT[legalKey] : null;

  return (
    <div className="cs-root">
      {/* Minimal Sticky Top Bar */}
      <header className="cs-doc-topbar">
        <div className="cs-doc-topbar-inner">
          <Link href="/" className="cs-brand" style={{ textDecoration: "none" }}>
            <EventisWordmark />
          </Link>

          <nav aria-label="Primary navigation" className="cs-header-center">
            <Link href="/" className="cs-nav-link-back">
              Home
            </Link>
            {!isContact ? (
              <Link href="/contact" className="cs-nav-link-back">
                Contact Us
              </Link>
            ) : null}
          </nav>

          <div className="cs-header-right">
            <button
              type="button"
              onClick={() => setAppModalOpen(true)}
              className="cs-header-cta"
            >
              Get App
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={isContact ? "cs-contact-main" : "cs-doc-shell"}>
        {isContact ? (
          <ContactUsSection />
        ) : isHelp ? (
          <article className="cs-prose cs-prose-centered">
            <header className="cs-prose-head">
              <p className="cs-prose-meta">Help Center</p>
              <h1 className="cs-doc-title">How can we help?</h1>
              <p className="cs-doc-subtitle">
                Direct answers for Eventis Mobile, ticketing, Organisers, and
                Find Love.
              </p>
            </header>

            <section id="help-faq" className="cs-prose-section">
              <h2 className="cs-doc-h2">Frequently asked questions</h2>
              <div className="cs-accordion">
                {HELP_FAQS.map((item, idx) => {
                  const isOpen = openFaq === idx;
                  return (
                    <div key={item.q} className="cs-accordion-item">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                        className="cs-accordion-trigger"
                      >
                        <span>{item.q}</span>
                        <span aria-hidden className="cs-accordion-icon">
                          {isOpen ? "−" : "+"}
                        </span>
                      </button>
                      {isOpen ? (
                        <p className="cs-accordion-body">{item.a}</p>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>

            <section id="help-contact" className="cs-prose-section">
              <h2 className="cs-doc-h2">Contact</h2>
              <div className="cs-contact-grid">
                <a href="mailto:info@eventis.today" className="cs-contact-row">
                  <span className="cs-contact-label">
                    Support, privacy, safety &amp; legal
                  </span>
                  <span className="cs-contact-value">info@eventis.today</span>
                </a>
                <Link href="/contact" className="cs-contact-row">
                  <span className="cs-contact-label">Direct message</span>
                  <span className="cs-contact-value">
                    Use our Contact Us form
                  </span>
                </Link>
              </div>
            </section>
          </article>
        ) : doc ? (
          <LegalFlatReader doc={doc} />
        ) : null}
      </main>

      <LegalFooter activeHref={activeHref} />
      <GetAppModal open={appModalOpen} onClose={() => setAppModalOpen(false)} />
    </div>
  );
}
