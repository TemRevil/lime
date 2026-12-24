import Link from "next/link";
import { ViewTransition, type ReactNode } from "react";
import { UI, type Locale } from "@/lib/i18n";
import { chapterLabel, hasChapter, type ChapterFacts } from "@/lib/projects/chapters";
import { renderMarkdown } from "@/lib/projects/markdown";
import type { ProjectNeighbor, ProjectPageModel } from "@/lib/projects/portfolio";
import { stackMark } from "@/lib/stackField";
import { ProjectToc } from "./ProjectToc";
import styles from "./project-page.module.css";

/** Two digits, for counters and chapter numbers. */
const two = (n: number) => String(n).padStart(2, "0");

/** The host printed beside the live button; empty when the URL is not one. */
function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * The page's chrome: the way back to the projects and the switch to the other
 * language. Static (it only needs the locale), so the loading skeleton can show
 * the same bar and nothing jumps when the project arrives.
 */
export function ProjectMasthead({ locale, languageHref }: { locale: Locale; languageHref?: string }) {
  const t = UI[locale];
  const home = locale === "ar" ? "/ar" : "/";
  const otherHome = locale === "ar" ? "/" : "/ar";
  return (
    <header className={styles.masthead}>
      <Link className={styles.back} href={`${home}#projects`}>
        <span aria-hidden="true">←</span> {t.projects.details.allProjects}
      </Link>
      <Link
        className={styles.lang}
        href={languageHref ?? otherHome}
        lang={locale === "ar" ? "en" : "ar"}
        aria-label={locale === "ar" ? "English" : "العربية"}
        title={locale === "ar" ? "English" : "العربية"}
      >
        {locale === "ar" ? "en" : "ع"}
      </Link>
    </header>
  );
}

/** The page's shape while its project streams in: the masthead, a hero, a cover. */
export function ProjectPageSkeleton({ locale = "en" }: { locale?: Locale }) {
  return (
    <div className={styles.page} data-locale={locale} aria-busy="true">
      <ProjectMasthead locale={locale} />
      <main id="main" className={styles.main}>
        <div className={styles.hero} aria-hidden="true">
          <span className={styles.skeletonLine} data-width="short" />
          <span className={styles.skeletonTitle} />
          <span className={styles.skeletonLine} />
        </div>
        {/* Same name as the card's cover, so the morph lands here even while the project streams in. */}
        <ViewTransition name="project-cover" share="morph" default="none">
          <div className={styles.skeletonCover} aria-hidden="true" />
        </ViewTransition>
      </main>
    </div>
  );
}

