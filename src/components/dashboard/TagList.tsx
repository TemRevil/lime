"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import { deleteTag } from "@/app/dashboard/tags/actions";
import type { Tag } from "@/lib/tags/schema";
import { shareView } from "@/lib/viewTransition";
import { PencilIcon, SearchIcon, TrashIcon } from "./ProjectIcon";
import { PlusIcon, TagIcon, UsersIcon } from "./TagIcons";
import { DeleteTagDialog } from "./DeleteTagDialog";
import { TagFormDialog, type TagFormTarget } from "./TagFormDialog";
import { TagMark } from "./TagMark";
import styles from "./tags.module.css";

type Props = {
  initial: Tag[];
};

type Tab = "tags" | "contributors";

/**
 * The tags dashboard: search, the Tags / Contributors switch, and a grid of tag
 * cards with their mark, name and color. Add, edit and delete open as native
 * modal <dialog>s that morph out of (and back into) the card that opened them
 * through `shareView`.
 */
export function TagList({ initial }: Props) {
  const router = useRouter();
  const [rows, setRows] = useState(initial);
  const [tab, setTab] = useState<Tab>("tags");
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [formTarget, setFormTarget] = useState<TagFormTarget | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Tag | null>(null);
  const [deletePending, setDeletePending] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const formDialog = useRef<HTMLDialogElement>(null);
  const formPanel = useRef<HTMLDivElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const deletePanel = useRef<HTMLDivElement>(null);
  const newButton = useRef<HTMLButtonElement>(null);
  const cardRefs = useRef(new Map<string, HTMLElement>());

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? rows.filter((tag) => `${tag.name} ${tag.color}`.toLowerCase().includes(needle))
    : rows;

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

  function setCardRef(id: string, element: HTMLElement | null) {
    if (element) cardRefs.current.set(id, element);
    else cardRefs.current.delete(id);
  }

  function openForm(target: TagFormTarget) {
    const name = target.tag ? `tag-${target.tag.id}` : "tag-new";
    const from = target.tag ? cardRefs.current.get(target.tag.id) ?? null : newButton.current;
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
    const name = target.tag ? `tag-${target.tag.id}` : "tag-new";
    const anchor = target.tag ? cardRefs.current.get(target.tag.id) ?? null : newButton.current;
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

  function handleSaved(tag: Tag) {
    const target = formTarget;
    if (!target) return;
    const name = target.tag ? `tag-${target.tag.id}` : "tag-new";
    void shareView({
      name,
      from: formPanel.current,
      update: () => {
        flushSync(() => {
          setRows((current) => {
            const exists = current.some((row) => row.id === tag.id);
            return exists ? current.map((row) => (row.id === tag.id ? tag : row)) : [...current, tag];
          });
          setFormTarget(null);
        });
        formDialog.current?.close();
      },
      to: () => cardRefs.current.get(tag.id) ?? newButton.current,
    });
    setNotice(target.tag ? `Saved “${tag.name}”.` : `Added “${tag.name}”.`);
    router.refresh();
  }

  function openDelete(tag: Tag) {
    setDeleteError(null);
    void shareView({
      name: `tag-${tag.id}`,
      from: cardRefs.current.get(tag.id) ?? null,
      update: () => {
        flushSync(() => setDeleteTarget(tag));
        deleteDialog.current?.showModal();
      },
      to: () => deletePanel.current,
    });
  }

  function closeDelete(): Promise<void> {
    if (!deleteTarget) return Promise.resolve();
    const anchor = cardRefs.current.get(deleteTarget.id) ?? null;
    return shareView({
      name: `tag-${deleteTarget.id}`,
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
    const result = await deleteTag(target.id);
    if (!result.ok) {
      setDeleteError(result.error);
      setDeletePending(false);
      return;
    }
    // Let the dialog morph back into its card before the card disappears.
    await closeDelete();
    setDeletePending(false);
    setRows((current) => current.filter((row) => row.id !== target.id));
    setNotice(`Deleted “${target.name}”.`);
    router.refresh();
  }

  return (
    <>
      <header className={styles.head}>
        <span className={styles.iconBadge}>
          <TagIcon className={styles.titleIcon} />
        </span>
        <div>
          <h1 className={styles.title}>Tags</h1>
          <p className={styles.sub}>
            {rows.length === 0
              ? "The names and colors behind your stack."
              : `${rows.length} ${rows.length === 1 ? "tag" : "tags"} · each mark comes from its name.`}
          </p>
        </div>
      </header>

      <div className={styles.toolbar}>
        {rows.length > 0 && (
          <label className={styles.search}>
            <SearchIcon className={styles.searchIcon} />
            <input
              type="search"
              value={query}
              placeholder="Search tags..."
              aria-label="Search tags"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        )}
        <button
          ref={newButton}
          type="button"
          className={`${styles.primary} ${styles.toolbarNew}`}
          onClick={() => openForm({ tag: null })}
        >
          <PlusIcon className={styles.plusIcon} /> New tag
        </button>
      </div>

      {notice && (
        <p role="status" className={styles.toast}>
          {notice}
        </p>
      )}

      <div className={styles.tabs} role="group" aria-label="Tag views">
        <button type="button" className={styles.tab} aria-pressed={tab === "tags"} onClick={() => setTab("tags")}>
          <TagIcon className={styles.tabIcon} /> Tags ({rows.length})
        </button>
        <button
          type="button"
          className={styles.tab}
          aria-pressed={tab === "contributors"}
          onClick={() => setTab("contributors")}
        >
          <UsersIcon className={styles.tabIcon} /> Contributors (0)
        </button>
      </div>

      {tab === "tags" ? (
        <section className={styles.panel} aria-label="Tags">
          {rows.length === 0 ? (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>No tags yet</p>
              <p className={styles.sub}>Add the technologies you use and give each one its color.</p>
              <button type="button" className={styles.primary} onClick={() => openForm({ tag: null })}>
                + New tag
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
          ) : (
            <ul className={styles.grid}>
              {visible.map((tag) => (
                <li key={tag.id} ref={(element) => setCardRef(tag.id, element)} className={styles.card}>
                  <div className={styles.cardTop}>
                    <TagMark name={tag.name} color={tag.color} />
                    <div className={styles.cardActions}>
                      <button
                        type="button"
                        className={styles.iconButton}
                        aria-label={`Edit ${tag.name}`}
                        onClick={() => openForm({ tag })}
                      >
                        <PencilIcon className={styles.cardIcon} />
                      </button>
                      <button
                        type="button"
                        className={`${styles.iconButton} ${styles.iconDanger}`}
                        aria-label={`Delete ${tag.name}`}
                        onClick={() => openDelete(tag)}
                      >
                        <TrashIcon className={styles.cardIcon} />
                      </button>
                    </div>
                  </div>
                  <h2 className={styles.tagName}>{tag.name}</h2>
                  <p className={styles.tagColor}>
                    <span className={styles.swatch} style={{ background: tag.color }} aria-hidden="true" />
                    {tag.color}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className={styles.panel} aria-label="Contributors">
          <div className={styles.empty}>
            <span className={styles.emptyMark}>
              <UsersIcon className={styles.emptyIcon} />
            </span>
            <p className={styles.emptyTitle}>No contributors yet</p>
            <p className={styles.sub}>
              The dashboard is edited solo. When tags can be shared, the people behind them will show up here.
            </p>
          </div>
        </section>
      )}

      <TagFormDialog
        dialogRef={formDialog}
        panelRef={formPanel}
        target={formTarget}
        onRequestClose={closeForm}
        onSaved={handleSaved}
      />
      <DeleteTagDialog
        dialogRef={deleteDialog}
        panelRef={deletePanel}
        tag={deleteTarget}
        pending={deletePending}
        error={deleteError}
        onRequestClose={() => void closeDelete()}
        onConfirm={() => void confirmDelete()}
      />
    </>
  );
}
