"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api, upload } from "./api";
import { EventisDualHeartIcon, Icon } from "./icons";
import { Result } from "./ui";

/** Dual-tone Amber-Gold (#F5B82E) & Vivid Rose (#FF1F6B) ripple heartbeat preloader */
export function FindLoveSplash({ label }: { label?: string }) {
  return (
    <div className="love-splash-loader" role="status" aria-live="polite">
      <div className="love-heartbeat-rig" aria-hidden="true">
        <span className="love-ripple love-ripple-gold" />
        <span className="love-ripple love-ripple-rose" />
        <div className="love-heartbeat-core">
          <EventisDualHeartIcon size={54} />
        </div>
      </div>
      {label && <p>{label}</p>}
    </div>
  );
}

/** Balanced Vivid Rose (#FF1F6B) -> Midnight Obsidian (#07070B) onboarding hero */
export function FindLoveOnboarding({
  step,
  returning = true,
}: {
  step?: string;
  returning?: boolean;
}) {
  const href =
    step === "verification"
      ? "/love/verify"
      : step === "profile"
        ? "/love/create"
        : step === "membership"
          ? "/love/membership"
          : "/love/verify";

  const ctaLabel =
    step === "verification"
      ? "Verify your age"
      : step === "profile"
        ? "Create your profile"
        : step === "membership"
          ? "Choose membership"
          : "Continue";

  return (
    <section className="love-onboarding-stage">
      <header className="love-onboarding-top">
        <Link
          href="/"
          className="love-oversized-back"
          aria-label="Back to Eventis"
        >
          <Icon name="chevronLeft" size={30} />
        </Link>
      </header>

      <div className="love-onboarding-center">
        <div className="love-dual-heart-emblem">
          <EventisDualHeartIcon size={76} />
        </div>
        <h1>
          {returning ? "Welcome back to FindLove" : "Welcome to FindLove"}
        </h1>
      </div>

      <div className="love-onboarding-bottom">
        <Link href={href} className="love-primary-pill">
          {ctaLabel}
        </Link>
      </div>
    </section>
  );
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function CustomDobPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (isoDate: string) => void;
}) {
  const [y, m, d] = (value || "").split("-");
  const [year, setYear] = useState(y || "");
  const [month, setMonth] = useState(m ? String(Number(m)) : "");
  const [day, setDay] = useState(d ? String(Number(d)) : "");

  const currentYear = new Date().getFullYear();
  const years = useMemo(
    () => Array.from({ length: 82 }, (_, i) => currentYear - 18 - i),
    [currentYear],
  );
  const daysInMonth = useMemo(() => {
    if (!month) return 31;
    const yr = Number(year) || 2000;
    return new Date(yr, Number(month), 0).getDate();
  }, [year, month]);

  function emit(nextY: string, nextM: string, nextD: string) {
    if (nextY && nextM && nextD) {
      const clampedDay = Math.min(
        Number(nextD),
        new Date(Number(nextY), Number(nextM), 0).getDate(),
      );
      onChange(
        `${nextY}-${String(nextM).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`,
      );
    } else {
      onChange("");
    }
  }

  return (
    <div className="love-dob-picker">
      <select
        aria-label="Birth month"
        value={month}
        onChange={(e) => {
          setMonth(e.target.value);
          emit(year, e.target.value, day);
        }}
      >
        <option value="">Month</option>
        {MONTHS.map((label, idx) => (
          <option key={label} value={String(idx + 1)}>
            {label}
          </option>
        ))}
      </select>
      <select
        aria-label="Birth day"
        value={day}
        onChange={(e) => {
          setDay(e.target.value);
          emit(year, month, e.target.value);
        }}
      >
        <option value="">Day</option>
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((n) => (
          <option key={n} value={String(n)}>
            {n}
          </option>
        ))}
      </select>
      <select
        aria-label="Birth year"
        value={year}
        onChange={(e) => {
          setYear(e.target.value);
          emit(e.target.value, month, day);
        }}
      >
        <option value="">Year</option>
        {years.map((yr) => (
          <option key={yr} value={String(yr)}>
            {yr}
          </option>
        ))}
      </select>
    </div>
  );
}

function isAtLeast18(isoDate: string) {
  if (!isoDate) return false;
  const dob = new Date(isoDate + "T00:00:00");
  if (Number.isNaN(dob.getTime())) return false;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1;
  return age >= 18;
}

