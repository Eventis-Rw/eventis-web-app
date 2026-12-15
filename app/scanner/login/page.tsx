"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";

import {
  exchangeExistingEventisSession,
  getScannerMe,
  getScannerToken,
  loginScanner,
  ScannerApiError,
} from "../scanner-api";

export default function ScannerLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasEventisSession, setHasEventisSession] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const existingJwt =
          typeof window !== "undefined" ? localStorage.getItem("@eventis_jwt") : null;
        if (active) setHasEventisSession(Boolean(existingJwt));

        if (getScannerToken()) {
          await getScannerMe();
          if (active) {
            router.replace("/scanner/dashboard");
            return;
          }
        }
      } catch {
        // Not signed in yet
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter both your email address and scanner password.");
      return;
    }
    setLoading(true);
    try {
      await loginScanner(email, password);
      router.replace("/scanner/dashboard");
    } catch (err) {
      setError(
        err instanceof ScannerApiError
          ? err.message
          : "Could not sign in. Check your email and password.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleContinueWithEventis = async () => {
    const jwt = localStorage.getItem("@eventis_jwt");
    if (!jwt) return;
    setError(null);
    setLoading(true);
    try {
      await exchangeExistingEventisSession(jwt);
      router.replace("/scanner/dashboard");
    } catch (err) {
      setError(
        err instanceof ScannerApiError
          ? err.message
          : "Your Eventis account does not have scanner access yet.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-[#08080A] text-white flex items-center justify-center">
        <p className="text-sm text-white/60">Checking scanner session…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#08080A] text-white flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-[#131317] border border-white/10 rounded-2xl p-7 shadow-2xl">
        <div className="flex items-center justify-center gap-3 mb-6">
          <Image src="/media/eventis.png" alt="Eventis" width={36} height={36} />
          <div>
            <div className="text-lg font-extrabold tracking-tight text-white">
              Eventis Scanner
            </div>
            <div className="text-xs font-semibold uppercase tracking-widest text-[#F5B82E]">
              Ticket Check-In Portal
            </div>
          </div>
        </div>

        <h1 className="text-xl font-bold text-center mb-1">
          Staff Sign In
        </h1>
        <p className="text-sm text-white/60 text-center mb-6">
          Sign in with your assigned Eventis Ticket Scanner credentials to verify tickets at the door.
        </p>

        {error ? (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-red-500/15 border border-red-400/40 px-4 py-3 text-sm text-red-200"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="scanner-email"
              className="block text-xs font-semibold uppercase tracking-wider text-white/70 mb-1.5"
            >
              Staff Email
            </label>
            <input
              id="scanner-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="usher@venue.rw"
              className="w-full h-11 rounded-xl bg-[#1B1B22] border border-white/12 px-3.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#F5B82E]"
            />
          </div>

          <div>
            <label
              htmlFor="scanner-password"
              className="block text-xs font-semibold uppercase tracking-wider text-white/70 mb-1.5"
            >
              Password
            </label>
            <input
              id="scanner-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your scanner password"
              className="w-full h-11 rounded-xl bg-[#1B1B22] border border-white/12 px-3.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#F5B82E]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-[#F5B82E] text-[#141108] font-bold text-sm hover:brightness-105 transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? "Signing in…" : "Open Ticket Scanner"}
          </button>
        </form>

        {hasEventisSession ? (
          <div className="mt-4 pt-4 border-t border-white/10">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleContinueWithEventis()}
              className="w-full h-11 rounded-xl bg-[#F5B82E]/12 border border-[#F5B82E]/35 text-[#F5B82E] font-semibold text-sm hover:bg-[#F5B82E]/20 transition disabled:opacity-60 cursor-pointer"
            >
              Continue with My Signed-In Eventis Account
            </button>
          </div>
        ) : null}

        <div className="mt-6 text-center text-xs text-white/45 space-y-1">
          <p>First time scanning? Open the activation link in your invitation email to set your password.</p>
          <p>
            <Link href="/" className="text-[#F5B82E] hover:underline">
              Back to Eventis Home
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