/** A chapter's own screenshot, shown at its natural size under the text. */
function ChapterImage({ url, alt }: { url: string; alt: string }) {
  return (
    <figure className={styles.chapterFigure}>
      <div className={styles.chapterFrame}>
        {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
        <img src={url} alt={alt} loading="lazy" />
      </div>
    </figure>
  );
}

type Chapter = {
  key: string;
  label: string;
  /** The display statement above the body, in the reference page's voice. */
  heading?: string;
  /** A number on the right of the chapter head ("6 tools", "7 screens"). */
  count?: string;
  body: ReactNode;
};

/**
 * One project's page, in the reference's order: the top row (all projects,
 * the position counter, previous/next), the hero (title and tagline,
 * summary, live button, domain over the cover with one phone screenshot
 * overlapping it), a sticky anchor list, then the story as full-width
 * chapters, and the next project.
 *
 * Shared by the English and Arabic routes (both read database rows, the
 * Arabic one from the `*_ar` fields), so every chapter renders only when
 * its field has something in it.
 */
export function ProjectPage({
  project,
  locale,
  previous = null,
  next = null,
  position = 0,
  total = 0,
  languageHref,
}: {
  project: ProjectPageModel;
  locale: Locale;
  previous?: ProjectNeighbor | null;
  next?: ProjectNeighbor | null;
  /** 1-based place among the published projects, for the "03 / 15" counter. */
  position?: number;
  total?: number;
  /** The same project in the other language, when a counterpart exists; else the other home. */
  languageHref?: string;
}) {
  const t = UI[locale];
  const d = t.projects.details;
  const details = project.details;
  const home = locale === "ar" ? "/ar" : "/";
  const basePath = locale === "ar" ? "/ar/projects" : "/projects";
  const domain = details.liveUrl ? domainOf(details.liveUrl) : "";
  const facts: ChapterFacts = {
    description: details.description,
    problem: details.problem,
    solution: details.solution,
    features: details.features,
    result: details.result,
    tech: project.tech,
    mobileScreens: details.mobileScreens,
    gallery: details.gallery,
  };

  const chapters: Chapter[] = [];

  if (hasChapter("overview", facts)) {
    chapters.push({
      key: "overview",
      label: chapterLabel(d, "overview"),
      body: <div className={styles.prose}>{renderMarkdown(details.description)}</div>,
    });
  }

  if (hasChapter("problem", facts)) {
    chapters.push({
      key: "problem",
      label: chapterLabel(d, "problem"),
      heading: d.problemHeading,
      body: (
        <>
          <p className={styles.text}>{details.problem}</p>
          {details.problemImage ? (
            <ChapterImage url={details.problemImage} alt={d.problemImageAlt(project.title)} />
          ) : null}
        </>
      ),
    });
  }

  if (hasChapter("solution", facts)) {
    chapters.push({
      key: "solution",
      label: chapterLabel(d, "solution"),
      heading: d.solutionHeading,
      body: (
        <>
          {details.solution.trim() ? <p className={styles.text}>{details.solution}</p> : null}
          {details.features.length > 0 ? (
            <div className={styles.featureGroup}>
              <h3 className={styles.minorTitle}>{d.features}</h3>
              <ul className={styles.features}>
                {details.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {details.solutionImage ? (
            <ChapterImage url={details.solutionImage} alt={d.solutionImageAlt(project.title)} />
          ) : null}
          {/* The result closes the solution instead of standing as its own chapter. */}
          {details.result.trim() ? <p className={styles.result}>{details.result}</p> : null}
        </>
      ),
    });
  }

  if (hasChapter("mobile", facts)) {
    chapters.push({
      key: "mobile",
      label: chapterLabel(d, "mobile"),
      heading: d.mobileHeading,
      body: (
        <ul className={styles.phones}>
          {details.mobileScreens.slice(0, 5).map((screen, index) => {
            const caption = screen.caption || d.mobileAlt(project.title, index + 1);
            return (
              <li key={`${screen.url}-${index}`}>
                <figure className={styles.phoneFigure}>
                  <div className={styles.phoneFrame}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
                    <img src={screen.url} alt={caption} loading="lazy" />
                  </div>
                  <figcaption>
                    <span className={styles.captionNum} aria-hidden="true">
                      {two(index + 1)}
                    </span>
                    {caption}
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>
      ),
    });
  }

  if (hasChapter("stack", facts)) {
    chapters.push({
      key: "stack",
      label: chapterLabel(d, "stack"),
      heading: d.stackHeading,
      count: d.stackCount(project.tech.length),
      body: (
        <>
          <p className={styles.text}>{d.stackIntro}</p>
          <ul className={styles.stackList}>
          {project.tech.map((item) => {
            const mark = stackMark(item);
            return (
              <li key={item} className={styles.stackItem}>
                {mark.kind === "logo" ? (
                  <span className={styles.stackMark} aria-hidden="true">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local svg marks */}
                    <img src={mark.src} alt="" loading="lazy" />
                  </span>
                ) : null}
                <span>{mark.kind === "logo" ? item : mark.text}</span>
              </li>
            );
          })}
          </ul>
        </>
      ),
    });
  }

  if (hasChapter("screens", facts)) {
    chapters.push({
      key: "screens",
      label: chapterLabel(d, "screens"),
      heading: d.screensHeading,
      count: d.screensCount(details.gallery.length),
      body: (
        <ol className={styles.screens}>
          {details.gallery.map((screen, index) => {
            const caption = screen.caption || d.galleryAlt(project.title, index + 1);
            return (
              <li key={`${screen.url}-${index}`}>
                <figure className={styles.screenFigure}>
                  <div className={styles.screenFrame}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
                    <img src={screen.url} alt={caption} loading="lazy" />
                  </div>
                  <figcaption>
                    <span className={styles.captionNum} aria-hidden="true">
                      {two(index + 1)}
                    </span>
                    {caption}
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ol>
      ),
    });
  }

  const otherHome = locale === "ar" ? "/" : "/ar";

  return (
    <div className={styles.page} data-locale={locale}>
      <main id="main" className={styles.main}>
        <header className={styles.topRow}>
          <Link className={styles.back} href={`${home}#projects`}>
            <span aria-hidden="true">←</span> {d.allProjects}
          </Link>
          {total > 0 ? (
            <span className={styles.barCount}>
              <span aria-hidden="true">
                {two(position)} / {two(total)}
              </span>
              <span className={styles.srOnly}>{d.counter(position, total)}</span>
            </span>
          ) : (
            <span />
          )}
          <div className={styles.topSteps}>
            {previous ? (
              <Link className={styles.barStep} href={`${basePath}/${previous.slug}`}>
                <span aria-hidden="true">←</span> {d.previous}
              </Link>
            ) : null}
            {next ? (
              <Link className={styles.barStep} href={`${basePath}/${next.slug}`}>
                {d.next} <span aria-hidden="true">→</span>
              </Link>
            ) : null}
            <Link
              className={styles.lang}
              href={languageHref ?? otherHome}
              lang={locale === "ar" ? "en" : "ar"}
              aria-label={locale === "ar" ? "English" : "العربية"}
              title={locale === "ar" ? "English" : "العربية"}
            >
              {locale === "ar" ? "en" : "ع"}
            </Link>
          </div>
        </header>

        <header className={styles.hero}>
          <p className={styles.kicker}>
            {project.status ? (
              <span className={styles.badge} data-status={project.status}>
                {t.projects.status[project.status]}
              </span>
            ) : null}
            {project.category ? <span>{t.projects.category[project.category]}</span> : null}
            {project.year ? <span>{project.year}</span> : null}
            {details.role ? <span>{details.role}</span> : null}
          </p>
          <h1 className={styles.title}>
            {project.title}
            {project.tagline ? <span className={styles.titleTagline}>{" – "}{project.tagline}</span> : null}
          </h1>
          {details.summary.trim() ? <p className={styles.summary}>{details.summary}</p> : null}
          {details.liveUrl || details.repoUrl ? (
            <div className={styles.actions}>
              {details.liveUrl ? (
                <a className={styles.primary} href={details.liveUrl} target="_blank" rel="noopener noreferrer">
                  {d.live} <span aria-hidden="true">↗</span>
                </a>
              ) : null}
              {details.repoUrl ? (
                <a className={styles.secondary} href={details.repoUrl} target="_blank" rel="noopener noreferrer">
                  {d.repo} <span aria-hidden="true">↗</span>
                </a>
              ) : null}
            </div>
          ) : null}
        </header>

        {domain ? <p className={styles.domainAbove}>{domain}</p> : null}

        {project.coverUrl || details.heroPhoneImage ? (
          <div className={styles.heroMedia}>
            {project.coverUrl ? (
              <figure className={styles.coverFigure}>
                {/* The card's cover carries the same name: one morph from the section into the page. */}
                <ViewTransition name="project-cover" share="morph" default="none">
                  <div className={styles.coverFrame}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
                    <img src={project.coverUrl} alt={t.projects.previewAlt(project.title)} />
                  </div>
                </ViewTransition>
              </figure>
            ) : null}
            {details.heroPhoneImage ? (
              <figure
                className={`${styles.heroPhoneFigure} ${project.coverUrl ? "" : styles.heroPhoneStatic}`}
              >
                <div className={styles.heroPhoneFrame}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
                  <img
                    src={details.heroPhoneImage}
                    alt={d.heroPhoneAlt(project.title)}
                    loading="lazy"
                  />
                </div>
              </figure>
            ) : null}
          </div>
        ) : null}

        {/* One chapter needs no table of contents. */}
        {chapters.length > 1 ? (
          <ProjectToc
            ariaLabel={d.onThisPage}
            items={chapters.map((chapter) => ({ key: chapter.key, label: chapter.label }))}
          />
        ) : null}

        {chapters.map((chapter, index) => (
          <section key={chapter.key} id={chapter.key} className={styles.chapter}>
            <div className={styles.chapterHead}>
              <p className={styles.eyebrow}>
                <span className={styles.blockNum}>{two(index + 1)}</span>
                {chapter.label}
              </p>
              {chapter.count ? <p className={styles.count}>{chapter.count}</p> : null}
            </div>
            {chapter.heading ? <h2 className={styles.statement}>{chapter.heading}</h2> : null}
            {chapter.body}
          </section>
        ))}

        {next ? (
          <Link className={styles.nextCard} href={`${basePath}/${next.slug}`}>
            {next.coverUrl ? (
              <span className={styles.nextCover}>
                {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
                <img src={next.coverUrl} alt="" loading="lazy" />
              </span>
            ) : null}
            <span className={styles.nextBody}>
              <span className={styles.nextMeta}>
                {d.nextCaseStudy}
                {next.position ? ` · ${two(next.position)}` : ""}
                {next.category ? ` · ${t.projects.category[next.category]}` : ""}
              </span>
              <strong className={styles.nextTitle}>{next.title}</strong>
              {next.tagline ? <span className={styles.nextTagline}>{next.tagline}</span> : null}
              <span className={styles.nextCue}>
                {t.projects.view} <span aria-hidden="true">→</span>
              </span>
            </span>
          </Link>
        ) : null}

        <footer className={styles.footer}>
          <Link href={home}>{d.backToPortfolio}</Link>
        </footer>
      </main>
    </div>
  );
}
