"use client";

import { useEffect, useRef, useState } from "react";
import { revealMcpToken } from "@/app/dashboard/settings/actions";
import {
  MCP_TOOL_GROUPS,
  MCP_TOOL_COUNT,
  claudeDesktopSnippet,
  generateMcpToken,
  localMcpJsonSnippet,
  mcpHeaderValue,
} from "@/lib/mcp/catalog";
import { CheckIcon, CopyIcon } from "./SettingsIcons";
import styles from "./settings.module.css";

/**
 * Settings → MCP: everything needed to connect Claude, in one panel — the
 * endpoint URL with a live health check, the server token (revealed only on
 * click, via a server action, so it never sits in the page payload), a token
 * generator for rotation, copy-ready snippets for Claude.ai / Claude Desktop
 * / Claude Code, and the tool catalogue the server offers.
 */

export type McpSettingsInfo = { url: string; configured: boolean };

type Health = "checking" | "online" | "offline";

function useCopy(): [(value: string) => Promise<boolean>, string | null] {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      // Clipboard API unavailable (permissions / insecure context): select-and-copy fallback.
      const area = document.createElement("textarea");
      area.value = value;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      area.remove();
      if (!ok) return false;
    }
    setCopiedKey(value);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopiedKey(null), 1800);
    return true;
  };
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return [copy, copiedKey];
}

function CopyButton({
  value,
  label,
  copied,
  onCopy,
}: {
  value: string;
  label: string;
  copied: boolean;
  onCopy: (value: string) => Promise<boolean>;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      className={styles.copyBtn}
      onClick={async () => setFailed(!(await onCopy(value)))}
      aria-label={label}
    >
      {copied ? <CheckIcon className={styles.copyIcon} /> : <CopyIcon className={styles.copyIcon} />}
      {copied ? "Copied" : failed ? "Select & copy" : "Copy"}
    </button>
  );
}

