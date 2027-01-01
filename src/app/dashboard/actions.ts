"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_COOKIE_NAME, SESSION_TTL_SECONDS } from "@/lib/auth/config";
import { INVALID_CREDENTIALS, NOT_CONFIGURED } from "@/lib/auth/messages";
import { createSessionToken, verifyOwnerCredentials } from "@/lib/auth/token";

export type SignInState = { email: string; error: string };

export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { email, error: "Enter your email and password." };

  const check = verifyOwnerCredentials(email, password);
  if (!check.ok) {
    return { email, error: check.reason === "unconfigured" ? NOT_CONFIGURED : INVALID_CREDENTIALS };
  }

  const token = createSessionToken();
  if (!token) return { email, error: NOT_CONFIGURED };

  const jar = await cookies();
  jar.set(SESSION_COOKIE_NAME, token, { ...SESSION_COOKIE, maxAge: SESSION_TTL_SECONDS });
  redirect("/dashboard/projects");
}

export async function signOut(): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE_NAME, "", { ...SESSION_COOKIE, maxAge: 0 });
  redirect("/dashboard/login");
}
