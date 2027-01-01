import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { cache } from "react";
import { SESSION_COOKIE_NAME } from "./config";
import { verifySessionToken } from "./token";

export type Member = { id: string; email: string };

/**
 * The person at the dashboard, or null. Verified from the signed `httpOnly` cookie against the owner credentials in
 * `.env.local` on every request.
 */
export const getMember = cache(async (): Promise<Member | null> => {
  // The session is checked against the clock, so it belongs to a request, never to a prerender.
  await connection();
  const jar = await cookies();
  const verified = verifySessionToken(jar.get(SESSION_COOKIE_NAME)?.value);
  return verified ? { id: "owner", email: verified.email } : null;
});
