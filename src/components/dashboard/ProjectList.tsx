"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import {
  bulkDeleteProjects,
  bulkSetPublished,
  deleteProject,
  duplicateProject,
  reorderProjects,
  setProjectFlags,
} from "@/app/dashboard/projects/actions";
import type { Project } from "@/lib/projects/schema";
import { formatViews } from "@/lib/projects/views";
import { stackMark } from "@/lib/stackField";
import { shareView } from "@/lib/viewTransition";
import { DeleteProjectDialog } from "./DeleteProjectDialog";
import {
  CopyIcon,
  ExternalIcon,
  EyeIcon,
  GithubIcon,
  PencilIcon,
  ProjectIcon,
  SearchIcon,
  TrashIcon,
} from "./ProjectIcon";
import { ProjectFormDialog, type FormTarget } from "./ProjectFormDialog";
import styles from "./projects.module.css";

type Props = {
  initial: Project[];
  usedTags: string[];
  /** Total views per project id; dashboard-only, read with the secret key. */
  views: Record<string, number>;
};

type View = "table" | "cards";

/** The floating row actions, pinned to the ⋮ button's box in viewport coordinates. */
type OpenMenu = { id: string; top: number; left: number; above: boolean };

/** What the search field matches against: everything a row shows, plus the rest of its identity. */
function matches(project: Project, needle: string): boolean {
  return [project.title, project.slug, project.tagline, project.category, project.status, ...project.tech]
    .join(" ")
    .toLowerCase()
    .includes(needle);
}

/** A project's tech as overlapping marks (the stack section's logos, initials otherwise). */
function TagMarks({ tech }: { tech: string[] }) {
  if (tech.length === 0) return <span className={styles.tagNone}>-</span>;
  const shown = tech.slice(0, 3);
  const extra = tech.length - shown.length;
  return (
    <span className={styles.tagStack} role="img" aria-label={`Tags: ${tech.join(", ")}`}>
      {shown.map((item) => {
        const mark = stackMark(item);
        return (
          <span key={item} className={styles.tagMark} title={item}>
            {mark.kind === "logo" ? (
              // eslint-disable-next-line @next/next/no-img-element -- small static SVGs; next/image adds nothing here
              <img src={mark.src} alt="" width={16} height={16} draggable={false} />
            ) : (
              <span aria-hidden="true">{mark.text.replace(/[{}]/g, "").slice(0, 2).toUpperCase()}</span>
            )}
          </span>
        );
      })}
      {extra > 0 && (
        <span className={styles.tagMore} title={tech.slice(3).join(", ")}>
          +{extra}
        </span>
      )}
    </span>
  );
}

/**
 * The projects dashboard: a searchable table (or the card grid) plus every project action.
 *
 * Add, edit and delete open as native modal <dialog>s over the list instead of
 * navigating to their own pages. Each dialog morphs out of (and back into) the
 * row that opened it through `shareView`; the row's title (table) or the card
 * itself (cards) is the shared anchor. The table's ⋮ opens a floating panel of
 * row actions, pinned to the button in viewport coordinates so the table's own
 * scroll area can never clip it.
 */
