"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import {
  deleteProject,
  reorderProjects,
  setProjectFlags,
} from "@/app/dashboard/projects/actions";
import type { Project } from "@/lib/projects/schema";
import { formatViews } from "@/lib/projects/views";
import { shareView } from "@/lib/viewTransition";
import { DeleteProjectDialog } from "./DeleteProjectDialog";
import { EyeIcon, ProjectIcon } from "./ProjectIcon";
import { ProjectFormDialog, type FormTarget } from "./ProjectFormDialog";
import styles from "./projects.module.css";

type Props = {
  initial: Project[];
  usedTags: string[];
  /** Total views per project id; dashboard-only, read with the secret key. */
  views: Record<string, number>;
};

type View = "table" | "cards";

/**
 * The projects dashboard: a table or card list plus every project action in a dialog.
 *
 * Add, edit and delete open as native modal <dialog>s over the list instead of
 * navigating to their own pages. Each dialog morphs out of (and back into) the
 * row that opened it through `shareView`; the row's title (table) or the card
 * itself (cards) is the shared anchor.
 */
export function ProjectList({ initial, usedTags, views }: Props) {
  const router = useRouter();
  const [view, setView] = useState<View>("table");
  const [rows, setRows] = useState(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const [formTarget, setFormTarget] = useState<FormTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const formDialog = useRef<HTMLDialogElement>(null);
  const formPanel = useRef<HTMLDivElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const deletePanel = useRef<HTMLDivElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const rowRefs = useRef(new Map<string, HTMLElement>());
  const handleRefs = useRef(new Map<string, HTMLElement>());

  // A modal owns the page: no scrolling behind it.
  useEffect(() => {
    if (!formTarget && !deleteTarget) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [formTarget, deleteTarget]);

  // Status messages are transient: clear them so they don't go stale.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  function setRowRef(id: string, element: HTMLElement | null) {
    if (element) rowRefs.current.set(id, element);
    else rowRefs.current.delete(id);
  }

  function setHandleRef(id: string, element: HTMLElement | null) {
    if (element) handleRefs.current.set(id, element);
    else handleRefs.current.delete(id);
  }

  function openForm(target: FormTarget) {
    const name = target.project ? `project-${target.project.id}` : "project-new";
    const from = target.project ? rowRefs.current.get(target.project.id) ?? null : newButton.current;
    void shareView({
      name,
      from,
      update: () => {
        flushSync(() => setFormTarget(target));
        formDialog.current?.showModal();
        formPanel.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
      },
      to: () => formPanel.current,
    });
  }

  function closeForm() {
    const target = formTarget;
    if (!target) return;
    const name = target.project ? `project-${target.project.id}` : "project-new";
    const anchor = target.project ? rowRefs.current.get(target.project.id) ?? null : newButton.current;
    void shareView({
      name,
      from: formPanel.current,
      update: () => {
        flushSync(() => setFormTarget(null));
        formDialog.current?.close();
      },
      to: () => anchor,
    });
  }

  function handleSaved(project: Project) {
    const target = formTarget;
    if (!target) return;
    const name = target.project ? `project-${target.project.id}` : "project-new";
    void shareView({
      name,
      from: formPanel.current,
      update: () => {
        flushSync(() => {
          setRows((current) => {
            const exists = current.some((row) => row.id === project.id);
            return exists
              ? current.map((row) => (row.id === project.id ? project : row))
              : [...current, project];
          });
          setFormTarget(null);
        });
        formDialog.current?.close();
      },
      to: () => rowRefs.current.get(project.id) ?? newButton.current,
    });
    setNotice(target.project ? `Saved “${project.title}”.` : `Added “${project.title}”.`);
    router.refresh();
  }

  function openDelete(project: Project) {
    setDeleteError(null);
    void shareView({
      name: `project-${project.id}`,
      from: rowRefs.current.get(project.id) ?? null,
      update: () => {
        flushSync(() => setDeleteTarget(project));
        deleteDialog.current?.showModal();
      },
      to: () => deletePanel.current,
    });
  }

  function closeDelete(): Promise<void> {
    if (!deleteTarget) return Promise.resolve();
    const anchor = rowRefs.current.get(deleteTarget.id) ?? null;
    return shareView({
      name: `project-${deleteTarget.id}`,
      from: deletePanel.current,
      update: () => {
        flushSync(() => setDeleteTarget(null));
        deleteDialog.current?.close();
      },
      to: () => anchor,
    });
  }

  async function confirmDelete() {
    if (!deleteTarget || deletePending) return;
    const target = deleteTarget;
    setDeletePending(true);
    setDeleteError(null);
    const result = await deleteProject(target.id);
    if (!result.ok) {
      setDeleteError(result.error);
      setDeletePending(false);
      return;
    }
    // Let the dialog morph back into its row before the row disappears.
    await closeDelete();
    setDeletePending(false);
    setRows((current) => current.filter((row) => row.id !== target.id));
    setNotice(`Deleted “${target.title}”.`);
    router.refresh();
  }

  async function toggle(project: Project, flags: { published?: boolean; featured?: boolean }) {
    const previous = rows;
    setRows((current) => current.map((row) => (row.id === project.id ? { ...row, ...flags } : row)));
    const result = await setProjectFlags(project.id, flags);
    if (!result.ok) {
      setRows(previous);
      setNotice(result.error);
    } else {
      setNotice("Saved.");
      router.refresh();
    }
  }

  async function persistOrder(next: Project[], rollback: Project[]) {
    const result = await reorderProjects(next.map((row) => row.id));
    setNotice(result.ok ? "Order saved." : result.error);
    if (!result.ok) setRows(rollback);
  }

  async function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = rows.findIndex((row) => row.id === dragId);
    const to = rows.findIndex((row) => row.id === targetId);
    if (from < 0 || to < 0) return;
    const previous = rows;
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setRows(next);
    setDragId(null);
    setOverId(null);
    await persistOrder(next, previous);
  }

  async function moveBy(id: string, delta: number) {
    const from = rows.findIndex((row) => row.id === id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= rows.length) return;
    const previous = rows;
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setRows(next);
    await persistOrder(next, previous);
    requestAnimationFrame(() => handleRefs.current.get(id)?.focus());
  }

  /** The ⠿ grip shared by both views: mouse drag plus arrow keys. */
  function dragHandle(project: Project, className: string) {
    return (
      <span
        ref={(element) => setHandleRef(project.id, element)}
        className={className}
        data-drag-handle
        role="button"
        tabIndex={0}
        draggable
        title="Drag to reorder, or use the arrow keys"
        aria-label={`Reorder ${project.title}. Use the arrow keys.`}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", project.id);
          setDragId(project.id);
        }}
        onDragEnd={() => {
          setDragId(null);
          setOverId(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowUp") {
            event.preventDefault();
            void moveBy(project.id, -1);
          }
          if (event.key === "ArrowDown") {
            event.preventDefault();
            void moveBy(project.id, 1);
          }
        }}
      >
        ⠿
      </span>
    );
  }

  const dragRowProps = (project: Project) => ({
    "data-dragging": dragId === project.id,
    "data-over": overId === project.id && dragId !== project.id,
    onDragOver: (event: React.DragEvent) => {
      event.preventDefault();
      if (dragId && dragId !== project.id) setOverId(project.id);
    },
    onDrop: (event: React.DragEvent) => {
      event.preventDefault();
      void dropOn(project.id);
    },
  });

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>Projects</h1>
          <p className={styles.sub}>
            {rows.length > 0
              ? `${rows.length} ${rows.length === 1 ? "project" : "projects"} · drag ${
                  view === "table" ? "rows" : "cards"
                } to reorder. `
              : ""}
            Published projects appear on the English homepage; Arabic stays hand-written.
          </p>
        </div>
        <div className={styles.headActions}>
          {rows.length > 0 && (
            <div className={styles.viewToggle} role="group" aria-label="Project layout">
              <button type="button" aria-pressed={view === "table"} onClick={() => setView("table")}>
                Table
              </button>
              <button type="button" aria-pressed={view === "cards"} onClick={() => setView("cards")}>
                Cards
              </button>
            </div>
          )}
          <button ref={newButton} type="button" className={styles.primary} onClick={() => openForm({ project: null })}>
            + New project
          </button>
        </div>
      </div>

      {notice && (
        <p role="status" className={styles.toast}>
          {notice}
        </p>
      )}

      {rows.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>No projects yet</p>
          <p className={styles.sub}>Start with a title, a tagline and one tech tag — the rest can wait.</p>
          <button type="button" className={styles.primary} onClick={() => openForm({ project: null })}>
            + New project
          </button>
        </div>
      ) : view === "table" ? (
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-label="Projects">
            <thead>
              <tr>
                <th scope="col">Order</th>
                <th scope="col">Project</th>
                <th scope="col">Type</th>
                <th scope="col">Published</th>
                <th scope="col">Featured</th>
                <th scope="col">Views</th>
                <th scope="col" className={styles.cellActions}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((project) => {
                const count = views[project.id] ?? 0;
                return (
                  <tr key={project.id} className={styles.row} {...dragRowProps(project)}>
                    <td className={styles.cellHandle}>{dragHandle(project, styles.rowHandle)}</td>
                    <td>
                      <div className={styles.projectCell}>
                        <ProjectIcon category={project.category} className={styles.projectIcon} />
                        <div className={styles.projectText}>
                          <button
                            ref={(element) => setRowRef(project.id, element)}
                            type="button"
                            className={styles.rowTitle}
                            onClick={() => openForm({ project })}
                          >
                            {project.title}
                          </button>
                          <span className={styles.rowSlug}>{project.slug}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className={styles.rowBadges}>
                        <span className={styles.badge}>{project.category}</span>
                        <span className={`${styles.badge} ${project.status === "live" ? styles.badgeLive : ""}`}>
                          {project.status}
                        </span>
                        {project.published ? null : <span className={styles.badge}>Draft</span>}
                      </div>
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        className={styles.rowCheck}
                        checked={project.published}
                        aria-label={`Published: ${project.title}`}
                        onChange={(event) => void toggle(project, { published: event.target.checked })}
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        className={styles.rowCheck}
                        checked={project.featured}
                        aria-label={`Featured: ${project.title}`}
                        onChange={(event) => void toggle(project, { featured: event.target.checked })}
                      />
                    </td>
                    <td>
                      <span className={styles.views} title={`${count} ${count === 1 ? "view" : "views"}`}>
                        <EyeIcon className={styles.viewsIcon} />
                        {formatViews(count)}
                      </span>
                    </td>
                    <td className={styles.cellActions}>
                      <div className={styles.rowActions}>
                        <button
                          type="button"
                          className={`${styles.ghost} ${styles.small}`}
                          onClick={() => openForm({ project })}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={`${styles.ghost} ${styles.small}`}
                          onClick={() => openDelete(project)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <ul className={styles.grid} aria-label="Projects">
          {rows.map((project) => (
            <li
              key={project.id}
              ref={(element) => setRowRef(project.id, element)}
              className={styles.card}
              data-dragging={dragId === project.id}
              data-over={overId === project.id && dragId !== project.id}
              onDragOver={(event) => {
                event.preventDefault();
                if (dragId && dragId !== project.id) setOverId(project.id);
              }}
              onDrop={(event) => {
                event.preventDefault();
                void dropOn(project.id);
              }}
            >
              <div className={styles.cardCover}>
                {project.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={project.cover_url} alt="" loading="lazy" />
                ) : (
                  <span className={styles.cardCoverEmpty}>No cover yet</span>
                )}
                {dragHandle(project, styles.cardHandle)}
              </div>

              <div className={styles.cardBody}>
                <div className={styles.cardBadges}>
                  <span className={`${styles.badge} ${project.status === "live" ? styles.badgeLive : ""}`}>
                    {project.status}
                  </span>
                  <span className={styles.badge}>{project.category}</span>
                  {project.featured ? <span className={styles.badge}>Featured</span> : null}
                  {project.published ? null : <span className={styles.badge}>Draft</span>}
                </div>

                <h2 className={styles.cardTitle}>
                  <button type="button" onClick={() => openForm({ project })}>
                    {project.title}
                  </button>
                </h2>
                <p className={styles.cardSlug}>{project.slug}</p>

                <div className={styles.cardToggles}>
                  <label className={styles.switch}>
                    <input
                      type="checkbox"
                      checked={project.published}
                      onChange={(event) => void toggle(project, { published: event.target.checked })}
                    />
                    Published
                  </label>
                  <label className={styles.switch}>
                    <input
                      type="checkbox"
                      checked={project.featured}
                      onChange={(event) => void toggle(project, { featured: event.target.checked })}
                    />
                    Featured
                  </label>
                </div>

                <div className={styles.cardActions}>
                  <button
                    type="button"
                    className={`${styles.ghost} ${styles.small}`}
                    onClick={() => openForm({ project })}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={`${styles.ghost} ${styles.small}`}
                    onClick={() => openDelete(project)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ProjectFormDialog
        dialogRef={formDialog}
        panelRef={formPanel}
        target={formTarget}
        usedTags={usedTags}
        onRequestClose={closeForm}
        onSaved={handleSaved}
      />
      <DeleteProjectDialog
        dialogRef={deleteDialog}
        panelRef={deletePanel}
        project={deleteTarget}
        pending={deletePending}
        error={deleteError}
        onRequestClose={() => void closeDelete()}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
