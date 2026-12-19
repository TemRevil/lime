/** The only inboxes allowed into /dashboard. Override with ADMIN_EMAILS (comma-separated) in env. */
export const DEFAULT_ADMIN_EMAILS = ["mohandamged70m@gmail.com", "mohandamged70m@icloud.com"] as const;

export function adminEmails(envValue: string | undefined = process.env.ADMIN_EMAILS): string[] {
  const fromEnv = (envValue ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return fromEnv.length > 0 ? fromEnv : [...DEFAULT_ADMIN_EMAILS];
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return adminEmails().includes(email.trim().toLowerCase());
}
