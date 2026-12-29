"use server";

import { redirect } from "next/navigation";
import { NOT_A_MEMBER, signInMessage } from "@/lib/auth/messages";
import { supabaseSession } from "@/lib/auth/session";

export type SignInState = { email: string; error: string };

export async function signIn(_: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { email, error: "Enter your email and password." };

  try {
    const db = await supabaseSession();
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) return { email, error: signInMessage(error) };

    const { data: member, error: failed } = await db
      .from("dashboard_members")
      .select("user_id")
      .eq("user_id", data.user.id)
      .maybeSingle();
    if (failed || !member) {
      await db.auth.signOut({ scope: "local" });
      return { email, error: failed ? signInMessage({}) : NOT_A_MEMBER };
    }
  } catch (e) {
    console.error("Sign-in failed", e);
    return { email, error: signInMessage({}) };
  }
  redirect("/dashboard/projects");
}

export async function signOut(): Promise<void> {
  const db = await supabaseSession();
  await db.auth.signOut({ scope: "local" });
  redirect("/dashboard/login");
}
