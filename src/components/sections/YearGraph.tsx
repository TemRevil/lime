"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { levelsOf, monthColumns, yearShape, type Day } from "@/lib/activity";
import { UI, type Locale } from "@/lib/i18n";
import styles from "./developer.module.css";

/** Half the widest tooltip, to keep it inside the graph. */
const TIP_HALF = 100;

/**
 * One calendar year, a column a week. It stays left to right in both languages, oldest week first, as every such graph is.
 * On a phone it scrolls sideways, and opens on the latest weeks.
 */
export function YearGraph({ days, locale }: { days: Day[]; locale: Locale }) {
  const t = UI[locale].developer;
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ i: number; x: number; y: number } | null>(null);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const { offset, weeks } = yearShape(days);
  const total = days.reduce((n, d) => n + d.count, 0);
  const month = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { month: locale === "ar" ? "long" : "short", timeZone: "UTC" });
  const date = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" });

  useEffect(() => {
    const el = scroller.current;
    const now = el?.querySelector<HTMLElement>("[data-today]");
    if (el) el.scrollLeft = now ? now.offsetLeft - el.clientWidth + now.offsetWidth * 2 : el.scrollWidth;
  }, [days]);

  const cells = useMemo(() => {
    const levels = levelsOf(days);
    return days.map((d, i) => (
      <span
        key={d.date}
        className={styles.cell}
        data-i={i}
        data-level={levels[i]}
        data-today={d.date === today || undefined}
        data-ahead={d.date > today || undefined}
        style={i === 0 ? { gridRowStart: offset + 1 } : undefined}
      />
    ));
  }, [days, offset, today]);

  const point = (e: PointerEvent) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>("[data-i]");
    const box = root.current?.getBoundingClientRect();
    if (!cell || !box || cell.dataset.ahead !== undefined) return setTip(null);
    const r = cell.getBoundingClientRect();
    const x = Math.min(box.width - TIP_HALF, Math.max(TIP_HALF, r.left + r.width / 2 - box.left));
    setTip({ i: Number(cell.dataset.i), x, y: r.top - box.top });
  };

  return (
    <div ref={root} className={styles.graph} dir="ltr" onPointerLeave={() => setTip(null)}>
      <div ref={scroller} className={styles.scroller} onScroll={() => setTip(null)} style={{ "--weeks": weeks } as CSSProperties}>
        <div className={styles.months} lang={locale} aria-hidden="true">
          {monthColumns(days).map((m) => (
            <span key={m.date} style={{ gridColumnStart: m.week + 1 }}>
              {month.format(new Date(m.date))}
            </span>
          ))}
        </div>
        <div className={styles.weeks} role="img" aria-label={t.graph(total.toLocaleString("en-US"), days[0]?.date.slice(0, 4) ?? "")} onPointerMove={point} onPointerDown={point}>
          {cells}
        </div>
      </div>
      {tip ? (
        <span className={styles.tip} data-tip dir="auto" style={{ left: tip.x, top: tip.y }}>
          {t.onDate(days[tip.i].count, date.format(new Date(days[tip.i].date)))}
        </span>
      ) : null}
    </div>
  );
}
