"use client";

/* eslint-disable @next/next/no-img-element -- see Marks.tsx */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, ViewTransition } from "react";
import { removeProject } from "@/app/dashboard/(owner)/actions";
import type { Contributor, DashboardProject, Tech } from "@/lib/dashboard/types";
import { icons } from "./icons";
import { Avatar, TechMark } from "./Marks";
import { ProjectModal } from "./ProjectModal";
import { RemoveDialog } from "./RemoveDialog";
import { RowMenu } from "./RowMenu";
import { Empty, SectionHead } from "./Section";
import styles from "./dashboard.module.css";

const TAGS_SHOWN = 3;
const PEOPLE_SHOWN = 4;

export function ProjectsSection({
  projects,
  contributors,
  tech,
}: {
  projects: DashboardProject[];
  contributors: Contributor[];
  tech: Tech[];
}) {
  const [open, setOpen] = useState<{ what: "edit"; project: DashboardProject | null } | { what: "remove"; project: DashboardProject } | null>(null);
  const router = useRouter();
  // The list stays until the project's page is ready, so its cover can grow into the page's.
  const [going, startGoing] = useTransition();
  const [target, setTarget] = useState("");
  const view = (slug: string) => {
    setTarget(slug);
    startGoing(() => router.push(`/dashboard/projects/${slug}`));
  };
  const icon = new Map(tech.map((t) => [t.name.toLowerCase(), t.icon_url]));
  const add = (
    <button type="button" className={styles.primary} onClick={() => setOpen({ what: "edit", project: null })}>
      {icons.plus}
      <span>
        Add<span className={styles.rest}> project</span>
      </span>
    </button>
  );

  return (
    <>
      <SectionHead title="Projects" icon="projects">
        {projects.length > 0 ? add : null}
      </SectionHead>
      {projects.length === 0 ? (
        <Empty icon="projects" title="No projects yet" text="Add the first one. It stays a draft until you put it on the site.">
          {add}
        </Empty>
      ) : (
        <div className={styles.panel}>
          <table className={styles.table} data-table="projects">
            <thead>
              <tr>
                <th scope="col">Project</th>
                <th scope="col">Tags</th>
                <th scope="col">Contributors</th>
                <th scope="col" className={styles.number}>
                  Views
                </th>
                <th scope="col" className={styles.actionsCell}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {projects.map((project) => (
                <tr key={project.id} data-going={(going && target === project.slug) || undefined}>
                  <th scope="row">
                    <span className={styles.identity}>
                      <ViewTransition name={`dashboard-${project.slug}`} share="morph" default="none">
                        <span className={styles.thumb}>{project.cover_url ? <img src={project.cover_url} alt="" loading="lazy" /> : icons.image}</span>
                      </ViewTransition>
                      <Link
                        href={`/dashboard/projects/${project.slug}`}
                        className={styles.name}
                        onNavigate={(e) => {
                          e.preventDefault();
                          view(project.slug);
                        }}
                      >
                        {project.title}
                      </Link>
                      {project.published ? null : <span className={styles.badge}>Draft</span>}
                    </span>
                  </th>
                  <td data-label="Tags">
                    {project.tech.length ? (
                      <ul className={styles.tags} role="list">
                        {project.tech.slice(0, TAGS_SHOWN).map((name) => (
                          <li key={name} className={styles.tag}>
                            <TechMark name={name} icon={icon.get(name.toLowerCase()) ?? null} />
                            {name}
                          </li>
                        ))}
                        {project.tech.length > TAGS_SHOWN ? (
                          <li className={styles.tag} title={project.tech.slice(TAGS_SHOWN).join(", ")}>
                            +{project.tech.length - TAGS_SHOWN}
                          </li>
                        ) : null}
                      </ul>
                    ) : (
                      <span className={styles.soft}>None</span>
                    )}
                  </td>
                  <td data-label="Contributors">
                    <People people={project.contributors} />
                  </td>
                  <td data-label="Views" className={styles.number}>
                    {project.views.toLocaleString("en-US")}
                  </td>
                  <td className={styles.actionsCell}>
                    <RowMenu
                      label={`Actions for ${project.title}`}
                      items={[
                        { label: "View", icon: icons.eye, onSelect: () => view(project.slug) },
                        { label: "Edit", icon: icons.edit, onSelect: () => setOpen({ what: "edit", project }) },
                        { label: "View code", icon: icons.code, href: project.repo_url, why: "No repo link yet" },
                        { label: "Remove", icon: icons.trash, danger: true, onSelect: () => setOpen({ what: "remove", project }) },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open?.what === "edit" ? (
        <ProjectModal project={open.project} contributors={contributors} tech={tech} onClose={() => setOpen(null)} />
      ) : null}
      {open?.what === "remove" ? (
        <RemoveDialog
          name={open.project.title}
          text="The project, its page and its view count will be gone. This cannot be undone."
          remove={() => removeProject(open.project.id)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

function People({ people }: { people: Contributor[] }) {
  if (people.length === 0) return <span className={styles.soft}>None</span>;
  const names = people.map((p) => p.name).join(", ");
  return (
    <span className={styles.people} title={names}>
      <span className={styles.faces}>
        {people.slice(0, PEOPLE_SHOWN).map((p) => (
          <Avatar key={p.id} name={p.name} src={p.avatar_url} />
        ))}
      </span>
      {people.length === 1 ? (
        <span className={styles.name}>{people[0].name}</span>
      ) : (
        <>
          <span aria-hidden="true">{people.length > PEOPLE_SHOWN ? `+${people.length - PEOPLE_SHOWN}` : ""}</span>
          <span className={styles.hidden}>{names}</span>
        </>
      )}
    </span>
  );
}
