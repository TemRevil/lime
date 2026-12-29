"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { icons } from "./icons";
import styles from "./dashboard.module.css";

export type Option = { value: string; label: string; mark: ReactNode };

/** Pick any number from a list kept in Settings. The link there opens beside this one, and the list catches up on return. */
export function Picker({
  legend,
  options,
  picked,
  onChange,
  manage,
}: {
  legend: string;
  options: Option[];
  picked: string[];
  onChange: (picked: string[]) => void;
  manage: { href: string; label: string; empty: string };
}) {
  const [search, setSearch] = useState("");
  const router = useRouter();
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [router]);

  const wanted = search.trim().toLowerCase();
  const shown = options.filter((o) => o.label.toLowerCase().includes(wanted));
  return (
    <fieldset className={styles.picker}>
      <legend className={styles.hidden}>{legend}</legend>
      {options.length > 8 ? (
        <input
          type="search"
          className={styles.input}
          placeholder="Search"
          aria-label={`Search ${legend.toLowerCase()}`}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
      ) : null}
      {options.length === 0 ? <p className={styles.note}>{manage.empty}</p> : null}
      {options.length > 0 && shown.length === 0 ? <p className={styles.note}>Nothing called &quot;{search.trim()}&quot;.</p> : null}
      <div className={styles.options}>
        {shown.map((o) => (
          <label key={o.value} className={styles.option}>
            <input
              type="checkbox"
              checked={picked.includes(o.value)}
              onChange={(e) => onChange(e.target.checked ? [...picked, o.value] : picked.filter((v) => v !== o.value))}
            />
            {o.mark}
            <span className={styles.optionLabel}>{o.label}</span>
            <span className={styles.tick}>{icons.check}</span>
          </label>
        ))}
      </div>
      <Link href={manage.href} target="_blank" className={styles.textLink}>
        {manage.label}
      </Link>
    </fieldset>
  );
}