export function LoveAgeVerification() {
  const router = useRouter();
  const [version, setVersion] = useState(0);
  const [docType, setDocType] = useState("NATIONAL_ID");
  const [dob, setDob] = useState("");
  const [adultConfirmed, setAdultConfirmed] = useState(false);
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [frontPreview, setFrontPreview] = useState<string | null>(null);
  const [backPreview, setBackPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const canSubmit =
    Boolean(frontFile) && isAtLeast18(dob) && adultConfirmed && !submitting;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit || !frontFile) return;
    setSubmitting(true);
    setError("");
    try {
      const front = await upload(frontFile, "AGE_ID");
      const backKey = backFile
        ? (await upload(backFile, "AGE_ID")).key
        : null;
      await api("/findlove/age-verification", "POST", {
        documentType: docType,
        frontKey: front.key,
        backKey,
        dateOfBirth: dob,
        adultConfirmed: true,
      });
      setSubmitted(true);
      setVersion((v) => v + 1);
      // Smooth automatic advance without a jarring blocking overlay
      window.setTimeout(() => {
        router.push("/love/create");
      }, 650);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit verification.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="love-open-section love-verify-flow">
      <div className="love-open-head">
        <h2>Confirm your age</h2>
        <p className="web-muted">
          FindLove is for adults 18 and older. Your ID is reviewed privately and
          never shown on your profile.
        </p>
      </div>

      <Result<{ status: string; rejectionReason?: string } | null>
        path="/findlove/age-verification"
        version={version}
      >
        {(r) =>
          r?.status ? (
            <div className="love-verify-status-line">
              <Icon name="shield" size={18} />
              <span>
                Status:{" "}
                <strong>{r.status.replaceAll("_", " ").toLowerCase()}</strong>
                {r.rejectionReason ? ` · ${r.rejectionReason}` : ""}
              </span>
            </div>
          ) : null
        }
      </Result>

      <form className="love-open-form" onSubmit={handleSubmit}>
        <div className="love-field-group">
          <span className="love-field-label">Date of birth</span>
          <CustomDobPicker value={dob} onChange={setDob} />
          {dob && !isAtLeast18(dob) && (
            <small className="love-field-error">
              You must be at least 18 years old to use FindLove.
            </small>
          )}
        </div>

        <label className="love-field-group">
          <span className="love-field-label">Document type</span>
          <select
            value={docType}
            onChange={(e) => setDocType(e.target.value)}
          >
            <option value="NATIONAL_ID">National ID</option>
            <option value="PASSPORT">Passport</option>
          </select>
        </label>

        <div className="love-id-uploads">
          <label className="love-id-drop">
            <span>Front of document</span>
            <input
              type="file"
              accept="image/*,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0] || null;
                if (frontPreview) URL.revokeObjectURL(frontPreview);
                setFrontFile(file);
                setFrontPreview(file ? URL.createObjectURL(file) : null);
              }}
            />
            {frontPreview ? (
              <img src={frontPreview} alt="Front of document preview" />
            ) : (
              <small>Choose photo</small>
            )}
          </label>

          <label className="love-id-drop">
            <span>Back of document (optional)</span>
            <input
              type="file"
              accept="image/*,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0] || null;
                if (backPreview) URL.revokeObjectURL(backPreview);
                setBackFile(file);
                setBackPreview(file ? URL.createObjectURL(file) : null);
              }}
            />
            {backPreview ? (
              <img src={backPreview} alt="Back of document preview" />
            ) : (
              <small>Optional photo</small>
            )}
          </label>
        </div>

        <label className="love-confirm-check">
          <input
            type="checkbox"
            checked={adultConfirmed}
            onChange={(e) => setAdultConfirmed(e.target.checked)}
          />
          <span>I confirm I am 18 years or older.</span>
        </label>

        {error && (
          <p role="alert" className="love-field-error">
            {error}
          </p>
        )}
        {submitted && (
          <p role="status" className="love-autosave-note">
            Verification submitted — taking you to your profile…
          </p>
        )}

        <button
          type="submit"
          className="love-primary-pill"
          disabled={!canSubmit}
        >
          {submitting
            ? "Submitting…"
            : submitted
              ? "Continuing…"
              : "Continue"}
        </button>
      </form>
    </section>
  );
}
