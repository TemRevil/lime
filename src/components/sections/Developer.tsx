"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { PencilFire } from "@/components/fire/PencilFire";
import type { Developer as Data } from "@/lib/github";
import { UI, type Locale, type UiStrings } from "@/lib/i18n";
import deck from "../deck.module.css";
import styles from "./developer.module.css";
import { YearGraph } from "./YearGraph";

type State = { status: "loading" } | { status: "error"; message: string } | { status: "ok"; data: Data };

/** Line icons in the dock's hand: slightly uneven strokes with round ends, on a 32 px grid. */
const ICONS = {
  star: <path d="M16.1 4.8l3.4 7.2 7.8 1-5.7 5.5 1.5 7.8-7-3.8-6.9 3.9 1.3-7.9-5.7-5.4 7.9-1.1z" />,
  fork: (
    <>
      <path d="M9 5.2c1.7 0 3 1.3 3 2.9s-1.3 3-3 3-2.9-1.3-2.9-3S7.4 5.2 9 5.2zM23.1 5.1c1.6 0 2.9 1.4 2.9 3s-1.3 2.9-3 2.9-2.9-1.3-2.9-2.9 1.3-3 3-3zM16 21c1.7 0 3 1.3 3 2.9S17.7 27 16 27s-2.9-1.4-2.9-3 1.2-3 2.9-3z" />
      <path d="M9.1 11.2c0 3.2 1.7 4.8 6.9 4.9 5.3-.1 7-1.7 7-4.9M16 16.2V21" />
    </>
  ),
  box: (
    <>
      <path d="M16.1 4.6 27 10.3v11.5l-10.9 5.7L5 21.7V10.4z" />
      <path d="M5.2 10.5 16 16.2l10.8-5.7M16 16.3v11" />
    </>
  ),
  people: (
    <>
      <path d="M12.5 6.2c2.6-.1 4.3 1.8 4.2 4.2-.1 2.5-1.8 4.2-4.2 4.1-2.4 0-4.1-1.8-4.1-4.2 0-2.3 1.7-4 4.1-4.1z" />
      <path d="M4.2 26c.4-4.6 3.5-7.1 8.2-7.1 4.8 0 7.9 2.6 8.3 7.2M21 6.6c2.2.4 3.5 1.9 3.4 3.9 0 1.9-1.3 3.5-3.3 3.8M23.6 19.5c2.6.9 4 3.1 4.3 6.5" />
    </>
  ),
  activity: <path d="M3.8 16.2h5.7l3.9-10.7 5.7 21.2 3.8-10.5h5.3" />,
  flame: <path d="M16.3 4.5c.6 4.3 7.9 7.5 7.8 14.2-.1 5.3-3.5 8.7-8.2 8.7s-8.1-3.3-8-8.3c0-3.1 1.6-5.2 3.2-6.9.3 2.3 1.2 3.4 2.4 3.8-.6-4.5.3-8.6 2.8-11.5z" />,
  folder: <path d="M4.3 8.3c0-1.2.7-1.9 1.8-1.9h6.6l3 3.5h10.2c1.2 0 1.9.7 1.9 1.9v11.9c0 1.2-.8 1.9-1.9 1.9H6.2c-1.2 0-1.9-.7-1.9-1.9z" />,
  branch: (
    <>
      <path d="M9 20.9c1.7 0 3 1.3 3 3S10.7 27 9 27s-3-1.4-3-3.1 1.3-3 3-3zM23 5.1c1.7 0 3 1.3 3 2.9s-1.3 3.1-3 3.1-3-1.4-3-3 1.3-3 3-3z" />
      <path d="M9 4.9v16M23 11.2c-.2 6.2-7 5.2-13.9 8.6" />
    </>
  ),
  out: <path d="M9.5 22.6 22.4 9.7M11.9 9.5l10.7.1-.1 10.6" />,
  older: <path d="M19.8 7.2 11.3 16l8.6 8.9" />,
  newer: <path d="M12.2 7.2l8.5 8.9-8.6 8.8" />,
} satisfies Record<string, ReactNode>;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg className={styles.icon} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      {ICONS[name]}
    </svg>
  );
}

function Label({ icon, children }: { icon: keyof typeof ICONS; children: ReactNode }) {
  return (
    <h2 className={`${deck.label} ${styles.label}`}>
      <Icon name={icon} />
      {children}
    </h2>
  );
}

const number = (n: number) => n.toLocaleString("en-US");

async function fetchDeveloper(messages: UiStrings["developer"]): Promise<State> {
  try {
    const res = await fetch("/api/github");
    const body = await res.json().catch(() => null);
    if (!res.ok || !body) return { status: "error", message: messages.serviceError(res.status) };
    return { status: "ok", data: body };
  } catch {
    return { status: "error", message: messages.unreachable };
  }
}

