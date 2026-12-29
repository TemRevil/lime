"use client";

/* eslint-disable @next/next/no-img-element -- a preview of a local file */
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { removeItem, saveItem, type ItemKind } from "@/app/dashboard/(owner)/actions";
import { icons } from "./icons";
import { Avatar, TechMark } from "./Marks";
import { Modal } from "./Modal";
import { RemoveDialog } from "./RemoveDialog";
import { RowMenu } from "./RowMenu";
import { Empty, SectionHead } from "./Section";
import { fileProblem, IMAGE_TYPES, upload } from "./upload";
import styles from "./dashboard.module.css";

export type Item = { id: string; name: string; image: string | null; url: string | null; used: number };

const WORDS = {
  tech: {
    title: "Tech stack",
    icon: "layers",
    one: "technology",
    add: "Add technology",
    column: "Technology",
    image: "Icon",
    hint: "SVG works best. Without one, a known logo or the first letter is shown.",
    folder: "tech",
    empty: "Add the technologies your projects use, each with its icon.",
  },
  contributor: {
    title: "Contributors",
    icon: "people",
    one: "contributor",
    add: "Add contributor",
    column: "Name",
    image: "Photo",
    hint: "Without one, their initials are shown.",
    folder: "contributors",
    empty: "Add the people you want to credit on a project.",
  },
} as const;

const projects = (n: number) => (n === 1 ? "1 project" : `${n} projects`);

function Mark({ kind, item, large }: { kind: ItemKind; item: Pick<Item, "name" | "image">; large?: boolean }) {
  return kind === "tech" ? <TechMark name={item.name} icon={item.image} large={large} /> : <Avatar name={item.name} src={item.image} large={large} />;
}

/** The two lists a project picks from, contributors and technologies: a table, and a window to add or change one. */
export function ItemsSection({ kind, items }: { kind: ItemKind; items: Item[] }) {
  const words = WORDS[kind];
  const [open, setOpen] = useState<{ what: "edit"; item: Item | null } | { what: "remove"; item: Item } | null>(null);
  const add = (
    <button type="button" className={styles.primary} onClick={() => setOpen({ what: "edit", item: null })}>
      {icons.plus}
      <span>
        Add<span className={styles.rest}> {words.one}</span>
      </span>
    </button>
  );

  return (
    <>
      <SectionHead title={words.title} icon={words.icon} back>
        {items.length > 0 ? add : null}
      </SectionHead>
      {items.length === 0 ? (
        <Empty icon={words.icon} title={`No ${words.title.toLowerCase()} yet`} text={words.empty}>
          {add}
        </Empty>
      ) : (
        <div className={styles.panel}>
          <table className={styles.table} data-table="items">
            <thead>
              <tr>
                <th scope="col">{words.column}</th>
                <th scope="col">Used in</th>
                <th scope="col" className={styles.actionsCell}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <th scope="row">
                    <span className={styles.identity}>
                      <Mark kind={kind} item={item} large />
                      <span className={styles.name}>{item.name}</span>
                    </span>
                  </th>
                  <td className={styles.soft}>{item.used ? projects(item.used) : "No projects"}</td>
                  <td className={styles.actionsCell}>
                    <RowMenu
                      label={`Actions for ${item.name}`}
                      items={[
                        ...(kind === "contributor" ? [{ label: "View profile", icon: icons.eye, href: item.url, why: "No link yet" }] : []),
                        { label: "Edit", icon: icons.edit, onSelect: () => setOpen({ what: "edit", item }) },
                        { label: "Remove", icon: icons.trash, danger: true, onSelect: () => setOpen({ what: "remove", item }) },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open?.what === "edit" ? <ItemModal kind={kind} item={open.item} onClose={() => setOpen(null)} /> : null}
      {open?.what === "remove" ? (
        <RemoveDialog
          name={open.item.name}
          text={
            open.item.used
              ? `It will also be taken off ${projects(open.item.used)}. This cannot be undone.`
              : "No project uses it. This cannot be undone."
          }
          remove={() => removeItem(kind, open.item.id)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

function ItemModal({ kind, item, onClose }: { kind: ItemKind; item: Item | null; onClose: () => void }) {
  const words = WORDS[kind];
  const [name, setName] = useState(item?.name ?? "");
  const [url, setUrl] = useState(item?.url ?? "");
  const [image, setImage] = useState<string | null>(item?.image ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  useEffect(() => () => void (image?.startsWith("blob:") && URL.revokeObjectURL(image)), [image]);

  function choose(picked: File | undefined) {
    if (!picked) return;
    const problem = fileProblem(picked);
    setError(problem);
    if (problem) return;
    setFile(picked);
    setImage(URL.createObjectURL(picked));
  }

  function save(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError(`Give the ${words.one} a name.`);
    start(async () => {
      try {
        const stored = file ? await upload(words.folder, file) : image;
        const result = await saveItem(kind, item?.id ?? null, { name, image: stored, url });
        if (result.ok) onClose();
        else setError(result.error);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not save. Try again.");
      }
    });
  }

  return (
    <Modal title={item ? `Edit ${item.name}` : words.add} onClose={() => !busy && onClose()}>
      <form onSubmit={save} className={styles.form} noValidate>
        <label className={styles.field}>
          Name
          <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={kind === "tech" ? 40 : 80} />
        </label>
        <div className={styles.field}>
          {words.image}
          <div className={styles.single}>
            {image ? (
              <span className={styles.singlePreview}>
                <img src={image} alt="" />
              </span>
            ) : (
              <Mark kind={kind} item={{ name: name.trim() || "?", image: null }} large />
            )}
            <label className={styles.fileButton}>
              {icons.upload}
              {image ? "Replace" : "Upload"}
              <input type="file" accept={IMAGE_TYPES} onChange={(e) => choose(e.target.files?.[0])} />
            </label>
            {image ? (
              <button type="button" className={styles.textButton} onClick={() => (setImage(null), setFile(null))}>
                Remove
              </button>
            ) : null}
          </div>
          <span className={styles.hint}>{words.hint}</span>
        </div>
        {kind === "contributor" ? (
          <label className={styles.field}>
            Link
            <input className={styles.input} value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" placeholder="github.com/name" />
          </label>
        ) : null}
        <p className={styles.error} role="alert">
          {error}
        </p>
        <footer className={styles.dialogFoot}>
          <button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className={styles.primary} disabled={busy}>
            {busy ? "Saving..." : item ? "Save changes" : words.add}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
