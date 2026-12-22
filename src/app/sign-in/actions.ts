"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/auth";

function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "/dashboard/projects";
  return next.startsWith("/dashboard") ? next : "/dashboard/projects";
}

/** Sends the visitor to Google; Better Auth finishes the sign-in on /api/auth/callback/google. */
export async function loginAction(formData: FormData) {
  const next = safeNext(formData.get("next"));

  let url: string | undefined;
  try {
    // nextCookies (lib/auth.ts) writes the OAuth state cookie through next/headers.
    const result = await getAuth().api.signInSocial({
      body: {
        provider: "google",
        callbackURL: next,
        errorCallbackURL: "/sign-in?error=1",
        disableRedirect: true,
      },
      headers: await headers(),
    });
    url = result.url;
  } catch {
    url = undefined;
  }

  if (!url) redirect(`/sign-in?error=1&next=${encodeURIComponent(next)}`);
  redirect(url);
}

export async function logoutAction() {
  try {
    await getAuth().api.signOut({ headers: await headers() });
  } catch {
    // Already signed out (or not configured): still send the visitor to the form.
  }
  redirect("/sign-in");
}
