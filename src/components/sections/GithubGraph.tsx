"use client";

import { useCallback, useEffect, useState } from "react";
import { UI, type Locale, type UiStrings } from "@/lib/i18n";
import styles from "../deck.module.css";

type Day = { date: string; count: number };
type Graph = { weeks: { days: Day[] }[]; sample: boolean };
type State = { status: "loading" } | { status: "error"; message: string } | { status: "ok"; graph: Graph };

function level(count: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4))) as 1 | 2 | 3 | 4;
}

async function fetchGraph(messages: UiStrings["github"]): Promise<State> {
  try {
    const res = await fetch("/api/github");
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) return { status: "error", message: body?.error ?? messages.serviceError(res.status) };
    return { status: "ok", graph: body };
  } catch {
    return { status: "error", message: messages.unreachable };
  }
}

export function GithubGraph({ locale = "en" }: { locale?: Locale }) {
  const t = UI[locale];
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let live = true;
    void fetchGraph(t.github).then((next) => live && setState(next));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` is `UI[locale]`, a stable module object.
  }, [locale]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    void fetchGraph(t.github).then(setState);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` is `UI[locale]`, a stable module object.
  }, [locale]);

  if (state.status === "loading") {
    return (
      <p data-reveal className={styles.label} role="status">
        {t.github.loading}
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <div data-reveal className={styles.graphError} role="alert">
        <p>
          {t.github.unavailable} {state.message}
        </p>
        <button type="button" className={styles.button} onClick={retry}>
          {t.github.retry}
        </button>
      </div>
    );
  }

  const { graph } = state;
  const days = graph.weeks.flatMap((w) => w.days);
  const max = Math.max(0, ...days.map((d) => d.count));
  const total = days.reduce((n, d) => n + d.count, 0);
  const count = total.toLocaleString(locale === "ar" ? "ar-EG" : "en-US");
  return (
    <div data-reveal className={styles.graphWrap}>
      {/* The graph itself stays left-to-right in both languages (oldest week first, as on GitHub);
          only the caption below it speaks Arabic. */}
      <div dir="ltr" className={styles.graph} role="img" aria-label={t.github.contributions(count)}>
        {graph.weeks.map((w, wi) => (
          <div key={wi} className={styles.week}>
            {w.days.map((d) => (
              <span key={d.date} className={styles.cell} data-level={level(d.count, max)} title={t.github.onDate(d.count, d.date)} />
            ))}
          </div>
        ))}
      </div>
      <p className={styles.label}>
        {t.github.contributions(count)}
        {graph.sample ? <span className={styles.sampleTag}>{t.github.sample}</span> : null}
      </p>
    </div>
  );
}
