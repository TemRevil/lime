import Link from "next/link";
import { isAdmin, missingDashboardEnv } from "@/lib/dashboard/admin";
import styles from "./projects.module.css";

/** Shown instead of the dashboard until Supabase env vars exist (names only, never values). */
export async function DashboardGate({ children }: { children: React.ReactNode }) {
  const missing = missingDashboardEnv();
  if (missing.length > 0) {
    return (
      <div className={styles.shell}>
        <h1 className={styles.title}>Dashboard not set up yet</h1>
        <div className={styles.notice}>
          <p>Add these to <code>.env.local</code> (see <code>docs/dashboard-projects.md</code>), then restart <code>npm run dev</code>:</p>
          <ul>
            {missing.map((name) => (
              <li key={name}>
                <code>{name}</code>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }
  if (!(await isAdmin())) {
    return (
      <div className={styles.shell}>
        <h1 className={styles.title}>Owner sign-in required</h1>
        <div className={styles.notice}>
          <p>This dashboard is only for the allowlisted owner account.</p>
          <p>
            <Link href="/sign-in" className={styles.primary}>
              Sign in
            </Link>
          </p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
