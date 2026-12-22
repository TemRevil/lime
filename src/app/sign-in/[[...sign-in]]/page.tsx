import { Suspense } from "react";
import type { Metadata } from "next";
import { loginAction } from "../actions";
import { missingDashboardEnv } from "@/lib/dashboard/env";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

/** Owner sign-in for /dashboard: one allowlisted email + password, handled by Better Auth. */
async function SignInContent({ searchParams }: PageProps<"/sign-in/[[...sign-in]]">) {
  const { error, next } = await searchParams;
  const missing = missingDashboardEnv();

  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      <div style={{ width: "min(420px, 100%)" }}>
        <h1 className={styles.title} style={{ marginBottom: 8 }}>
          Dashboard sign-in
        </h1>
        {missing.length > 0 ? (
          <>
            <p className={styles.sub}>Set these in <code>.env.local</code> first, then restart <code>npm run dev</code>:</p>
            <ul className={styles.sub}>
              {missing.map((name) => (
                <li key={name}>
                  <code>{name}</code>
                </li>
              ))}
            </ul>
            <p className={styles.sub}>
              See <code>docs/dashboard-projects.md</code> for where each value comes from.
            </p>
          </>
        ) : (
          <>
            <p className={styles.sub} style={{ marginBottom: 20 }}>
              Owner only: one email has access. Sessions last 30 days.
            </p>
            <form action={loginAction} style={{ display: "grid", gap: 14 }}>
              {typeof next === "string" && <input type="hidden" name="next" value={next} />}
              <div className={styles.field}>
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoFocus
                  className={styles.input}
                />
              </div>
              <div className={styles.field}>
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  className={styles.input}
                />
              </div>
              {error && (
                <p role="alert" className={styles.error}>
                  Wrong email or password. Try again.
                </p>
              )}
              <button type="submit" className={styles.primary}>
                Sign in
              </button>
            </form>
          </>
        )}
      </div>
    </main>
  );
}

export default function SignInPage(props: PageProps<"/sign-in/[[...sign-in]]">) {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <SignInContent {...props} />
    </Suspense>
  );
}
