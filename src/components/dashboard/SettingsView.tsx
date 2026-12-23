"use client";

import { useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import {
  AccountIcon,
  CalendarIcon,
  ChevronDownIcon,
  ClockIcon,
  GaugeIcon,
  McpIcon,
  SlidersIcon,
  TechStackIcon,
} from "./SettingsIcons";
import { McpSettings, type McpSettingsInfo } from "./McpSettings";
import styles from "./settings.module.css";

const TABS = [
  { id: "availability", label: "Availability", icon: GaugeIcon },
  { id: "tech-stack", label: "Tech Stack", icon: TechStackIcon },
  { id: "account", label: "Account", icon: AccountIcon },
  { id: "calendar", label: "Calendar", icon: CalendarIcon },
  { id: "mcp", label: "MCP", icon: McpIcon },
] as const;

type TabId = (typeof TABS)[number]["id"];

// The tabs that have no controls yet say so plainly, each with its own one-liner.
const EMPTY: Record<Exclude<TabId, "availability" | "mcp">, { title: string; text: string }> = {
  "tech-stack": {
    title: "Nothing to configure yet",
    text: "The stack behind this dashboard is not editable from here yet.",
  },
  account: {
    title: "No account settings yet",
    text: "The dashboard is edited solo, without sign-in, so there is no account to manage.",
  },
  calendar: {
    title: "No calendar yet",
    text: "Working hours and bookings will live here.",
  },
};

const STORE = {
  availability: "lime.settings.availability",
  timezone: "lime.settings.timezone",
};

// Shown when the browser can't enumerate its zones (older engines); the browser's own zone is added regardless.
const FALLBACK_ZONES = [
  "Africa/Blantyre",
  "Africa/Cairo",
  "Africa/Lagos",
  "Africa/Nairobi",
  "America/Chicago",
  "America/Los_Angeles",
  "America/New_York",
  "America/Sao_Paulo",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Europe/Berlin",
  "Europe/Istanbul",
  "Europe/London",
  "Europe/Paris",
  "Pacific/Auckland",
];

function zoneList(current: string): string[] {
  let zones: string[] = FALLBACK_ZONES;
  try {
    const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf;
    if (supported) zones = supported("timeZone");
  } catch {
    // keep the fallback
  }
  const all = new Set(["UTC", ...zones, ...FALLBACK_ZONES]);
  if (current) all.add(current);
  return [...all].sort((a, b) => a.localeCompare(b));
}

function readStore(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStore(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // private mode: the setting just does not stick
  }
}

// Saved settings live outside React: useSyncExternalStore reads them after hydration (the server render
// and the first client render agree on the defaults), and the storage event keeps other tabs in step.
const listeners = new Set<() => void>();

function subscribeSettings(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function saveSetting(key: string, value: string) {
  writeStore(key, value);
  for (const listener of listeners) listener();
}

function savedAvailability(): number {
  const raw = readStore(STORE.availability);
  const value = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(value) && value >= 0 && value <= 100 ? value : 75;
}

function savedTimezone(): string {
  return readStore(STORE.timezone) ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}

// The clock ticks outside React too: one shared second, one interval while it is watched.
let tick = 0;

function subscribeClock(listener: () => void) {
  const update = () => {
    tick = Date.now();
    listener();
  };
  update();
  const timer = setInterval(update, 1000);
  return () => clearInterval(timer);
}

/**
 * Settings, as tabs: Availability (a reachability slider, the live clock and the time zone, both remembered in
 * localStorage), MCP (the endpoint, token and connection snippets for Claude - see McpSettings), and Tech Stack /
 * Account / Calendar, which are honest empty states until they have something to configure.
 */
export function SettingsView({ mcp = { url: "/api/mcp", configured: false } }: { mcp?: McpSettingsInfo }) {
  const [tab, setTab] = useState<TabId>("availability");
  const availability = useSyncExternalStore(subscribeSettings, savedAvailability, () => 75);
  // Both are browser facts, so they start empty on the server and fill in after hydration.
  const timezone = useSyncExternalStore(subscribeSettings, savedTimezone, () => "");
  const now = useSyncExternalStore(subscribeClock, () => tick, () => 0);

  const zones = useMemo(() => zoneList(timezone), [timezone]);

  const time = useMemo(() => {
    if (now === 0) return "--:--:-- --";
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || undefined,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(new Date(now));
  }, [now, timezone]);

  function changeAvailability(value: number) {
    saveSetting(STORE.availability, String(value));
  }

  function changeTimezone(zone: string) {
    saveSetting(STORE.timezone, zone);
  }

  const active = TABS.find((entry) => entry.id === tab)!;

  return (
    <>
      <header className={styles.head}>
        <span className={styles.iconBadge}>
          <SlidersIcon className={styles.titleIcon} />
        </span>
        <div>
          <h1 className={styles.title}>Settings</h1>
          <p className={styles.sub}>How reachable you are, where your clock is set, and what is wired up.</p>
        </div>
      </header>

      <div className={styles.tabs} role="group" aria-label="Settings sections">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.tab}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
          >
            <item.icon className={styles.tabIcon} />
            {item.label}
          </button>
        ))}
      </div>

      {tab === "availability" ? (
        <section key="availability" className={styles.panel} aria-label="Availability settings">
          <h2 className={styles.panelTitle}>Availability Settings</h2>
          <p className={styles.panelSub}>How available you are right now, and the clock you read it against.</p>

          <div className={styles.field}>
            <div className={styles.fieldHead}>
              <label htmlFor="availability" className={styles.fieldLabel}>
                Current Availability
              </label>
              <span className={styles.value}>{availability}%</span>
            </div>
            <input
              id="availability"
              type="range"
              min={0}
              max={100}
              step={1}
              value={availability}
              onChange={(event) => changeAvailability(Number(event.target.value))}
              className={styles.slider}
              style={{ "--fill": `${availability}%` } as CSSProperties}
            />
            <div className={styles.scale}>
              <span>Not Available</span>
              <span>Available</span>
            </div>
          </div>

          <div className={styles.field}>
            <div className={styles.fieldHead}>
              <span className={styles.fieldLabel}>
                <ClockIcon className={styles.inlineIcon} /> Current Time
              </span>
              <span className={styles.time}>{time}</span>
            </div>
            <label className={styles.selectWrap}>
              <span className={styles.selectLabel}>Time zone</span>
              <select
                value={timezone}
                onChange={(event) => changeTimezone(event.target.value)}
                className={styles.select}
              >
                {timezone === "" && <option value="">Detecting…</option>}
                {zones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className={styles.chevron} />
            </label>
          </div>
        </section>
      ) : tab === "mcp" ? (
        <section key="mcp" className={styles.panel} aria-label="MCP settings">
          <McpSettings url={mcp.url} configured={mcp.configured} />
        </section>
      ) : (
        <section key={tab} className={styles.panel} aria-label={active.label}>
          <div className={styles.empty}>
            <span className={styles.emptyMark}>
              <active.icon className={styles.emptyIcon} />
            </span>
            <p className={styles.emptyTitle}>{EMPTY[tab].title}</p>
            <p className={styles.emptyText}>{EMPTY[tab].text}</p>
          </div>
        </section>
      )}
    </>
  );
}
