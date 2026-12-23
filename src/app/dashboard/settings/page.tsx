import type { Metadata } from "next";
import { headers } from "next/headers";
import { Suspense } from "react";
import { SettingsView } from "@/components/dashboard/SettingsView";
import { MCP_TOKEN_ENV } from "@/lib/mcp/helpers";
import styles from "@/components/dashboard/settings.module.css";

export const metadata: Metadata = {
  title: "Settings · Dashboard",
  robots: { index: false, follow: false },
};

async function SettingsPage() {
  // The MCP tab shows this deployment's own endpoint URL to hand to Claude;
  // only whether a token is configured crosses to the client here — the token
  // itself is revealed on demand by the settings action, never in this payload.
  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "localhost:3000";
  const proto = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return (
    <div className={styles.shell}>
      <SettingsView
        mcp={{ url: `${proto}://${host}/api/mcp`, configured: Boolean(process.env[MCP_TOKEN_ENV]?.trim()) }}
      />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main style={{ minHeight: "100dvh" }} />}>
      <SettingsPage />
    </Suspense>
  );
}
