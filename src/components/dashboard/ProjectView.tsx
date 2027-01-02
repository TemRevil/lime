"use client";

/* eslint-disable @next/next/no-img-element -- see Marks.tsx */
import { useRef, useState, ViewTransition, type KeyboardEvent, type ReactNode } from "react";
import { removeProjectAndLeave } from "@/app/dashboard/(owner)/actions";
import { ProjectLightbox } from "@/components/projects/Lightbox";
import prose from "@/components/projects/project-page.module.css";
import { hasDownload, KINDS } from "@/lib/dashboard/projectForm";
import type { Contributor, DashboardProject, Tech } from "@/lib/dashboard/types";
import { renderMarkdown } from "@/lib/projects/markdown";
import { icons } from "./icons";
import { Avatar, TechMark } from "./Marks";
import { ProjectModal } from "./ProjectModal";
import { RemoveDialog } from "./RemoveDialog";
import { RowMenu } from "./RowMenu";
import { Empty, SectionHead } from "./Section";
import styles from "./dashboard.module.css";

const SECTIONS = [
  { id: "overview", label: "Overview", icon: icons.text },
  { id: "images", label: "Images", icon: icons.image },
] as const;
const ZOOM = { enlarge: "Enlarge:", close: "Close", previous: "Previous image", next: "Next image" };
type SectionId = (typeof SECTIONS)[number]["id"];

