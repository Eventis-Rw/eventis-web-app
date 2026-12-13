"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, upload } from "./api";
import { Icon, type IconName } from "./icons";
import { CustomDobPicker } from "./love-onboarding";

/** Feature flag: Phone OTP verification disabled until OTP provider is ready */
const ENABLE_FINDLOVE_PHONE_OTP = false;

const DRAFT_KEY = "@findlove_profile_draft_v1";

export type LoveProfileData = {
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

const INTEREST_OPTIONS = [
  "Live Music",
  "Travel",
  "Fine Dining",
  "Art & Design",
  "Tech",
  "Fitness",
  "Coffee",
  "Cinema",
  "Reading",
  "Nightlife",
  "Outdoors",
  "Photography",
  "Fashion",
  "Gaming",
  "Startups",
  "Sports",
  "Dancing",
  "Cooking",
  "Volunteering",
  "Festivals",
];

const CHARACTER_HOBBIES = [
  "Early bird",
  "Night owl",
  "Spontaneous",
  "Deep thinker",
  "Creative soul",
  "Homebody",
  "Adventure seeker",
  "Dog lover",
  "Bookworm",
  "Foodie",
  "Fitness first",
  "Music collector",
];

const WHY_HERE_OPTIONS: {
  value: string;
  label: string;
  caption: string;
  icon: IconName;
}[] = [
  {
    value: "LONG_TERM",
    label: "Long-term relationship",
    caption: "Building something meaningful and lasting",
    icon: "heart",
  },
  {
    value: "MARRIAGE",
    label: "Marriage",
    caption: "Looking for a life partner",
    icon: "ring",
  },
  {
    value: "SHORT_TERM",
    label: "Short-term dating",
    caption: "Seeing where the chemistry goes",
    icon: "coffee",
  },
  {
    value: "FRIENDSHIP",
    label: "Friendship",
    caption: "Meeting genuine new people around events",
    icon: "people",
  },
  {
    value: "CASUAL",
    label: "Casual",
    caption: "Keeping things light and fun",
    icon: "music",
  },
  {
    value: "NOT_SURE",
    label: "Still figuring it out",
    caption: "Open to authentic connections",
    icon: "compass",
  },
];

type DraftState = {
  username: string;
  dateOfBirth: string;
  gender: string;
  interestedIn: string;
  country: string;
  city: string;
  occupation: string;
  phone: string;
  bio: string;
  interests: string[];
  relationshipGoal: string;
  characters: string[];
};

const TOTAL_STEPS = 6;

export function FindLoveCreateProfile({
  profile,
}: {
  profile?: LoveProfileData;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [savedIndicator, setSavedIndicator] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [phoneVerifying, setPhoneVerifying] = useState(false);

  const [draft, setDraft] = useState<DraftState>(() => {
    const base: DraftState = {
      username: profile?.username || "",
      dateOfBirth: profile?.dateOfBirth?.slice(0, 10) || "",
      gender: profile?.gender || "MAN",
      interestedIn: profile?.interestedIn || "EVERYONE",
      country: profile?.country || "Rwanda",
      city: profile?.city || "",
      occupation: profile?.occupation || "",
      phone: "",
      bio: profile?.bio || "",
      interests: profile?.interests || [],
      relationshipGoal: profile?.relationshipGoal || "",
      characters: [],
    };
    if (!profile && typeof window !== "undefined") {
      try {
        const stored = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null");
        if (stored && typeof stored === "object") {
          return { ...base, ...stored };
        }
      } catch {}
    }
    return base;
  });

  const [primaryPhoto, setPrimaryPhoto] = useState<File | null>(null);
  const [primaryPreview, setPrimaryPreview] = useState<string | null>(
    profile?.photos?.find((p) => p.role === "PROFILE" || p.position === 0)
      ?.url ||
      profile?.photos?.[0]?.url ||
      null,
  );
  const [extraPhotos, setExtraPhotos] = useState<File[]>([]);
  const [extraPreviews, setExtraPreviews] = useState<string[]>(
    (profile?.photos || [])
      .slice(1, 4)
      .map((p) => p.url)
      .filter(Boolean),
  );

  const autosaveTimer = useRef<number | null>(null);

  function markAutosaved() {
    if (profile) return;
    setSavedIndicator("Autosaved");
    if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    autosaveTimer.current = window.setTimeout(() => setSavedIndicator(""), 1500);
  }

  // Autosave draft cleanly to localStorage
  useEffect(() => {
    if (profile) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {}
  }, [draft, profile]);

  useEffect(() => {
    return () => {
      if (autosaveTimer.current) window.clearTimeout(autosaveTimer.current);
    };
  }, []);

  function patch<K extends keyof DraftState>(key: K, value: DraftState[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    markAutosaved();
  }

  function toggleChip(key: "interests" | "characters", value: string) {
    setDraft((prev) => {
      const list = prev[key];
      const next = list.includes(value)
        ? list.filter((item) => item !== value)
        : [...list, value];
      return { ...prev, [key]: next };
    });
    markAutosaved();
  }

  const totalPhotoCount =
    (primaryPhoto ? 1 : primaryPreview ? 1 : 0) +
    (extraPhotos.length || extraPreviews.length);

  const isStepValid = (() => {
    switch (step) {
      case 0:
        return (
          (Boolean(profile) || draft.username.trim().length >= 2) &&
          Boolean(draft.dateOfBirth) &&
          Boolean(draft.country.trim())
        );
      case 1:
        return Boolean(profile)
          ? true
          : Boolean(primaryPhoto) && totalPhotoCount >= 2;
      case 2:
        return draft.bio.trim().length >= 12;
      case 3:
        return draft.interests.length >= 5;
      case 4:
        return Boolean(draft.relationshipGoal);
      case 5:
        return draft.characters.length >= 1;
      default:
        return true;
    }
  })();

  async function finishProfile() {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const combinedInterests = Array.from(
        new Set([...draft.interests, ...draft.characters]),
      );
      const body: Record<string, unknown> = {
        dateOfBirth: draft.dateOfBirth,
        gender: draft.gender,
        interestedIn: draft.interestedIn,
        country: draft.country.trim(),
        city: draft.city.trim() || undefined,
        occupation: draft.occupation.trim() || undefined,
        bio: draft.bio.trim(),
        interests: combinedInterests,
        relationshipGoal: draft.relationshipGoal || null,
      };
      if (!profile) {
        body.username = draft.username.trim();
      }

      const filesToUpload: File[] = [];
      if (primaryPhoto) filesToUpload.push(primaryPhoto);
      filesToUpload.push(...extraPhotos);

      if (filesToUpload.length) {
        if (!profile && (filesToUpload.length < 2 || filesToUpload.length > 4)) {
          throw new Error("Please select between 2 and 4 photos.");
        }
        body.photoKeys = await Promise.all(
          filesToUpload.slice(0, 4).map(async (file) => {
            const uploaded = await upload(file, "LOVE_PHOTO");
            return uploaded.key;
          }),
        );
      }

      await api("/findlove/profile", profile ? "PATCH" : "POST", body);
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      router.push("/love/me");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save your profile.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="love-builder-shell">
      {/* Minimalist progress bar — NO explicit "Step 1 of X" numbers */}
      <div className="love-builder-top">
        {step > 0 ? (
          <button
            type="button"
            className="love-builder-back"
            aria-label="Previous"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <Icon name="chevronLeft" size={24} />
          </button>
        ) : (
          <span className="love-builder-back-spacer" />
        )}
        <div className="love-progress-track" aria-hidden="true">
          <div
            className="love-progress-fill"
            style={{ width: `${((step + 1) / TOTAL_STEPS) * 100}%` }}
          />
        </div>
        <span className="love-autosave-pill">{savedIndicator}</span>
      </div>

      <div className="love-builder-body">
        {step === 0 && (
          <div className="love-step-pane">
            <h2>Tell us about yourself</h2>
            <div className="love-open-form">
              {!profile && (
                <label className="love-field-group">
                  <span className="love-field-label">Username</span>
                  <input
                    value={draft.username}
                    onChange={(e) => patch("username", e.target.value)}
                    placeholder="Choose how people know you"
                    required
                  />
                </label>
              )}

              <div className="love-field-group">
                <span className="love-field-label">Date of birth</span>
                <CustomDobPicker
                  value={draft.dateOfBirth}
                  onChange={(val) => patch("dateOfBirth", val)}
                />
              </div>

              <div className="love-two-col">
                <label className="love-field-group">
                  <span className="love-field-label">Gender</span>
                  <select
                    value={draft.gender}
                    onChange={(e) => patch("gender", e.target.value)}
                  >
                    <option value="MAN">Man</option>
                    <option value="WOMAN">Woman</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </select>
                </label>
                <label className="love-field-group">
                  <span className="love-field-label">Interested in</span>
                  <select
                    value={draft.interestedIn}
                    onChange={(e) => patch("interestedIn", e.target.value)}
                  >
                    <option value="EVERYONE">Everyone</option>
                    <option value="WOMEN">Women</option>
                    <option value="MEN">Men</option>
                  </select>
                </label>
              </div>

              <div className="love-two-col">
                <label className="love-field-group">
                  <span className="love-field-label">Country</span>
                  <input
                    value={draft.country}
                    onChange={(e) => patch("country", e.target.value)}
                    placeholder="Rwanda"
                  />
                </label>
                <label className="love-field-group">
                  <span className="love-field-label">City</span>
                  <input
                    value={draft.city}
                    onChange={(e) => patch("city", e.target.value)}
                    placeholder="Kigali"
                  />
                </label>
              </div>

              <label className="love-field-group">
                <span className="love-field-label">Occupation (optional)</span>
                <input
                  value={draft.occupation}
                  onChange={(e) => patch("occupation", e.target.value)}
                  placeholder="Designer, founder, student…"
                />
              </label>

              {/* Inline Phone OTP verification — disabled via feature flag until provider ready */}
              {ENABLE_FINDLOVE_PHONE_OTP && (
                <div className="love-field-group">
                  <span className="love-field-label">Phone number</span>
                  <div className="love-inline-otp">
                    <input
                      type="tel"
                      value={draft.phone}
                      onChange={(e) => patch("phone", e.target.value)}
                      placeholder="+250 7XX XXX XXX"
                    />
                    <button
                      type="button"
                      className="love-inline-verify-btn"
                      disabled={!draft.phone.trim() || phoneVerifying}
                      onClick={() => setPhoneVerifying(true)}
                    >
                      Verify
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="love-step-pane">
            <h2>Add your photos</h2>
            <p className="web-muted">
              Choose a main profile photo plus at least one more photo (2–4
              total).
            </p>
            <div className="love-photo-builder">
              <label className="love-circular-photo-picker">
                <div className="love-circular-photo-preview">
                  {primaryPreview ? (
                    <img src={primaryPreview} alt="Main profile photo" />
                  ) : (
                    <Icon name="camera" size={28} />
                  )}
                </div>
                <input
                  type="file"
                  accept="image/*,image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.currentTarget.files?.[0] || null;
                    if (file) {
                      setPrimaryPhoto(file);
                      setPrimaryPreview(URL.createObjectURL(file));
                    }
                  }}
                />
                <span>
                  {primaryPreview
                    ? "Change profile photo"
                    : "Choose main profile photo"}
                </span>
              </label>

              <div className="love-extra-photos">
                <label className="love-id-drop">
                  <span>Additional photos (1–3)</span>
                  <input
                    type="file"
                    accept="image/*,image/jpeg,image/png,image/webp"
                    multiple
                    onChange={(e) => {
                      const files = Array.from(e.currentTarget.files || []).slice(
                        0,
                        3,
                      );
                      setExtraPhotos(files);
                      setExtraPreviews(
                        files.map((f) => URL.createObjectURL(f)),
                      );
                    }}
                  />
                  <small>
                    {extraPreviews.length
                      ? `${extraPreviews.length} photo${extraPreviews.length === 1 ? "" : "s"} selected`
                      : "Select 1 to 3 gallery photos"}
                  </small>
                </label>
                {extraPreviews.length > 0 && (
                  <div className="love-extra-thumbs">
                    {extraPreviews.map((url, idx) => (
                      <img key={idx} src={url} alt={`Gallery photo ${idx + 2}`} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="love-step-pane">
            <h2>Write your bio</h2>
            <p className="web-muted">
              Share what excites you, your favourite kind of night out, or what
              makes you smile.
            </p>
            <label className="love-field-group">
              <textarea
                rows={5}
                maxLength={500}
                value={draft.bio}
                onChange={(e) => patch("bio", e.target.value)}
                placeholder="A little about you…"
              />
              <small className="web-muted">
                {draft.bio.trim().length} / 500 characters
              </small>
            </label>
          </div>
        )}

        {step === 3 && (
          <div className="love-step-pane">
            <h2>Pick your interests</h2>
            <p className="web-muted">
              Choose at least 5 interests ({draft.interests.length} selected).
            </p>
            <div className="love-chip-grid">
              {INTEREST_OPTIONS.map((item) => {
                const active = draft.interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    className={"love-chip" + (active ? " is-active" : "")}
                    aria-pressed={active}
                    onClick={() => toggleChip("interests", item)}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="love-step-pane">
            <h2>Why are you here?</h2>
            <p className="web-muted">
              Let people know what kind of connection you are looking for.
            </p>
            <div className="love-why-list">
              {WHY_HERE_OPTIONS.map((opt) => {
                const active = draft.relationshipGoal === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={"love-why-row" + (active ? " is-active" : "")}
                    aria-pressed={active}
                    onClick={() => patch("relationshipGoal", opt.value)}
                  >
                    <Icon name={opt.icon} size={20} />
                    <div>
                      <strong>{opt.label}</strong>
                      <small>{opt.caption}</small>
                    </div>
                    {active && <Icon name="check" size={18} />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="love-step-pane">
            <h2>Characters & hobbies</h2>
            <p className="web-muted">
              Pick a few traits that capture your vibe.
            </p>
            <div className="love-chip-grid">
              {CHARACTER_HOBBIES.map((item) => {
                const active = draft.characters.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    className={"love-chip" + (active ? " is-active" : "")}
                    aria-pressed={active}
                    onClick={() => toggleChip("characters", item)}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="love-field-error">
            {error}
          </p>
        )}
      </div>

      <footer className="love-builder-footer">
        {step < TOTAL_STEPS - 1 ? (
          <button
            type="button"
            className="love-primary-pill"
            disabled={!isStepValid}
            onClick={() => setStep((s) => s + 1)}
          >
            Continue
          </button>
        ) : (
          <button
            type="button"
            className="love-primary-pill"
            disabled={!isStepValid || submitting}
            onClick={() => void finishProfile()}
          >
            {submitting
              ? "Saving…"
              : profile
                ? "Save changes"
                : "Finish profile"}
          </button>
        )}
      </footer>
    </section>
  );
}