export function ProjectList({ initial, usedTags, views }: Props) {
  const router = useRouter();
  const [view, setView] = useState<View>("table");
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [rows, setRows] = useState(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const [formTarget, setFormTarget] = useState<FormTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const formDialog = useRef<HTMLDialogElement>(null);
  const formPanel = useRef<HTMLDivElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const deletePanel = useRef<HTMLDivElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const actionPanel = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLElement>());
  const handleRefs = useRef(new Map<string, HTMLElement>());

  const needle = query.trim().toLowerCase();
  const publishedCount = rows.filter((row) => row.published).length;
  const filtered = rows.filter(
    (project) => filter === "all" || (filter === "published" ? project.published : !project.published),
  );
  const visible = needle ? filtered.filter((project) => matches(project, needle)) : filtered;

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

  // The floating row actions close on Escape, an outside click, scroll or resize.
  useEffect(() => {
    if (!menu) return;
    actionPanel.current?.querySelector<HTMLElement>("a, button")?.focus({ preventScroll: true });
    const close = () => setMenu(null);
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-project-menu]")) return;
      setMenu(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenu(null);
      const opener = [...document.querySelectorAll<HTMLElement>("[data-menu-button]")].find(
        (element) => element.dataset.menuButton === menu.id,
      );
      opener?.focus();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menu]);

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

  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAllVisible() {
    setSelected((current) => {
      const all = visible.length > 0 && visible.every((project) => current.has(project.id));
      const next = new Set(current);
      for (const project of visible) {
        if (all) next.delete(project.id);
        else next.add(project.id);
      }
      return next;
    });
  }

  function clearSelection() {
    setSelected(new Set());
    setConfirmingDelete(false);
  }

  async function bulkPublish(published: boolean) {
    const ids = [...selected];
    const result = await bulkSetPublished(ids, published);
    if (!result.ok) {
      setNotice(result.error);
      return;
    }
    setRows((current) => current.map((row) => (selected.has(row.id) ? { ...row, published } : row)));
    clearSelection();
    setNotice(published ? "Published the selection." : "Unpublished the selection.");
    router.refresh();
  }

  async function bulkDelete() {
    const ids = [...selected];
    const result = await bulkDeleteProjects(ids);
    if (!result.ok) {
      setNotice(result.error);
      return;
    }
    setRows((current) => current.filter((row) => !selected.has(row.id)));
    clearSelection();
    setNotice(ids.length === 1 ? "Deleted 1 project." : `Deleted ${ids.length} projects.`);
    router.refresh();
  }

  async function duplicate(project: Project) {
    setMenu(null);
    const result = await duplicateProject(project.id);
    if (!result.ok) {
      setNotice(result.error);
      return;
    }
    setRows((current) => [...current, result.project]);
    setNotice(`Duplicated “${project.title}” as a draft.`);
    router.refresh();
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

  /** Open the action panel under the ⋮ (above it when the viewport bottom is close). */
  function toggleMenu(button: HTMLElement, id: string) {
    if (menu?.id === id) {
      setMenu(null);
      return;
    }
    const rect = button.getBoundingClientRect();
    const above = window.innerHeight - rect.bottom < 300;
    setMenu({ id, top: above ? rect.top - 6 : rect.bottom + 6, left: rect.right, above });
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
              ? `${
                  visible.length === rows.length ? rows.length : `${visible.length} of ${rows.length}`
                } ${rows.length === 1 ? "project" : "projects"} · drag ${
                  view === "table" ? "rows" : "cards"
                } to reorder. `
              : ""}
            Published projects appear on the English homepage; Arabic stays hand-written.
          </p>
        </div>
      </div>

      <div className={styles.toolbar}>
        {rows.length > 0 && (
          <label className={styles.search}>
            <SearchIcon className={styles.searchIcon} />
            <input
              type="search"
              value={query}
              placeholder="Search projects..."
              aria-label="Search projects"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        )}
        {rows.length > 0 && (
          <div className={styles.viewToggle} role="group" aria-label="Filter projects">
            <button type="button" aria-pressed={filter === "all"} onClick={() => setFilter("all")}>
              All ({rows.length})
            </button>
            <button type="button" aria-pressed={filter === "published"} onClick={() => setFilter("published")}>
              Published ({publishedCount})
            </button>
            <button type="button" aria-pressed={filter === "draft"} onClick={() => setFilter("draft")}>
              Drafts ({rows.length - publishedCount})
            </button>
          </div>
        )}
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

      {selected.size > 0 && (
        <div className={styles.bulkBar} role="group" aria-label="Bulk actions">
          <span className={styles.bulkCount}>{selected.size} selected</span>
          <button type="button" className={`${styles.ghost} ${styles.small}`} onClick={() => void bulkPublish(true)}>
            Publish selected
          </button>
          <button type="button" className={`${styles.ghost} ${styles.small}`} onClick={() => void bulkPublish(false)}>
            Unpublish selected
          </button>
          {confirmingDelete ? (
            <>
              <button type="button" className={`${styles.danger} ${styles.small}`} onClick={() => void bulkDelete()}>
                Confirm delete
              </button>
              <button type="button" className={`${styles.ghost} ${styles.small}`} onClick={() => setConfirmingDelete(false)}>
                Keep them
              </button>
            </>
          ) : (
            <button type="button" className={`${styles.ghost} ${styles.small}`} onClick={() => setConfirmingDelete(true)}>
              Delete selected
            </button>
          )}
          <button type="button" className={`${styles.ghost} ${styles.small}`} onClick={clearSelection}>
            Clear
          </button>
        </div>
      )}

      {rows.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>No projects yet</p>
          <p className={styles.sub}>Start with a title, a tagline and one tech tag — the rest can wait.</p>
          <button type="button" className={styles.primary} onClick={() => openForm({ project: null })}>
            + New project
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>No matches</p>
          <p className={styles.sub}>Nothing matches “{query.trim()}”. Try another word.</p>
          <button type="button" className={styles.ghost} onClick={() => setQuery("")}>
            Clear search
          </button>
        </div>
      ) : view === "table" ? (
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-label="Projects">
            <thead>
              <tr>
                <th scope="col" className={styles.cellSelect}>
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={visible.length > 0 && visible.every((project) => selected.has(project.id))}
                    onChange={toggleAllVisible}
                  />
                </th>
                <th scope="col">
                  <span className={styles.visuallyHidden}>Order</span>
                </th>
                <th scope="col">Project Name</th>
                <th scope="col">Tags</th>
                <th scope="col">Views</th>
                <th scope="col" className={styles.cellActions}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((project) => {
                const count = views[project.id] ?? 0;
                const orderIndex = rows.findIndex((row) => row.id === project.id);
                const open = menu?.id === project.id ? menu : null;
                return (
                  <tr key={project.id} className={styles.row} {...dragRowProps(project)}>
                    <td className={styles.cellSelect}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${project.title}`}
                        checked={selected.has(project.id)}
                        onChange={() => toggleSelected(project.id)}
                      />
                    </td>
                    <td className={styles.cellHandle}>
                      <div className={styles.rowOrder}>
                        {dragHandle(project, styles.rowHandle)}
                        <button
                          type="button"
                          className={styles.orderButton}
                          aria-label={`Move ${project.title} up`}
                          disabled={orderIndex <= 0}
                          onClick={() => void moveBy(project.id, -1)}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className={styles.orderButton}
                          aria-label={`Move ${project.title} down`}
                          disabled={orderIndex < 0 || orderIndex >= rows.length - 1}
                          onClick={() => void moveBy(project.id, 1)}
                        >
                          ↓
                        </button>
                      </div>
                    </td>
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
                          <span className={styles.rowMeta}>
                            <span className={styles.rowTagline}>{project.tagline || project.slug}</span>
                            <button
                              type="button"
                              className={styles.miniBadge}
                              aria-pressed={project.published}
                              aria-label={`${project.published ? "Unpublish" : "Publish"} ${project.title}`}
                              onClick={() => void toggle(project, { published: !project.published })}
                            >
                              {project.published ? "Published" : "Draft"}
                            </button>
                            {project.featured ? <span className={styles.miniBadge}>Featured</span> : null}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <TagMarks tech={project.tech} />
                    </td>
                    <td>
                      <span className={styles.views} title={`${count} ${count === 1 ? "view" : "views"}`}>
                        <EyeIcon className={styles.viewsIcon} />
                        {formatViews(count)}
                      </span>
                    </td>
                    <td className={styles.cellActions}>
                      <div className={styles.menuWrap} data-project-menu>
                        <button
                          type="button"
                          className={styles.menuButton}
                          aria-label={`Actions for ${project.title}`}
                          aria-expanded={open !== null}
                          aria-controls={`actions-${project.id}`}
                          data-menu-button={project.id}
                          onClick={(event) => toggleMenu(event.currentTarget, project.id)}
                        >
                          ⋮
                        </button>
                        {open && (
                          <div
                            id={`actions-${project.id}`}
                            ref={actionPanel}
                            role="group"
                            aria-label={`Actions for ${project.title}`}
                            className={styles.actionMenu}
                            data-above={open.above}
                            style={{ top: open.top, left: open.left }}
                          >
                            <a
                              className={styles.actionItem}
                              href={`/projects/${project.slug}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <EyeIcon className={styles.actionIcon} /> View
                            </a>
                            <button
                              type="button"
                              className={styles.actionItem}
                              onClick={() => {
                                setMenu(null);
                                openForm({ project });
                              }}
                            >
                              <PencilIcon className={styles.actionIcon} /> Edit
                            </button>
                            <button
                              type="button"
                              className={styles.actionItem}
                              onClick={() => void duplicate(project)}
                            >
                              <CopyIcon className={styles.actionIcon} /> Duplicate
                            </button>
                            <span className={styles.actionDivider} aria-hidden="true" />
                            {project.repo_url ? (
                              <a
                                className={`${styles.actionItem} ${styles.actionCode}`}
                                href={project.repo_url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <GithubIcon className={styles.actionIcon} /> View Code
                              </a>
                            ) : (
                              <button
                                type="button"
                                className={`${styles.actionItem} ${styles.actionCode}`}
                                disabled
                                title="This project has no repository link yet"
                              >
                                <GithubIcon className={styles.actionIcon} /> View Code
                              </button>
                            )}
                            {project.live_url ? (
                              <a
                                className={`${styles.actionItem} ${styles.actionLive}`}
                                href={project.live_url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <ExternalIcon className={styles.actionIcon} /> Visit Live
                              </a>
                            ) : (
                              <button
                                type="button"
                                className={`${styles.actionItem} ${styles.actionLive}`}
                                disabled
                                title="This project has no live link yet"
                              >
                                <ExternalIcon className={styles.actionIcon} /> Visit Live
                              </button>
                            )}
                            <span className={styles.actionDivider} aria-hidden="true" />
                            <button
                              type="button"
                              className={`${styles.actionItem} ${styles.actionDanger}`}
                              onClick={() => {
                                setMenu(null);
                                openDelete(project);
                              }}
                            >
                              <TrashIcon className={styles.actionIcon} /> Remove
                            </button>
                          </div>
                        )}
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
          {visible.map((project) => (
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