export function McpSettings({ url, configured }: McpSettingsInfo) {
  const [health, setHealth] = useState<Health>("checking");
  const [token, setToken] = useState<string | null>(null);
  const [generated, setGenerated] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [copy, copiedValue] = useCopy();

  useEffect(() => {
    let live = true;
    fetch("/api/mcp?health=1", { cache: "no-store" })
      .then((response) => {
        if (live) setHealth(response.ok ? "online" : "offline");
      })
      .catch(() => {
        if (live) setHealth("offline");
      });
    return () => {
      live = false;
    };
  }, []);

  async function reveal() {
    setRevealing(true);
    setTokenError(null);
    const result = await revealMcpToken();
    setRevealing(false);
    if (result.ok) {
      setToken(result.token);
      setGenerated(false);
    } else {
      setTokenError(result.error);
    }
  }

  function rotate() {
    setToken(generateMcpToken());
    setGenerated(true);
    setTokenError(null);
  }

  const copied = (value: string) => copiedValue === value;

  return (
    <>
      <h2 className={styles.panelTitle}>MCP Server</h2>
      <p className={styles.panelSub}>
        Let Claude manage this portfolio — projects, booking clients, tags, calendar and analytics — from chat.
        Deploy first, then paste the URL and token below into Claude.
      </p>

      <div className={styles.field}>
        <div className={styles.fieldHead}>
          <span className={styles.fieldLabel}>Endpoint</span>
          <span className={styles.status} data-State={health}>
            <span className={styles.statusDot} aria-hidden="true" />
            {health === "checking" ? "Checking…" : health === "online" ? "Live" : "Not responding"}
          </span>
        </div>
        <div className={styles.codeRow}>
          <code className={styles.codeValue}>{url}</code>
          <CopyButton value={url} label="Copy MCP endpoint URL" copied={copied(url)} onCopy={copy} />
        </div>
        <p className={styles.hint}>
          Claude.ai → Settings → Connectors → add a custom connector with this URL. The health check above calls{" "}
          <code>/api/mcp?health=1</code> on this site.
        </p>
      </div>

      <div className={styles.field}>
        <div className={styles.fieldHead}>
          <span className={styles.fieldLabel}>MCP token</span>
          <span className={styles.statusNote}>
            {configured ? "Set on the server" : "Not set on the server"}
          </span>
        </div>
        <div className={styles.codeRow}>
          <code className={styles.codeValue} aria-label={token ? "MCP token" : "MCP token hidden"}>
            {token ?? "••••••••••••••••••••••••••••••••"}
          </code>
          {token ? (
            <>
              <CopyButton value={token} label="Copy MCP token" copied={copied(token)} onCopy={copy} />
              <button type="button" className={styles.copyBtn} onClick={() => setToken(null)}>
                Hide
              </button>
            </>
          ) : (
            <button type="button" className={styles.copyBtn} disabled={revealing} onClick={reveal}>
              {revealing ? "Revealing…" : configured ? "Reveal & copy" : "Why is there none?"}
            </button>
          )}
          <button type="button" className={styles.copyBtn} onClick={rotate}>
            Generate a new one
          </button>
        </div>
        {tokenError ? <p className={styles.hint} role="alert">{tokenError}</p> : null}
        {generated ? (
          <p className={styles.hint} role="status">
            New token generated <strong>here only</strong> — the server still expects the old one until you paste
            this value into Vercel as <code>MCP_TOKEN</code> and redeploy (or into <code>.env.local</code> and
            restart <code>npm run dev</code>). Then reconnect Claude with it below.
          </p>
        ) : (
          <p className={styles.hint}>
            Sent as <code>Authorization: Bearer …</code>. Anyone holding it can manage the dashboard, so keep it
            private — regenerate here (and in Vercel) if it ever leaks.
          </p>
        )}
      </div>

      <div className={styles.field}>
        <span className={styles.fieldLabel}>Connect Claude with these</span>
        <div className={styles.snippet}>
          <div className={styles.snippetHead}>
            <span>Authorization header</span>
            <CopyButton value={mcpHeaderValue(token)} label="Copy Authorization header" copied={copied(mcpHeaderValue(token))} onCopy={copy} />
          </div>
          <pre className={styles.codeBlock}>{mcpHeaderValue(token)}</pre>
        </div>
        <div className={styles.snippet}>
          <div className={styles.snippetHead}>
            <span>Claude Desktop — claude_desktop_config.json</span>
            <CopyButton
              value={claudeDesktopSnippet(url, token)}
              label="Copy Claude Desktop config"
              copied={copied(claudeDesktopSnippet(url, token))}
              onCopy={copy}
            />
          </div>
          <pre className={styles.codeBlock}>{claudeDesktopSnippet(url, token)}</pre>
        </div>
        <div className={styles.snippet}>
          <div className={styles.snippetHead}>
            <span>Claude Code / local — .mcp.json (token from your shell env)</span>
            <CopyButton value={localMcpJsonSnippet(url)} label="Copy local mcp.json" copied={copied(localMcpJsonSnippet(url))} onCopy={copy} />
          </div>
          <pre className={styles.codeBlock}>{localMcpJsonSnippet(url)}</pre>
        </div>
      </div>

      <div className={styles.field}>
        <div className={styles.fieldHead}>
          <span className={styles.fieldLabel}>What Claude can do</span>
          <span className={styles.statusNote}>{MCP_TOOL_COUNT} tools</span>
        </div>
        <p className={styles.hint}>
          Try: “Who booked this week?” · “Add a project called …, tech X and Y, as a draft” · “Confirm Mona&apos;s
          booking” · “Make Friday a day off”.
        </p>
        {MCP_TOOL_GROUPS.map((group) => (
          <div key={group.label} className={styles.toolGroup}>
            <h3 className={styles.toolGroupTitle}>{group.label}</h3>
            <ul className={styles.toolList}>
              {group.tools.map((tool) => (
                <li key={tool.name}>
                  <code>{tool.name}</code>
                  <span>{tool.description}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </>
  );
}
