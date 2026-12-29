/**
 * The site on this computer's own database, whatever `.env.local` points at.
 *
 *   npm run dev:local            starts the site at http://localhost:3002
 *
 * It reads the local Supabase's address and keys from the CLI, and makes sure the dashboard login in `.env.local`
 * (LOCAL_OWNER_EMAIL, LOCAL_OWNER_PASSWORD) exists there and is an owner. It refuses any database that is not local.
 */
import { execSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type LocalEnv = {
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: string;
  SUPABASE_SECRET_KEY: string;
};

export function localEnv(): LocalEnv {
  const out = execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const read = (name: string) => {
    const value = out.match(new RegExp(`^${name}="?([^"\\r\\n]+)"?`, "m"))?.[1];
    if (!value) throw new Error(`The local Supabase gave no ${name}. Is it running? (npx supabase start)`);
    return value;
  };
  const url = read("API_URL");
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error(`Not a local database: ${url}`);
  return {
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: read("PUBLISHABLE_KEY"),
    SUPABASE_SECRET_KEY: read("SECRET_KEY"),
  };
}

export function localAdmin(env: LocalEnv): SupabaseClient {
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
}

/** Makes the account, or sets its password if it is there, and lists it as an owner if asked. Gives back its id. */
export async function localAccount(env: LocalEnv, email: string, password: string, owner: boolean): Promise<string> {
  const db = localAdmin(env);
  const made = await db.auth.admin.createUser({ email, password, email_confirm: true });
  let id = made.data.user?.id;
  if (!id) {
    const { data, error } = await db.auth.admin.listUsers({ perPage: 1000 });
    if (error) throw error;
    id = data.users.find((u) => u.email === email.toLowerCase())?.id;
    if (!id) throw made.error ?? new Error(`Could not make ${email}`);
    const changed = await db.auth.admin.updateUserById(id, { password });
    if (changed.error) throw changed.error;
  }
  const members = db.from("dashboard_members");
  const { error } = owner ? await members.upsert({ user_id: id }) : await members.delete().eq("user_id", id);
  if (error) throw new Error(error.message);
  return id;
}

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const env = localEnv();
  const { LOCAL_OWNER_EMAIL: email, LOCAL_OWNER_PASSWORD: password } = process.env;
  if (email && password) {
    await localAccount(env, email, password, true);
    console.log(`Dashboard login: ${email}, with LOCAL_OWNER_PASSWORD from .env.local`);
  } else {
    console.log("No dashboard login: set LOCAL_OWNER_EMAIL and LOCAL_OWNER_PASSWORD in .env.local");
  }
  // The process's own variables win over `.env.local`, so the site follows the local database.
  const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "-p", "3002"], {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
  next.on("exit", (code) => process.exit(code ?? 0));
}

// The browser tests import the helpers above; only `node scripts/local.ts` starts the site.
if (/scripts[\\/]local\.ts$/.test(process.argv[1] ?? "")) void main();
