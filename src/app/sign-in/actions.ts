"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { passwordMatches, createSessionToken, SESSION_COOKIE, SESSION_MAX_AGE_MS } from "@/lib/dashboard/session";

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "/dashboard/projects";
  return next.startsWith("/dashboard") ? next : "/dashboard/projects";
}

export async function loginAction(formData: FormData) {
  const expected = process.env.DASHBOARD_PASSWORD ?? "";
  const candidate = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  if (!expected || !passwordMatches(candidate, expected)) {
    // Small fixed delay: slows online guessing; the real defense is a long password.
    await new Promise((resolve) => setTimeout(resolve, 400));
    redirect(`/sign-in?error=1&next=${encodeURIComponent(next)}`);
  }

  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(expected), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_MS / 1000,
  });
  redirect(next);
}

export async function logoutAction() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/sign-in");
}
