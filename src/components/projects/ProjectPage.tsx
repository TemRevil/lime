import Link from "next/link";
import { Fragment, ViewTransition, type CSSProperties } from "react";
import { twoDigits } from "@/lib/format";
import { UI, type Locale } from "@/lib/i18n";
import { chapterLabel, hasChapter, CHAPTER_KEYS, type ChapterFacts } from "@/lib/projects/chapters";
import { renderMarkdown } from "@/lib/projects/markdown";
import type { ProjectNeighbor, ProjectPageModel } from "@/lib/projects/portfolio";
import { stackMark } from "@/lib/stackField";
import { HeroShot } from "./HeroShot";
import { ZoomImage, type ZoomItem, type ZoomStrings } from "./Lightbox";
import { ProjectToc, type TocItem } from "./ProjectToc";
import { ScreensReel } from "./ScreensReel";
import styles from "./project-page.module.css";

/** The host printed in the hero shot's address pill; empty when the URL is not one. */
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
        <span aria-hidden="true">{locale === "ar" ? "→" : "←"}</span> {t.projects.details.allProjects}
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

/**
 * One project's page, laid out like the reference case study: a back pill
 * with the position counter and round neighbour buttons, a hero (title
 * rising word by word, lead, one live button, the cover in a browser-chrome
 * frame that flattens as it scrolls into view, a phone overlapping it), a
 * sticky chapter pill, then the story in six chapters - overview as big
 * text beside a sticky label, challenge and solution as alternating splits
 * whose screenshots zoom, a phone row, floating stack tiles, a screens
 * reel - and a full-bleed next-project band.
 *
 * Shared by the English and Arabic routes (both read database rows, the
 * Arabic one from the `*_ar` fields), so every chapter renders only when
 * its field has something in it. Features, the result line, the repo link
 * and the status kicker are kept in the data but no longer rendered.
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
  const rtl = locale === "ar";
  const home = locale === "ar" ? "/ar" : "/";
  const basePath = locale === "ar" ? "/ar/projects" : "/projects";
  const domain = details.liveUrl ? domainOf(details.liveUrl) : "";
  const facts: ChapterFacts = {
    description: details.description,
    problem: details.problem,
    solution: details.solution,
    tech: project.tech,
    mobileScreens: details.mobileScreens,
    gallery: details.gallery,
  };

  const tocItems: TocItem[] = CHAPTER_KEYS.filter((key) => hasChapter(key, facts)).map((key) => ({
    key,
    label: chapterLabel(d, key),
  }));

  const zoomStrings: ZoomStrings = {
    enlarge: d.enlarge,
    close: d.close,
    previous: d.previousImage,
    next: d.nextImage,
  };

  // Direction-aware arrows: "back"/"previous" point toward the reader's start.
  const backArrow = rtl ? "→" : "←";
  const nextArrow = rtl ? "←" : "→";

  const titleText = project.tagline ? `${project.title} – ${project.tagline}` : project.title;
  const cover = project.coverUrl;
  const lead = details.summary.trim();

  const problemAlt = d.problemImageAlt(project.title);
  const solutionAlt = d.solutionImageAlt(project.title);

  const mobileItems: ZoomItem[] = details.mobileScreens.slice(0, 5).map((screen, index) => ({
    url: screen.url,
    caption: screen.caption || d.mobileAlt(project.title, index + 1),
  }));
  const galleryItems: ZoomItem[] = details.gallery.map((screen, index) => ({
    url: screen.url,
    caption: screen.caption || d.galleryAlt(project.title, index + 1),
  }));

  const otherHome = locale === "ar" ? "/" : "/ar";

  return (
    <div className={styles.page} data-locale={locale}>
      <main id="main" className={styles.main}>
        <header className={styles.topRow}>
          <Link className={styles.back} href={`${home}#projects`}>
            <span aria-hidden="true">{backArrow}</span> {d.allProjects}
          </Link>
          <div className={styles.pager}>
            {total > 0 ? (
              <>
                {/* Latin numeral ratio kept LTR so RTL bidi never swaps the two numbers. */}
                <span className={styles.barCount} aria-hidden="true" dir="ltr">
                  {`${twoDigits(position)} / ${twoDigits(total)}`}
                </span>
                <span className={styles.srOnly}>{d.counter(position, total)}</span>
              </>
            ) : null}
            {previous ? (
              <Link
                className={styles.pg}
                href={`${basePath}/${previous.slug}`}
                aria-label={`${d.previous}: ${previous.title}`}
              >
                <span aria-hidden="true">{backArrow}</span>
              </Link>
            ) : null}
            {next ? (
              <Link
                className={styles.pg}
                href={`${basePath}/${next.slug}`}
                aria-label={`${d.next}: ${next.title}`}
              >
                <span aria-hidden="true">{nextArrow}</span>
              </Link>
            ) : null}
            <Link
              className={styles.lang}
              href={languageHref ?? otherHome}
              lang={rtl ? "en" : "ar"}
              aria-label={rtl ? "English" : "العربية"}
              title={rtl ? "English" : "العربية"}
            >
              {rtl ? "en" : "ع"}
            </Link>
          </div>
        </header>

        <section className={styles.hero}>
          <div className={styles.dglow} aria-hidden="true" />
          <div className={styles.heroCopy}>
            <h1 className={styles.title}>
              {titleText
                .split(/\s+/)
                .filter(Boolean)
                .map((word, index) => (
                  <Fragment key={index}>
                    {index > 0 ? " " : null}
                    <span className={styles.w} aria-hidden="true">
                      <span style={{ "--d": index } as CSSProperties}>{word}</span>
                    </span>
                  </Fragment>
                ))}
              <span className={styles.srOnly}>{titleText}</span>
            </h1>
            {lead ? (
              <p className={`${styles.lead} ${styles.rise}`} style={{ "--d": 4 } as CSSProperties}>
                {lead}
              </p>
            ) : null}
            {details.liveUrl ? (
              <div className={`${styles.cta} ${styles.rise}`} style={{ "--d": 5 } as CSSProperties}>
                <a className={styles.btn} href={details.liveUrl} target="_blank" rel="noopener noreferrer">
                  {d.live}{" "}
                  <span className={styles.btnArrow} aria-hidden="true">
                    ↗
                  </span>
                </a>
              </div>
            ) : null}
          </div>

          {cover || details.heroPhoneImage ? (
            <div className={`${styles.stage} ${cover ? styles.stagePhone : ""}`}>
              {cover ? (
                <HeroShot className={styles.shot}>
                  <div className={styles.shotBar}>
                    <i />
                    <i />
                    <i />
                    {domain ? (
                      <span className={styles.shotUrl} dir="ltr" translate="no">
                        {domain}
                      </span>
                    ) : null}
                  </div>
                  {/* The card's cover carries the same name: one morph from the section into the page. */}
                  <ViewTransition name="project-cover" share="morph" default="none">
                    {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads, eager hero */}
                    <img src={cover} alt={t.projects.previewAlt(project.title)} fetchPriority="high" />
                  </ViewTransition>
                </HeroShot>
              ) : null}
              {details.heroPhoneImage ? (
                <figure className={cover ? styles.phoneHero : styles.phoneStatic}>
                  <div className={styles.phoneFrame}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
                    <img
                      src={details.heroPhoneImage}
                      alt={d.heroPhoneAlt(project.title)}
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                </figure>
              ) : null}
            </div>
          ) : null}
        </section>

        {/* One chapter needs no table of contents. */}
        {tocItems.length > 1 ? <ProjectToc ariaLabel={d.onThisPage} items={tocItems} /> : null}

        {hasChapter("overview", facts) ? (
          <section id="overview" className={styles.chapter}>
            <div className={styles.chGrid}>
              <div className={styles.chLabel}>
                <span className={styles.chBar} aria-hidden="true" />
                <h2>{d.overview}</h2>
              </div>
              <div className={`${styles.prose} ${styles.bigText}`}>{renderMarkdown(details.description)}</div>
            </div>
          </section>
        ) : null}

        {hasChapter("problem", facts) ? (
          <section id="problem" className={styles.chapter}>
            <div className={details.problemImage ? styles.split : styles.splitText}>
              <div className={styles.splitCopy}>
                <span className={styles.mono}>{d.problem}</span>
                <h2 className={styles.splitTitle}>{d.problemHeading}</h2>
                <p className={styles.splitText2}>{details.problem}</p>
              </div>
              {details.problemImage ? (
                <ZoomImage
                  items={[{ url: details.problemImage, caption: problemAlt }]}
                  index={0}
                  strings={zoomStrings}
                  rtl={rtl}
                  buttonClassName={styles.splitMedia}
                  alt={problemAlt}
                />
              ) : null}
            </div>
          </section>
        ) : null}

        {hasChapter("solution", facts) ? (
          <section id="solution" className={styles.chapter}>
            <div
              className={
                details.solutionImage ? `${styles.split} ${styles.splitFlip}` : styles.splitText
              }
            >
              <div className={styles.splitCopy}>
                <span className={styles.mono}>{d.solution}</span>
                <h2 className={styles.splitTitle}>{d.solutionHeading}</h2>
                <p className={styles.splitText2}>{details.solution}</p>
              </div>
              {details.solutionImage ? (
                <ZoomImage
                  items={[{ url: details.solutionImage, caption: solutionAlt }]}
                  index={0}
                  strings={zoomStrings}
                  rtl={rtl}
                  buttonClassName={styles.splitMedia}
                  alt={solutionAlt}
                />
              ) : null}
            </div>
          </section>
        ) : null}

        {hasChapter("mobile", facts) ? (
          <section id="mobile" className={`${styles.chapter} ${styles.phonesSection}`}>
            <div className={styles.bleedPad}>
              <div className={styles.reelHeadSimple}>
                <span className={styles.mono}>{d.mobile}</span>
                <h2 className={styles.reelTitle}>{d.mobileHeading}</h2>
              </div>
              <ul className={styles.phonesRow}>
                {mobileItems.map((item, index) => (
                  <li key={`${item.url}-${index}`} className={styles.phoneFig}>
                    <figure className={styles.phoneFigure}>
                      <ZoomImage
                        items={mobileItems}
                        index={index}
                        strings={zoomStrings}
                        rtl={rtl}
                        buttonClassName={styles.phoneBtn}
                        alt={item.caption}
                      />
                      <figcaption>{item.caption}</figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}

        {hasChapter("stack", facts) ? (
          <section id="stack" className={styles.chapter}>
            <div className={styles.chGrid}>
              <div className={styles.chLabel}>
                <span className={styles.chBar} aria-hidden="true" />
                <h2>{d.stack}</h2>
                <span className={styles.mono}>{d.stackCount(project.tech.length)}</span>
              </div>
              <p className={`${styles.bigText} ${styles.bigTextQuiet}`}>{d.stackIntro}</p>
            </div>
            <ul className={styles.techs}>
              {project.tech.map((item, index) => {
                const mark = stackMark(item);
                return (
                  <li key={item} className={styles.tech} style={{ "--i": index } as CSSProperties}>
                    {mark.kind === "logo" ? (
                      <>
                        <span className={styles.techMark} aria-hidden="true">
                          {/* eslint-disable-next-line @next/next/no-img-element -- local svg marks */}
                          <img src={mark.src} alt="" loading="lazy" decoding="async" />
                        </span>
                        <span className={styles.techName} translate="no">
                          {item}
                        </span>
                      </>
                    ) : (
                      // No logo: the short text mark is the tile's name, shown once.
                      <span className={`${styles.techMark} ${styles.techMarkText}`} translate="no">
                        {mark.text}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {hasChapter("screens", facts) ? (
          <section id="screens" className={`${styles.chapter} ${styles.reelSection}`}>
            <ScreensReel
              items={galleryItems}
              eyebrow={d.gallery}
              heading={d.screensHeading}
              regionLabel={d.screensRegion}
              previousLabel={d.previousScreen}
              nextLabel={d.nextScreen}
              strings={zoomStrings}
              rtl={rtl}
            />
          </section>
        ) : null}

        {next ? (
          <Link className={styles.nextBand} href={`${basePath}/${next.slug}`}>
            {next.coverUrl ? (
              <span className={styles.nextBg} aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element -- remote dashboard uploads */}
                <img src={next.coverUrl} alt="" loading="lazy" decoding="async" />
              </span>
            ) : null}
            <span className={styles.nextIn}>
              <span className={styles.nextMeta}>
                {d.nextCaseStudy}
                {next.position ? ` · ${twoDigits(next.position)}` : ""}
                {next.category ? ` · ${t.projects.category[next.category]}` : ""}
              </span>
              <strong className={styles.nextTitle}>{next.title}</strong>
              {next.tagline ? <span className={styles.nextTagline}>{next.tagline}</span> : null}
              <span className={styles.nextGo}>
                {t.projects.view}
                <span className={styles.nextGoCircle} aria-hidden="true">
                  {nextArrow}
                </span>
              </span>
            </span>
          </Link>
        ) : null}
      </main>
    </div>
  );
}
