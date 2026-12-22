import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { Pool } from "pg";
import { isOwnerEmail } from "./dashboard/owner";

/**
 * Better Auth owns the dashboard's sign-in: one owner account (email +
 * password, hashed with scrypt into the `account` table) and httpOnly session
 * cookies. Its user/session/account/verification tables live in the same
 * Supabase Postgres database as the rest of the site, reached directly with
 * DATABASE_URL (server only) rather than through the public Data API.
 *
 * The owner account is created once by `npm run auth:setup` (scripts/setup-owner.mts);
 * afterwards sign-up is disabled and only DASHBOARD_EMAIL is ever accepted.
 */
const globalForAuth = globalThis as unknown as { limeAuthPool?: Pool };

function authPool(): Pool {
  globalForAuth.limeAuthPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 5, // one owner, so keep serverless connection use small
  });
  return globalForAuth.limeAuthPool;
}

export type CreateAuthOptions = {
  /** Only the one-off owner setup script turns this on; the app never accepts sign-ups. */
  allowSignUp?: boolean;
  /** Off in plain Node (the setup script), where `next/headers` has no request to read. */
  withNextCookies?: boolean;
};

export function createAuth({ allowSignUp = false, withNextCookies = true }: CreateAuthOptions = {}) {
  return betterAuth({
    database: authPool(),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.BETTER_AUTH_URL,
    emailAndPassword: {
      enabled: true,
      disableSignUp: !allowSignUp,
      minPasswordLength: 16, // the owner account is the only one: make it hard to guess
      maxPasswordLength: 128,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30, // 30 days, as long as the session it replaces
      updateAge: 60 * 60 * 24, // extend at most once a day
    },
    databaseHooks: {
      user: {
        create: {
          // Belt and braces: even an enabled sign-up cannot create a second account.
          before: async (user) => isOwnerEmail(user.email, process.env.DASHBOARD_EMAIL),
        },
      },
    },
    plugins: withNextCookies ? [nextCookies()] : [], // nextCookies must stay last
  });
}

let cached: ReturnType<typeof createAuth> | null = null;

/** Lazily built so a missing env var shows the setup notice instead of crashing the page. */
export function getAuth() {
  cached ??= createAuth();
  return cached;
}
