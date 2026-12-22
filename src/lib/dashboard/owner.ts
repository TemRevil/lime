/**
 * The dashboard has exactly one owner. `DASHBOARD_EMAIL` names it; any other
 * email is refused even with a valid session (see `lib/dashboard/admin.ts`),
 * and the account-creation hook only ever accepts it (see `lib/auth.ts`).
 */
export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

/** True only when `email` is the configured owner. An unset owner matches nobody. */
export function isOwnerEmail(email: string | null | undefined, owner: string | null | undefined): boolean {
  const ownerEmail = normalizeEmail(owner);
  return ownerEmail.length > 0 && normalizeEmail(email) === ownerEmail;
}