/** What is built in the open: the numbers, the year day by day, the streak with its fire, and the projects worth a look. */
export function Developer({ locale = "en", contained = false }: { locale?: Locale; contained?: boolean }) {
  const t = UI[locale].developer;
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let live = true;
    void fetchDeveloper(t).then((next) => live && setState(next));
    return () => {
      live = false;
    };
  }, [t]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    void fetchDeveloper(t).then(setState);
  }, [t]);

  if (state.status === "loading") {
    return (
      <p data-reveal className={deck.label} role="status">
        {t.loading}
      </p>
    );
  }
  if (state.status === "error") {
    return (
      <div data-reveal className={styles.error} role="alert">
        <p>
          {t.unavailable} {state.message}
        </p>
        <button type="button" className={deck.button} onClick={retry}>
          {t.retry}
        </button>
      </div>
    );
  }
  return <Snapshot data={state.data} locale={locale} contained={contained} />;
}

function Snapshot({ data, locale, contained }: { data: Data; locale: Locale; contained: boolean }) {
  const t = UI[locale].developer;
  const [at, setAt] = useState(data.years.length - 1);
  const { year, days } = data.years[at];
  const total = days.reduce((n, d) => n + d.count, 0);
  const stats = [
    { icon: "star", label: t.stars, value: data.stars },
    { icon: "fork", label: t.forks, value: data.forks },
    { icon: "box", label: t.repositories, value: data.repos },
    { icon: "people", label: t.followers, value: data.followers },
  ] as const;

  return (
    <>
      <div data-reveal className={styles.head}>
        <p className={styles.tagline}>{t.tagline}</p>
        <dl className={styles.stats}>
          {stats.map((s) => (
            <div key={s.icon} className={styles.stat}>
              <dt>
                <Icon name={s.icon} />
                {s.label}
              </dt>
              <dd>{number(s.value)}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* On a screen too short for all of it the rest scrolls here, and the wheel is spent on it first. */}
      <div className={styles.rest} data-scroll-stack={contained ? "" : undefined}>
        <section data-reveal className={styles.activity}>
          <header className={styles.bar}>
            <Label icon="activity">{t.activity}</Label>
            <p className={styles.total}>
              <strong>{number(total)}</strong> {t.contributions(total)}
            </p>
            {/* One year has nowhere to go. */}
            <div className={styles.years}>
              {data.years.length > 1 ? (
                <button type="button" aria-label={t.older} disabled={at === 0} onClick={() => setAt(at - 1)}>
                  <Icon name="older" />
                </button>
              ) : null}
              <span aria-live="polite">{year}</span>
              {data.years.length > 1 ? (
                <button type="button" aria-label={t.newer} disabled={at === data.years.length - 1} onClick={() => setAt(at + 1)}>
                  <Icon name="newer" />
                </button>
              ) : null}
            </div>
            <a className={styles.handle} dir="ltr" href={data.url} target="_blank" rel="noopener noreferrer">
              @{data.handle}
            </a>
          </header>
          <YearGraph key={year} days={days} locale={locale} />
          <p className={styles.legend} aria-hidden="true">
            {t.less}
            {[0, 1, 2, 3, 4].map((level) => (
              <span key={level} className={styles.cell} data-level={level} />
            ))}
            {t.more}
          </p>
        </section>

        <section data-reveal>
          <Label icon="flame">{t.streak}</Label>
          <div className={styles.burning} data-lit={data.streak > 0}>
            <PencilFire lit={data.streak > 0} className={styles.fire} />
            <p>
              <strong>{number(data.streak)}</strong>
              <span>{t.days(data.streak)}</span>
            </p>
          </div>
        </section>

        <section data-reveal className={styles.projects}>
          <Label icon="folder">{t.featured}</Label>
          <ul role="list" className={styles.repos}>
            {data.featured.map((repo) => (
              <li key={repo.name}>
                <a href={repo.url} target="_blank" rel="noopener noreferrer" className={styles.repo} dir="ltr">
                  <span className={styles.repoTop}>
                    <Icon name="branch" />
                    <span className={styles.repoName}>{repo.name}</span>
                    <Icon name="out" />
                  </span>
                  <span className={styles.about}>{repo.about}</span>
                  <span className={styles.repoFoot}>
                    <span aria-label={`${repo.stars} ${t.stars}`}>
                      <Icon name="star" />
                      {number(repo.stars)}
                    </span>
                    {repo.forks > 0 ? (
                      <span aria-label={`${repo.forks} ${t.forks}`}>
                        <Icon name="fork" />
                        {number(repo.forks)}
                      </span>
                    ) : null}
                    <span className={styles.language}>{repo.language}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
