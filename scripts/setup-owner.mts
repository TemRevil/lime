/**
 * Creates the one owner account the dashboard accepts.
 *
 *   npm run auth:setup
 *
 * Reads `.env.local` (DASHBOARD_EMAIL, DATABASE_URL, BETTER_AUTH_SECRET), asks
 * for the password without echoing it, and lets Better Auth hash it into the
 * `account` table. Run it once per database; sign-up is disabled in the app,
 * so this script is the only way an account can exist.
 */
import { stdin, stdout } from "node:process";
import { createAuth } from "../src/lib/auth";

async function askHidden(question: string): Promise<string> {
  stdout.write(question);
  return new Promise((resolve) => {
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          // Ctrl+C
          stdin.setRawMode(false);
          stdout.write("\n");
          process.exit(130);
        }
        if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        value += char;
      }
    };
    stdin.on("data", onData);
  });
}

try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local: already-exported env vars work too (CI, a shell with the values set).
}

const email = process.env.DASHBOARD_EMAIL?.trim();
if (!email) {
  console.error("DASHBOARD_EMAIL is missing from .env.local.");
  process.exit(1);
}
if (!process.env.DATABASE_URL?.trim()) {
  console.error("DATABASE_URL is missing from .env.local.");
  process.exit(1);
}
if (!process.env.BETTER_AUTH_SECRET?.trim()) {
  console.error("BETTER_AUTH_SECRET is missing from .env.local.");
  process.exit(1);
}

if (!stdin.isTTY && !process.env.DASHBOARD_SETUP_PASSWORD) {
  console.error("No terminal to ask for the password: set DASHBOARD_SETUP_PASSWORD to pass it non-interactively.");
  process.exit(1);
}

const password = process.env.DASHBOARD_SETUP_PASSWORD ?? (await askHidden(`Password for ${email}: `));
const confirm = process.env.DASHBOARD_SETUP_PASSWORD ?? (await askHidden("Confirm password: "));
if (password !== confirm) {
  console.error("Passwords do not match.");
  process.exit(1);
}
if (password.length < 16) {
  console.error("Use at least 16 characters.");
  process.exit(1);
}

const auth = createAuth({ allowSignUp: true, withNextCookies: false });
try {
  const result = await auth.api.signUpEmail({ body: { email, password, name: "Owner" } });
  console.log(`Owner ${result.user.email} created. Sign in at /sign-in.`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  if (/already exists/i.test(message)) {
    console.log("An owner account already exists; nothing changed. To reset the password, delete the owner's rows first (see docs/dashboard-projects.md).");
  } else {
    console.error(message);
    process.exitCode = 1;
  }
}
// The pg pool keeps the event loop alive; this is a one-shot script.
process.exit(process.exitCode ?? 0);
