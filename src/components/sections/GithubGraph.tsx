"use client";

import { useCallback, useEffect, useState } from "react";
import styles from "../deck.module.css";

type Day = { date: string; count: number };
type Graph = { weeks: { days: Day[] }[]; sample: boolean };
type State = { status: "loading" } | { status: "error"; message: string } | { status: "ok"; graph: Graph };

function level(count: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4))) as 1 | 2 | 3 | 4;
}

async function fetchGraph(): Promise<State> {
  try {
    const res = await fetch("/api/github");
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) return { status: "error", message: body?.error ?? `The service answered ${res.status}.` };
    return { status: "ok", graph: body };
  } catch {
    return { status: "error", message: "The service could not be reached." };
  }
}

export function GithubGraph() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let live = true;
    void fetchGraph().then((next) => live && setState(next));
    return () => {
      live = false;
    };
  }, []);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    void fetchGraph().then(setState);
  }, []);

  if (state.status === "loading") {
    return (
      <p data-reveal className={styles.label} role="status">
        Loading commit activity
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <div data-reveal className={styles.graphError} role="alert">
        <p>Commit activity is unavailable right now. {state.message}</p>
        <button type="button" className={styles.button} onClick={retry}>
          Retry
        </button>
      </div>
    );
  }

  const { graph } = state;
  const days = graph.weeks.flatMap((w) => w.days);
  const max = Math.max(0, ...days.map((d) => d.count));
  const total = days.reduce((n, d) => n + d.count, 0);
  return (
    <div data-reveal className={styles.graphWrap}>
      <div className={styles.graph} role="img" aria-label={`${total} contributions in the last year`}>
        {graph.weeks.map((w, wi) => (
          <div key={wi} className={styles.week}>
            {w.days.map((d) => (
              <span key={d.date} className={styles.cell} data-level={level(d.count, max)} title={`${d.count} on ${d.date}`} />
            ))}
          </div>
        ))}
      </div>
      <p className={styles.label}>
        {total.toLocaleString("en-US")} contributions in the last year
        {graph.sample ? <span className={styles.sampleTag}>Sample data</span> : null}
      </p>
    </div>
  );
}
