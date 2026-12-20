"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  deleteProject,
  reorderProjects,
  setProjectFlags,
} from "@/app/dashboard/projects/actions";
import type { Project } from "@/lib/projects/schema";
import styles from "./projects.module.css";

export function ProjectList({ initial }: { initial: Project[] }) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Project | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  async function toggle(project: Project, flags: { published?: boolean; featured?: boolean }) {
    const previous = rows;
    setRows((rs) => rs.map((r) => (r.id === project.id ? { ...r, ...flags } : r)));
    const result = await setProjectFlags(project.id, flags);
    if (!result.ok) {
      setRows(previous);
      setNotice(result.error);
    } else {
      setNotice("Saved.");
      router.refresh();
    }
  }

  async function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = rows.findIndex((r) => r.id === dragId);
    const to = rows.findIndex((r) => r.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setRows(next);
    const result = await reorderProjects(next.map((r) => r.id));
    setNotice(result.ok ? "Order saved." : result.error);
    if (!result.ok) setRows(rows);
    setDragId(null);
    setOverId(null);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const result = await deleteProject(pendingDelete.id);
    dialog.current?.close();
    if (result.ok) {
      setRows((rs) => rs.filter((r) => r.id !== pendingDelete.id));
      setNotice(`Deleted “${pendingDelete.title}”.`);
    } else {
      setNotice(result.error);
    }
    setPendingDelete(null);
    router.refresh();
  }

  return (
    <>
      {notice && (
        <p role="status" className={styles.toast}>
          {notice}
        </p>
      )}

      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col"> </th>
              <th scope="col">Project</th>
              <th scope="col">Category</th>
              <th scope="col">Status</th>
              <th scope="col">Featured</th>
              <th scope="col">Published</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr
                key={p.id}
                className={styles.row}
                data-dragging={dragId === p.id}
                data-over={overId === p.id && dragId !== p.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverId(p.id);
                }}
                onDrop={() => void dropOn(p.id)}
              >
                <td>
                  <span
                    className={styles.dragHandle}
                    draggable
                    title="Drag to reorder"
                    aria-label={`Reorder ${p.title}`}
                    onDragStart={() => setDragId(p.id)}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverId(null);
                    }}
                  >
                    ⠿
                  </span>
                </td>
                <td>
                  <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                    {p.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className={styles.thumb} src={p.cover_url} alt="" />
                    ) : (
                      <span className={styles.thumbEmpty}>No cover</span>
                    )}
                    <span>
                      <span className={styles.rowTitle}>{p.title}</span>
                      <br />
                      <span className={styles.rowSlug}>{p.slug}</span>
                    </span>
                  </div>
                </td>
                <td>{p.category}</td>
                <td>
                  <span className={`${styles.badge} ${p.status === "live" ? styles.badgeLive : ""}`}>{p.status}</span>
                </td>
                <td>
                  <label className={styles.switch}>
                    <input
                      type="checkbox"
                      checked={p.featured}
                      aria-label={`Featured: ${p.title}`}
                      onChange={(e) => void toggle(p, { featured: e.target.checked })}
                    />
                  </label>
                </td>
                <td>
                  <label className={styles.switch}>
                    <input
                      type="checkbox"
                      checked={p.published}
                      aria-label={`Published: ${p.title}`}
                      onChange={(e) => void toggle(p, { published: e.target.checked })}
                    />
                  </label>
                </td>
                <td>
                  <div className={styles.rowActions}>
                    <Link href={`/dashboard/projects/${p.id}/edit`} className={`${styles.ghost} ${styles.small}`}>
                      Edit
                    </Link>
                    <button
                      type="button"
                      className={`${styles.ghost} ${styles.small}`}
                      onClick={() => {
                        setPendingDelete(p);
                        dialog.current?.showModal();
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr className={styles.row}>
                <td colSpan={7}>No projects yet. Add your first one.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <dialog ref={dialog} className={styles.confirm} aria-labelledby="delete-title">
        <h2 id="delete-title">Delete project?</h2>
        <p>
          “{pendingDelete?.title}” will be permanently removed. This cannot be undone.
        </p>
        <div className={styles.formActions}>
          <button type="button" className={styles.ghost} onClick={() => dialog.current?.close()}>
            Cancel
          </button>
          <button type="button" className={styles.danger} onClick={() => void confirmDelete()}>
            Delete
          </button>
        </div>
      </dialog>
    </>
  );
}
