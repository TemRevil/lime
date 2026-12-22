import { missingDashboardEnv } from "@/lib/dashboard/env";
import styles from "./projects.module.css";

/** Shown instead of the dashboard until the Supabase env vars exist (names only, never values). */
export function DashboardGate({ children }: { children: React.ReactNode }) {
  const missing = missingDashboardEnv();
  if (missing.length === 0) return <>{children}</>;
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
