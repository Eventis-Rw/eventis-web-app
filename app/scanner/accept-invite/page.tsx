"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useState } from "react";

import { acceptScannerInvite, ScannerApiError } from "../scanner-api";

function AcceptInviteForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError("Missing invitation token. Open the link directly from your invitation email.");
      return;
    }
    if (password.length < 8) {
      setError("Choose a password with at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setSaving(true);
    try {
      await acceptScannerInvite(token, password);
      router.replace("/scanner/dashboard");
    } catch (err) {
      setError(
        err instanceof ScannerApiError
          ? err.message
          : "Could not activate scanner account. The link may have expired.",
      );
    } finally {
      setSaving(false);
    }
  };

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
              Activate Staff Access
            </div>
          </div>
        </div>

        <h1 className="text-xl font-bold text-center mb-1">
          Set Your Scanner Password
        </h1>
        <p className="text-sm text-white/60 text-center mb-6">
          Create a strong password (8+ characters) to activate your restricted Ticket Scanner account.
        </p>

        {!token ? (
          <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 px-4 py-3 text-sm text-amber-200 mb-4">
            No activation token found in this link. Ask the event organizer to resend or reset your scanner access.
          </div>
        ) : null}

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
              htmlFor="new-password"
              className="block text-xs font-semibold uppercase tracking-wider text-white/70 mb-1.5"
            >
              New Password
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full h-11 rounded-xl bg-[#1B1B22] border border-white/12 px-3.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#F5B82E]"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="block text-xs font-semibold uppercase tracking-wider text-white/70 mb-1.5"
            >
              Confirm Password
            </label>
            <input
              id="confirm-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat password"
              className="w-full h-11 rounded-xl bg-[#1B1B22] border border-white/12 px-3.5 text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#F5B82E]"
            />
          </div>

          <button
            type="submit"
            disabled={saving || !token}
            className="w-full h-11 rounded-xl bg-[#F5B82E] text-[#141108] font-bold text-sm hover:brightness-105 transition disabled:opacity-60 cursor-pointer"
          >
            {saving ? "Activating…" : "Activate & Open Scanner"}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-white/50">
          Already activated?{" "}
          <Link href="/scanner/login" className="text-[#F5B82E] font-semibold hover:underline">
            Sign in here
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AcceptScannerInvitePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#08080A] text-white flex items-center justify-center">
          <p className="text-sm text-white/60">Loading activation page…</p>
        </div>
      }
    >
      <AcceptInviteForm />
    </Suspense>
  );
}
