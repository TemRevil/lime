import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { Pool } from "pg";
import { isOwnerEmail } from "./dashboard/owner";

/**
 * Better Auth owns the dashboard's sign-in: Google is the only provider
 * (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET from the Google Cloud console), and
 * exactly one account is allowed - DASHBOARD_EMAIL. Its user/session/account/
 * verification tables live in the same Supabase Postgres database as the rest
 * of the site, reached directly with DATABASE_URL (server only) rather than
 * through the public Data API.
 *
 * The first Google sign-in creates the owner account implicitly; the
 * `user.create` hook refuses any other email, so a second account can never
 * exist.
 */
const globalForAuth = globalThis as unknown as { limeAuthPool?: Pool };

function authPool(): Pool {
  globalForAuth.limeAuthPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5, // one owner, so keep serverless connection use small
  });
  return globalForAuth.limeAuthPool;
}

export function createAuth() {
  return betterAuth({
    database: authPool(),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? "",
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days, as long as the session it replaces
      updateAge: 60 * 60 * 24, // extend at most once a day
    },
    databaseHooks: {
      user: {
        create: {
          // Belt and braces: even a valid Google account cannot create a second user.
          before: async (user) => isOwnerEmail(user.email, process.env.DASHBOARD_EMAIL),
        },
      },
    },
    plugins: [nextCookies()], // nextCookies must stay last
  });
}

let cached: ReturnType<typeof createAuth> | null = null;

/** Lazily built so a missing env var shows the setup notice instead of crashing the page. */
export function getAuth() {
  cached ??= createAuth();
  return cached;
}
