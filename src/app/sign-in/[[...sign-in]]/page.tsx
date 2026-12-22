import { Suspense } from "react";
import type { Metadata } from "next";
import { loginAction } from "../actions";
import { missingDashboardEnv } from "@/lib/dashboard/env";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

/** Owner sign-in for /dashboard: Google is the only provider, and only the allowlisted email is accepted. */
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
              Owner only: one Google account has access. Sessions last 30 days.
            </p>
            <form action={loginAction} style={{ display: "grid", gap: 14 }}>
              {typeof next === "string" && <input type="hidden" name="next" value={next} />}
              {error && (
                <p role="alert" className={styles.error}>
                  Google sign-in failed. Try again.
                </p>
              )}
              <button type="submit" className={styles.primary}>
                Continue with Google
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
