"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, storeTokens, type Tokens } from "./api";
import { getAppleCredential, getGoogleCredential } from "./social";
import { ActionForm, Field } from "./ui";
type Challenge = { challengeId: string; email: string; purpose: string };
export function Login({ register }: { register: boolean }) {
  const router = useRouter(),
    purpose = register ? "register" : "login";
  const [challenge, set] = useState<Challenge | null>(null);
  useEffect(() => {
    try {
      const stored = JSON.parse(
        sessionStorage.getItem("eventis-email-challenge") || "null",
      );
      if (stored?.purpose === purpose) queueMicrotask(() => set(stored));
    } catch {}
  }, [purpose]);
  const finish = (tokens: Tokens) => {
    storeTokens(tokens);
    sessionStorage.removeItem("eventis-email-challenge");
    const next = new URLSearchParams(location.search).get("next");
    router.replace(next && /^\/(?!\/)[a-zA-Z0-9/_-]*$/.test(next) ? next : "/");
  };
  const start = async (f: FormData) => {
    const email = String(f.get("email")).trim();
    const res = await api<{ challengeId: string }>(
      "/auth/email/send-code",
      "POST",
      {
        email,
        purpose,
        ...(register ? { username: String(f.get("username")).trim() } : {}),
      },
    );
    const c = { email, purpose, challengeId: res.challengeId };
    sessionStorage.setItem("eventis-email-challenge", JSON.stringify(c));
    set(c);
  };
  return (
    <div className="auth-layout">
      <div className="auth-scene" aria-hidden="true" />
      <section className="web-auth-card">
        <h1>
          {challenge
            ? "Check your email"
            : register
              ? "Create an account"
              : "Welcome back"}
        </h1>
        {!challenge && (
          <p className="web-auth-caption">
            {register
              ? "Create an account to save events, chat, and use FindLove."
              : "Use the email address linked to your Eventis account."}
          </p>
        )}
        {challenge ? (
          <>
            <p>Enter the six-digit code sent to {challenge.email}.</p>
            <ActionForm
              label="Verify code"
              submit={async (f) => {
                const res = await api<{ tokens: Tokens }>(
                  "/auth/email/verify-code",
                  "POST",
                  {
                    email: challenge.email,
                    challengeId: challenge.challengeId,
                    code: f.get("code"),
                  },
                );
                finish(res.tokens);
              }}
            >
              <label>
                Email code
                <input
                  name="code"
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                />
              </label>
            </ActionForm>
            <button
              onClick={() => {
                sessionStorage.removeItem("eventis-email-challenge");
                set(null);
              }}
            >
              Request another code
            </button>
          </>
        ) : (
          <>
            <ActionForm label="Send email code" submit={start}>
              {register && <Field name="username" label="Username" />}
              <Field name="email" label="Email address" type="email" />
            </ActionForm>
            <div className="web-auth-divider">
              <span>or continue with</span>
            </div>
            <div className="web-social-options">
              {(["Google", "Apple"] as const)
                .filter(
                  (provider) =>
                    provider === "Google" ||
                    process.env.NEXT_PUBLIC_APPLE_SERVICE_ID,
                )
                .map((provider) => (
                  <ActionForm
                    key={provider}
                    label={"Continue with " + provider}
                    submit={async () => {
                      const credential = await (provider === "Google"
                        ? getGoogleCredential()
                        : getAppleCredential());
                      if (credential) {
                        const session = await api<{ tokens: Tokens }>(
                          "/auth/social",
                          "POST",
                          credential,
                        );
                        finish(session.tokens);
                      }
                    }}
                  />
                ))}
            </div>
            <Link href={register ? "/auth/login" : "/auth/register"}>
              {register
                ? "Log in with an existing account"
                : "Create an account"}
            </Link>
          </>
        )}
      </section>
    </div>
  );
}
