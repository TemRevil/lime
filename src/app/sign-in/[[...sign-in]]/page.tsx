import { Suspense } from "react";
import type { Metadata } from "next";
import { loginAction } from "../actions";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

/** Owner password sign-in for /dashboard. Native form: works instantly, no JS or email round-trip. */
async function SignInContent({ searchParams }: PageProps<"/sign-in/[[...sign-in]]">) {
  const { error, next } = await searchParams;
  const configured = Boolean(process.env.DASHBOARD_PASSWORD?.trim());

  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      <div style={{ width: "min(420px, 100%)" }}>
        <h1 className={styles.title} style={{ marginBottom: 8 }}>
          Dashboard sign-in
        </h1>
        {!configured ? (
          <p className={styles.sub}>
            Set <code>DASHBOARD_PASSWORD</code> in <code>.env.local</code> first — see docs/dashboard-projects.md.
          </p>
        ) : (
          <>
            <p className={styles.sub} style={{ marginBottom: 20 }}>
              Owner only. One password, instant sign-in, valid for 30 days.
            </p>
            <form action={loginAction} style={{ display: "grid", gap: 14 }}>
              {typeof next === "string" && <input type="hidden" name="next" value={next} />}
              <div className={styles.field}>
                <label htmlFor="password">Dashboard password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  autoComplete="current-password"
                  autoFocus
                  className={styles.input}
                />
              </div>
              {error && (
                <p role="alert" className={styles.error}>
                  Wrong password. Try again.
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
