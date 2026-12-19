import { Suspense } from "react";
import type { Metadata } from "next";
import { SignInForm } from "@/components/dashboard/SignInForm";
import styles from "@/components/dashboard/projects.module.css";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

function authConfigured() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && key?.trim());
}

/** Owner-only magic-link sign-in for /dashboard (Supabase Auth). */
export default function SignInPage() {
  if (!authConfigured()) {
    return (
      <main className={styles.shell} style={{ marginInlineStart: 0 }}>
        <h1 className={styles.title}>Sign-in is not set up yet</h1>
        <p className={styles.sub}>
          Add the Supabase variables from <code>.env.example</code> first — see docs/dashboard-projects.md.
        </p>
      </main>
    );
  }
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: 24,
      }}
    >
      <div>
        <h1 className={styles.title} style={{ marginBottom: 8 }}>
          Dashboard sign-in
        </h1>
        <p className={styles.sub} style={{ marginBottom: 20 }}>
          Owner only — magic link, no password.
        </p>
        <Suspense fallback={null}>
          <SignInForm />
        </Suspense>
      </div>
    </main>
  );
}
