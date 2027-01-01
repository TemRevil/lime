/** What the sign-in form says when the database refuses, in words that say what to do next. */
export function signInMessage(error: { code?: string; status?: number }): string {
  if (error.code === "invalid_credentials") return INVALID_CREDENTIALS;
  if (error.code === "email_not_confirmed") return "Confirm this email first, with the link sent to its inbox.";
  if (error.status === 429) return "Too many tries. Wait a minute, then try again.";
  return "Could not reach the server. Try again in a moment.";
}

export const INVALID_CREDENTIALS = "Wrong email or password.";
export const NOT_CONFIGURED =
  "Dashboard login is not configured. Set LOCAL_OWNER_EMAIL and LOCAL_OWNER_PASSWORD in .env.local.";
export const NOT_A_MEMBER = "This account cannot open the dashboard.";
