"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import styles from "./projects.module.css";

const ERROR_COPY: Record<string, string> = {
  "missing-code": "That sign-in link was incomplete. Request a new one.",
  "sign-in-failed": "That sign-in link has expired or was already used. Request a new one.",
  "not-allowed": "That email is not the owner inbox, so access was refused.",
};

/** Owner magic-link sign-in: Supabase emails a one-time link to /auth/callback. No password to manage. */
export function SignInForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setMessage(null);
    const next = params.get("next");
    const redirectTo = new URL("/auth/callback", window.location.origin);
    if (next?.startsWith("/dashboard")) redirectTo.searchParams.set("next", next);

    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: redirectTo.toString() },
    });
    if (error) {
      setStatus("error");
      setMessage(error.message);
      return;
    }
    setStatus("sent");
  }

  const urlError = params.get("error");
  const shownError = status === "error" ? message : urlError ? (ERROR_COPY[urlError] ?? "Sign-in failed.") : null;

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: 14, width: "min(420px, 100%)" }}>
      <div className={styles.field}>
        <label htmlFor="email">Owner email</label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          className={styles.input}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="mohandamged70m@gmail.com"
        />
        <p className={styles.hint}>Only the owner inboxes can get in. We will email you a one-time sign-in link.</p>
      </div>
      {shownError && (
        <p role="alert" className={styles.error}>
          {shownError}
        </p>
      )}
      {status === "sent" ? (
        <p role="status" className={styles.toast}>
          Check your inbox for the sign-in link.
        </p>
      ) : (
        <button type="submit" className={styles.primary} disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : "Email me a sign-in link"}
        </button>
      )}
    </form>
  );
}
