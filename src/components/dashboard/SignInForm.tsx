"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, type SignInState } from "@/app/dashboard/actions";
import { BrushFilters, Marked } from "@/components/brush/Brush";
import styles from "./signIn.module.css";

const START: SignInState = { email: "", error: "" };

/** The dashboard's door: the title on a stroke of accent paint, as the site marks its words, and the two fields under it. */
export function SignInForm() {
  const [state, action, busy] = useActionState(signIn, START);
  return (
    <main id="main" className={styles.screen}>
      <BrushFilters />
      <div className={styles.column}>
        <h1 className={styles.title}>
          <Marked kind="swipe" brush="paint" color="#cdff41" seed={4} delay={0.2}>
            Sign in
          </Marked>
        </h1>
        <form action={action} className={styles.form}>
          <label className={styles.field}>
            Email
            <input
              name="email"
              type="email"
              autoComplete="username"
              defaultValue={state.email}
              required
              aria-describedby={state.error ? "sign-in-error" : undefined}
            />
          </label>
          <label className={styles.field}>
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              aria-describedby={state.error ? "sign-in-error" : undefined}
            />
          </label>
          {/* Always there, so its arrival is announced. */}
          <p id="sign-in-error" className={styles.error} role="alert">
            {busy ? "" : state.error}
          </p>
          <div className={styles.actions}>
            <button type="submit" className={styles.submit} disabled={busy}>
              {busy ? "Signing in..." : "Sign in"}
            </button>
            <Link href="/" className={styles.back}>
              Back to the site
            </Link>
          </div>
        </form>
      </div>
    </main>
  );
}
