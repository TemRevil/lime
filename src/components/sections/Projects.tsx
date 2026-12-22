"use client";

import { useState } from "react";
import ScrollStack from "@/components/scroll-stack";
import { UI, type Locale } from "@/lib/i18n";
import type { ProjectCard } from "@/lib/projects/portfolio";
import { ProjectModal } from "./ProjectModal";

/**
 * The Projects slide: published dashboard projects (or the static Arabic copy) as a scroll-linked
 * stack of cards. Cards carrying `details` open the full project in a modal; static ones stay plain.
 */
export function Projects({
  projects,
  contained = false,
  locale = "en",
}: {
  projects: ProjectCard[];
  contained?: boolean;
  locale?: Locale;
}) {
  const t = UI[locale];
  const arabic = locale === "ar";
  const [openId, setOpenId] = useState<string | null>(null);
  const open = openId ? (projects.find((project) => project.id === openId && project.details) ?? null) : null;

  const items = projects.map((project) => {
    const interactive = Boolean(project.details);
    return (
      <article
        key={project.id}
        dir={arabic ? "rtl" : "ltr"}
        className={`group relative grid h-full text-start text-[#0c0a09] ${interactive ? "cursor-pointer" : ""}`}
      >
        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_42%] items-center gap-8 max-md:grid-cols-1 max-md:grid-rows-[auto_minmax(0,1fr)] max-md:gap-3">
          <div className="flex min-h-0 flex-col justify-between text-start max-md:justify-start max-md:pt-8">
            <div>
              {/* Arabic letters join: no negative tracking, and a line-height the tall glyphs fit in. */}
              <h2
                className={`me-auto m-0 max-w-[11ch] text-[clamp(2.5rem,4.2vw,4.6rem)] font-bold ${
                  arabic ? "leading-[1.15] tracking-normal" : "leading-[0.92] tracking-[-0.045em]"
                }`}
              >
                {project.title}
              </h2>
              <p className="me-auto mt-4 max-w-[34rem] text-[clamp(0.95rem,1.15vw,1.12rem)] leading-[1.55] text-[#0c0a09]/65 max-md:mt-2 max-md:text-sm max-md:leading-[1.5]">
                {project.tagline}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 max-md:gap-2 max-md:pt-2">
              <ul className="m-0 flex flex-wrap justify-start gap-2" aria-label={t.projects.technologies}>
                {project.tech.map((tag) => (
                  <li
                    key={tag}
                    className="list-none rounded-full border border-[#0c0a09]/20 px-3 py-1.5 text-xs font-semibold text-[#0c0a09]/75 max-md:px-2.5 max-md:py-1 max-md:text-[11px]"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
              {interactive ? (
                <span
                  aria-hidden="true"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#0c0a09] px-3 py-1.5 text-xs font-semibold text-[#f5f6eb] transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 max-md:px-2.5 max-md:py-1 max-md:text-[11px]"
                >
                  {t.projects.view}
                  <span aria-hidden="true" className="rtl:-scale-x-100">
                    →
                  </span>
                </span>
              ) : null}
            </div>
          </div>

          <div className="relative flex min-h-0 aspect-[4/3] w-full max-h-[300px] self-center flex-col overflow-hidden rounded-[14px] border border-[#0c0a09]/15 bg-[#e8ecd9] shadow-[0_18px_38px_-24px_rgba(12,10,9,0.2)] transition-colors duration-200 group-hover:border-[#0c0a09]/35 max-md:aspect-auto max-md:h-full max-md:max-h-none max-md:min-h-0 max-md:self-stretch">
            {project.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={project.coverUrl}
                alt={t.projects.previewAlt(project.title)}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none"
              />
            ) : (
              <div className="grid h-full place-items-center px-6 text-center text-sm font-semibold text-[#0c0a09]/45">
                {t.projects.preview}
              </div>
            )}
          </div>
        </div>

        {interactive ? (
          <button
            type="button"
            className="absolute inset-0 z-10 cursor-pointer appearance-none rounded-[18px] border-0 bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0c0a09]"
            aria-label={t.projects.viewLabel(project.title)}
            onClick={() => setOpenId(project.id)}
          />
        ) : null}
      </article>
    );
  });

  if (projects.length === 0) {
    return (
      <div
        dir={arabic ? "rtl" : "ltr"}
        className="grid min-h-[220px] w-full place-items-center rounded-[18px] border border-dashed border-[#0c0a09]/25 bg-[#f5f6eb]/60 px-6 py-12 text-center text-base font-medium text-[#0c0a09]/55"
      >
        {t.projects.empty}
      </div>
    );
  }

  return (
    <>
      <ScrollStack
        items={items}
        contained={contained}
        theme="accent"
        showIndex
        indexSide={arabic ? "right" : "left"}
        topOffset={20}
        stackOffset={14}
        scaleStep={0.018}
        dimStep={0.08}
        className="font-[var(--font)]"
      />
      {open ? <ProjectModal project={open} locale={locale} onClose={() => setOpenId(null)} /> : null}
    </>
  );
}