/** A link as people read it: no protocol, no closing slash. */
const short = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** One project in full, as the dashboard knows it: drafts have this page too, unlike the site's. */
export function ProjectView({
  project,
  contributors,
  tech,
  back,
}: {
  project: DashboardProject;
  contributors: Contributor[];
  tech: Tech[];
  back: { href: string; label: string };
}) {
  const [section, setSection] = useState<SectionId>("overview");
  const [open, setOpen] = useState<"edit" | "remove" | null>(null);
  const [zoomed, setZoomed] = useState<number | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const images = [...(project.cover_url ? [{ url: project.cover_url, caption: "" }] : []), ...project.gallery];
  const icon = new Map(tech.map((t) => [t.name.toLowerCase(), t.icon_url]));
  const links = [
    { label: "Live site", icon: icons.globe, href: project.live_url },
    { label: "Code", icon: icons.code, href: project.repo_url },
    { label: "Download", icon: icons.download, href: hasDownload(project.category) ? project.download_url : null },
  ].flatMap((link) => (link.href ? [{ ...link, href: link.href }] : []));

  const onBarKey = (e: KeyboardEvent) => {
    const at = SECTIONS.findIndex((s) => s.id === section);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: SECTIONS.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = (to + SECTIONS.length) % SECTIONS.length;
    setSection(SECTIONS[next].id);
    bar.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next].focus();
  };

  return (
    <>
      <SectionHead title={project.title} icon="projects" back={back} badge={project.published ? null : "Draft"}>
        <button type="button" className={styles.primary} onClick={() => setOpen("edit")}>
          {icons.edit}
          Edit
        </button>
        <RowMenu
          label={`Actions for ${project.title}`}
          items={[
            { label: "Open on the site", icon: icons.globe, href: project.published ? `/projects/${project.slug}` : null, why: "A draft is not on the site" },
            { label: "View code", icon: icons.code, href: project.repo_url, why: "No repo link yet" },
            { label: "Remove", icon: icons.trash, danger: true, onSelect: () => setOpen("remove") },
          ]}
        />
      </SectionHead>

      <div ref={bar} role="tablist" aria-label="Parts of the project" className={styles.sectionBar} onKeyDown={onBarKey}>
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            id={`tab-${s.id}`}
            className={styles.sectionTab}
            aria-selected={s.id === section}
            aria-controls="project-part"
            tabIndex={s.id === section ? 0 : -1}
            onClick={() => setSection(s.id)}
          >
            {s.icon}
            {s.label}
            {s.id === "images" ? <span className={styles.count}>{images.length}</span> : null}
          </button>
        ))}
      </div>

      <div id="project-part" role="tabpanel" aria-labelledby={`tab-${section}`} className={styles.record}>
        {section === "overview" ? (
          <div className={styles.overview}>
            <ViewTransition name={`dashboard-${project.slug}`} share="morph" default="none">
              <div className={styles.cover}>{project.cover_url ? <img src={project.cover_url} alt={`Cover of ${project.title}`} /> : icons.image}</div>
            </ViewTransition>
            <section className={styles.about}>
              {(
                [
                  { title: "Overview", icon: icons.text, text: project.description },
                  { title: "Challenge", icon: icons.alert, text: project.problem },
                  { title: "Solution", icon: icons.bulb, text: project.solution },
                ] as const
              )
                .filter((part) => part.text.trim() !== "")
                .map((part) => (
                  <div key={part.title} className={styles.aboutPart}>
                    <h2 className={styles.aboutTitle}>
                      {part.icon}
                      {part.title}
                    </h2>
                    <div className={prose.prose}>{renderMarkdown(part.text)}</div>
                  </div>
                ))}
              {[project.description, project.problem, project.solution].every((text) => text.trim() === "") ? <p className={styles.soft}>None yet</p> : null}
            </section>
            <aside className={styles.facts} aria-label="Details">
              <Fact title="Kind" icon={icons.projects}>
                <p>{KINDS.find((k) => k.value === project.category)?.label}</p>
              </Fact>
              <Fact title="Views" icon={icons.eye}>
                <p>{project.views.toLocaleString("en-US")}</p>
              </Fact>
              <Fact title="Contributors" icon={icons.people}>
                {project.contributors.length ? (
                  <ul className={styles.factList} role="list">
                    {project.contributors.map((person) => (
                      <li key={person.id}>
                        <Avatar name={person.name} src={person.avatar_url} />
                        {person.url ? <Out href={person.url}>{person.name}</Out> : person.name}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Fact>
              <Fact title="Links" icon={icons.link}>
                {links.length ? (
                  <ul className={styles.factList} role="list">
                    {links.map((link) => (
                      <li key={link.label}>
                        <span className={styles.menuIcon} title={link.label}>
                          {link.icon}
                        </span>
                        <Out href={link.href}>
                          <span className={styles.hidden}>{link.label}: </span>
                          {short(link.href)}
                        </Out>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Fact>
              <Fact title="Tech stack" icon={icons.layers}>
                {project.tech.length ? (
                  <ul className={styles.tags} role="list">
                    {project.tech.map((name) => {
                      const hidden =
                        project.priority_tech !== null && !project.priority_tech.some((p) => p.toLowerCase() === name.toLowerCase());
                      return (
                        <li key={name} className={styles.tag} data-hidden={hidden || undefined} title={hidden ? "Hidden on the project page" : undefined}>
                          <TechMark name={name} icon={icon.get(name.toLowerCase()) ?? null} />
                          {name}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </Fact>
            </aside>
          </div>
        ) : images.length ? (
          <ul className={styles.shots} role="list">
            {images.map((image, i) => (
              <li key={image.url}>
                <button type="button" className={styles.shot} onClick={() => setZoomed(i)}>
                  <img src={image.url} alt={`Enlarge ${image.caption || `image ${i + 1}`}`} loading="lazy" />
                  {i === 0 && project.cover_url ? <span className={styles.badge}>Cover</span> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon="image" title="No images yet" text="Add them from Edit. The first one is the cover." />
        )}
      </div>

      {zoomed !== null ? (
        <ProjectLightbox
          items={images.map((image, i) => ({ url: image.url, caption: image.caption || `${project.title}, image ${i + 1}` }))}
          index={zoomed}
          strings={ZOOM}
          rtl={false}
          onClose={() => setZoomed(null)}
          onSetIndex={setZoomed}
        />
      ) : null}
      {open === "edit" ? <ProjectModal project={project} contributors={contributors} tech={tech} onClose={() => setOpen(null)} /> : null}
      {open === "remove" ? (
        <RemoveDialog
          name={project.title}
          text="The project, its page and its view count will be gone. This cannot be undone."
          remove={() => removeProjectAndLeave(project.id)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

function Fact({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className={styles.fact}>
      <h2 className={styles.factTitle}>
        {icon}
        {title}
      </h2>
      {children ?? <p className={styles.soft}>None</p>}
    </section>
  );
}

function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className={styles.outLink} href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
