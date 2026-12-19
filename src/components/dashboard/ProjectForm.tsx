"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import {
  createProject,
  updateProject,
  uploadProjectImage,
} from "@/app/dashboard/projects/actions";
import { compressImage } from "@/lib/projects/compressImage";
import {
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
  projectInputSchema,
  slugify,
  type ProjectInput,
} from "@/lib/projects/schema";
import styles from "./projects.module.css";

type Props = {
  initial: ProjectInput;
  projectId?: string;
  usedTags: string[];
};

type Notice = { kind: "ok" | "error"; text: string } | null;

export function ProjectForm({ initial, projectId, usedTags }: Props) {
  const router = useRouter();
  // Editing an existing project keeps its slug unless the owner edits it directly.
  const [slugTouched, setSlugTouched] = useState(Boolean(projectId));
  const [notice, setNotice] = useState<Notice>(null);
  const [tagDraft, setTagDraft] = useState("");
  const [busyImage, setBusyImage] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [galleryOver, setGalleryOver] = useState(false);
  const galleryInput = useRef<HTMLInputElement>(null);

  const form = useForm<ProjectInput>({
    resolver: zodResolver(projectInputSchema),
    defaultValues: initial,
    mode: "onBlur",
  });
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = form;

  const watched = useWatch({ control });
  const title = watched.title;
  const tech = watched.tech ?? [];
  const gallery = watched.gallery ?? [];
  const featureValues = watched.features ?? [];

  useEffect(() => {
    if (!slugTouched) {
      setValue("slug", slugify(title ?? ""), { shouldValidate: false });
    }
  }, [title, slugTouched, setValue]);

  async function upload(file: File): Promise<string | null> {
    setBusyImage(file.name);
    try {
      const compressed = await compressImage(file);
      const fd = new FormData();
      fd.set("file", compressed);
      const result = await uploadProjectImage(fd);
      if (!result.ok) {
        setNotice({ kind: "error", text: result.error || "Upload failed" });
        return null;
      }
      return result.url;
    } finally {
      setBusyImage(null);
    }
  }

  async function onCover(file: File | undefined) {
    if (!file) return;
    const url = await upload(file);
    if (url) setValue("cover_url", url, { shouldValidate: true });
  }

  async function onGallery(files: FileList | File[]) {
    for (const file of [...files]) {
      const url = await upload(file);
      if (url) {
        const current = form.getValues("gallery") ?? [];
        if (current.length < 12) setValue("gallery", [...current, url], { shouldValidate: true });
      }
    }
  }

  function addTag(raw: string) {
    const tag = raw.trim();
    if (!tag || tech.includes(tag)) return;
    setValue("tech", [...tech, tag], { shouldValidate: true });
    setTagDraft("");
  }

  function moveGallery(from: number, to: number) {
    if (to < 0 || to >= gallery.length) return;
    const next = [...gallery];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setValue("gallery", next, { shouldValidate: true });
  }

  async function submit(published: boolean) {
    setNotice(null);
    setValue("published", published);
    await handleSubmit(async (values) => {
      const payload = { ...values, published };
      const result = projectId ? await updateProject(projectId, payload) : await createProject(payload);
      if (!result.ok) {
        setNotice({ kind: "error", text: result.error });
        if (result.issues) {
          for (const [field, message] of Object.entries(result.issues)) {
            setError(field as keyof ProjectInput, { type: "server", message });
          }
        }
        return;
      }
      setNotice({ kind: "ok", text: published ? "Project published." : "Draft saved." });
      router.push("/dashboard/projects");
      router.refresh();
    })();
  }

  const err = (name: keyof ProjectInput) =>
    errors[name] ? <p className={styles.error}>{errors[name]?.message as string}</p> : null;

  const busy = isSubmitting || busyImage !== null;

  return (
    <div className={styles.formGrid}>
      <form
        className={styles.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
        }}
      >
        {notice && (
          <p role="status" className={`${styles.toast} ${notice.kind === "error" ? styles.toastError : ""}`}>
            {notice.text}
          </p>
        )}

        <section className={styles.section} aria-labelledby="sec-basics">
          <h2 id="sec-basics">Basics</h2>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label htmlFor="title">Title *</label>
              <input id="title" className={styles.input} {...register("title")} />
              {err("title")}
            </div>
            <div className={styles.field}>
              <label htmlFor="slug">Slug</label>
              <input
                id="slug"
                className={styles.input}
                {...register("slug", {
                  onChange: () => setSlugTouched(true),
                })}
              />
              {err("slug")}
            </div>
            <div className={styles.field}>
              <label htmlFor="tagline">Tagline *</label>
              <input id="tagline" className={styles.input} {...register("tagline")} />
              {err("tagline")}
            </div>
            <div className={`${styles.fields} ${styles.two}`}>
              <div className={styles.field}>
                <label htmlFor="category">Category *</label>
                <select id="category" className={styles.select} {...register("category")}>
                  {PROJECT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                {err("category")}
              </div>
              <div className={styles.field}>
                <label htmlFor="status">Status</label>
                <select id="status" className={styles.select} {...register("status")}>
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                {err("status")}
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="sec-media">
          <h2 id="sec-media">Media</h2>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label htmlFor="cover">Cover image{watched.published ? " *" : ""}</label>
              <input
                id="cover"
                type="file"
                accept="image/*"
                className={styles.input}
                onChange={(e) => void onCover(e.target.files?.[0])}
              />
              <p className={styles.hint}>Resized/compressed automatically before upload.</p>
              {err("cover_url")}
              {watched.cover_url ? (
                <p className={styles.hint}>
                  <button
                    type="button"
                    className={styles.ghost + " " + styles.small}
                    onClick={() => setValue("cover_url", "", { shouldValidate: true })}
                  >
                    Remove cover
                  </button>
                </p>
              ) : null}
            </div>

            <div className={styles.field}>
              <span id="gallery-label">Gallery</span>
              <div
                className={styles.dropzone}
                data-over={galleryOver}
                onDragOver={(e) => {
                  e.preventDefault();
                  setGalleryOver(true);
                }}
                onDragLeave={() => setGalleryOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setGalleryOver(false);
                  void onGallery(e.dataTransfer.files);
                }}
              >
                Drop images here, reorder with drag or the arrows.
                <input
                  ref={galleryInput}
                  type="file"
                  accept="image/*"
                  multiple
                  aria-label="Upload gallery images"
                  onChange={(e) => {
                    if (e.target.files) void onGallery(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>
              {gallery.length > 0 && (
                <div className={styles.galleryGrid} aria-labelledby="gallery-label">
                  {gallery.map((url, i) => (
                    <div
                      key={`${url}-${i}`}
                      className={styles.galleryItem}
                      draggable
                      onDragStart={() => setDragIndex(i)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragIndex !== null) moveGallery(dragIndex, i);
                        setDragIndex(null);
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Gallery ${i + 1}`} />
                      <button
                        type="button"
                        aria-label={`Remove gallery image ${i + 1}`}
                        onClick={() => setValue("gallery", gallery.filter((_, j) => j !== i))}
                      >
                        ×
                      </button>
                      <span>
                        <button type="button" aria-label={`Move image ${i + 1} left`} onClick={() => moveGallery(i, i - 1)}>
                          ←
                        </button>
                        <button type="button" aria-label={`Move image ${i + 1} right`} onClick={() => moveGallery(i, i + 1)}>
                          →
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {busyImage && <p className={styles.hint}>Uploading {busyImage}…</p>}
              {err("gallery")}
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="sec-tech">
          <h2 id="sec-tech">Tech</h2>
          <div className={styles.field}>
            <label htmlFor="tech-input">Technologies *</label>
            <input
              id="tech-input"
              className={styles.input}
              list="used-tech"
              value={tagDraft}
              placeholder="Type and press Enter"
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addTag(tagDraft);
                }
              }}
              onBlur={() => addTag(tagDraft)}
            />
            <datalist id="used-tech">
              {usedTags.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            {tech.length > 0 && (
              <div className={styles.chips}>
                {tech.map((tag) => (
                  <span key={tag} className={styles.chip}>
                    {tag}
                    <button
                      type="button"
                      aria-label={`Remove ${tag}`}
                      onClick={() => setValue("tech", tech.filter((t) => t !== tag), { shouldValidate: true })}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            {err("tech")}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="sec-links">
          <h2 id="sec-links">Links</h2>
          <div className={`${styles.fields} ${styles.two}`}>
            <div className={styles.field}>
              <label htmlFor="live_url">Live URL</label>
              <input id="live_url" className={styles.input} placeholder="https://…" {...register("live_url")} />
              {err("live_url")}
            </div>
            <div className={styles.field}>
              <label htmlFor="repo_url">GitHub URL</label>
              <input id="repo_url" className={styles.input} placeholder="https://github.com/…" {...register("repo_url")} />
              {err("repo_url")}
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="sec-details">
          <h2 id="sec-details">Details</h2>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label htmlFor="description">Description (markdown)</label>
              <textarea id="description" className={styles.textarea} rows={8} {...register("description")} />
              {err("description")}
            </div>
            <div className={`${styles.fields} ${styles.two}`}>
              <div className={styles.field}>
                <label htmlFor="role">Role</label>
                <input id="role" className={styles.input} {...register("role")} />
                {err("role")}
              </div>
              <div className={styles.field}>
                <label htmlFor="year">Year</label>
                <input id="year" className={styles.input} inputMode="numeric" placeholder="2026" {...register("year")} />
                {err("year")}
              </div>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="sec-case">
          <h2 id="sec-case">Case study</h2>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label htmlFor="problem">Problem</label>
              <textarea id="problem" className={styles.textarea} {...register("problem")} />
            </div>
            <div className={styles.field}>
              <label htmlFor="solution">Solution</label>
              <textarea id="solution" className={styles.textarea} {...register("solution")} />
            </div>
            <div className={styles.field}>
              <span>Key features</span>
              <div className={styles.fields}>
                {featureValues.map((value, i) => (
                  <div key={i} style={{ display: "flex", gap: 8 }}>
                    <input
                      className={styles.input}
                      aria-label={`Feature ${i + 1}`}
                      value={value}
                      onChange={(e) =>
                        setValue(
                          "features",
                          featureValues.map((f, j) => (j === i ? e.target.value : f)),
                        )
                      }
                    />
                    <button
                      type="button"
                      className={styles.ghost + " " + styles.small}
                      onClick={() => setValue("features", featureValues.filter((_, j) => j !== i))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className={styles.ghost + " " + styles.small}
                  onClick={() => setValue("features", [...featureValues, ""])}
                >
                  Add feature
                </button>
              </div>
            </div>
            <div className={styles.field}>
              <label htmlFor="learnings">Learnings</label>
              <textarea id="learnings" className={styles.textarea} {...register("learnings")} />
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="sec-settings">
          <h2 id="sec-settings">Settings</h2>
          <div className={styles.checks}>
            <label className={styles.switch}>
              <input type="checkbox" {...register("featured")} /> Featured
            </label>
            <label className={styles.switch}>
              <input type="checkbox" {...register("published")} /> Published
            </label>
            <div className={styles.field}>
              <label htmlFor="sort_order">Sort order</label>
              <input id="sort_order" type="number" min={0} className={styles.input} {...register("sort_order", { valueAsNumber: true })} />
              {err("sort_order")}
            </div>
          </div>
          <p className={styles.hint}>“Save as draft” forces unpublished; “Publish” needs a cover image.</p>
        </section>

        <div className={styles.formActions}>
          <button type="button" className={styles.ghost} disabled={busy} onClick={() => void submit(false)}>
            {isSubmitting ? "Saving…" : "Save as draft"}
          </button>
          <button type="button" className={styles.primary} disabled={busy} onClick={() => void submit(true)}>
            Publish
          </button>
        </div>
      </form>

      <aside className={styles.previewCol} aria-label="Live preview">
        <h2>Live preview</h2>
        <article className={styles.previewCard}>
          {watched.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={watched.cover_url} alt="" />
          ) : (
            <div className={styles.thumbEmpty} style={{ width: "100%", height: 150, border: 0 }}>
              No cover yet
            </div>
          )}
          <div className={styles.previewBody}>
            <h3>{watched.title || "Untitled project"}</h3>
            <p>{watched.tagline || "Your tagline will appear here."}</p>
            <p>
              <span className={`${styles.badge} ${watched.status === "live" ? styles.badgeLive : ""}`}>
                {watched.status}
              </span>{" "}
              <span className={styles.badge}>{watched.category}</span>
            </p>
            {tech.length > 0 && (
              <ul className={styles.previewTags}>
                {tech.slice(0, 4).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            )}
          </div>
        </article>
      </aside>
    </div>
  );
}
