"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "/dashboard/projects";
  return next.startsWith("/dashboard") ? next : "/dashboard/projects";
}

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  let signedIn = false;
  if (email && password) {
    try {
      // nextCookies (lib/auth.ts) writes Better Auth's httpOnly session cookie through next/headers.
      await getAuth().api.signInEmail({ body: { email, password }, headers: await headers() });
      signedIn = true;
    } catch {
      signedIn = false;
    }
  }

  if (!signedIn) {
    // Small fixed delay: slows online guessing; the real defense is a long password.
    await new Promise((resolve) => setTimeout(resolve, 400));
    redirect(`/sign-in?error=1&next=${encodeURIComponent(next)}`);
  }
  redirect(next);
}

export async function logoutAction() {
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    // Already signed out (or not configured): still send the visitor to the form.
  }
  redirect("/sign-in");
}
