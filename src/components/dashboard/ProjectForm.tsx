"use client";

import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from "react";
import { useForm, useWatch, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createProject,
  listProjectImages,
  updateProject,
  uploadProjectImage,
} from "@/app/dashboard/projects/actions";
import { UI } from "@/lib/i18n";
import { compressImage } from "@/lib/projects/compressImage";
import { CHAPTER_KEYS, chapterLabel, hasChapter, type ChapterFacts } from "@/lib/projects/chapters";
import { isImageFile, planImageUpload, uploadFailureMessage, type LibraryImage } from "@/lib/projects/media";
import { projectProgress } from "@/lib/projects/progress";
import {
  MAX_GALLERY_IMAGES,
  MAX_MOBILE_SCREENS,
  PROJECT_CATEGORIES,
  PROJECT_STATUSES,
  projectInputSchema,
  slugify,
  type Project,
  type ProjectInput,
} from "@/lib/projects/schema";
import styles from "./projects.module.css";

type Props = {
  initial: ProjectInput;
  projectId?: string;
  usedTags: string[];
  /** Called with the saved row; the dashboard closes the dialog and updates its list. */
  onSaved?: (project: Project) => void;
  /** Called from the form's Cancel button; omitted outside a dialog. */
  onCancel?: () => void;
};

type Notice = { kind: "ok" | "error"; text: string } | null;
/** The one-screenshot fields, each with its own upload/library/remove block. */
type SingleImageField = "problem_image" | "solution_image" | "hero_phone_image";
type UploadOutcome = { ok: true; url: string } | { ok: false; error: string };
type UploadProgress = { index: number; total: number; name: string };

function ids(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ") || undefined;
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

/** Wait one paint so refs exist after React commits the next state. */
function afterPaint(run: () => void) {
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
  else setTimeout(run, 0);
}

/**
 * The earlier/later/remove buttons under one image in a media list. The grid
 * around it scopes focus after a reorder, so both lists share this row.
 */
function ImageActions({
  busy,
  index,
  length,
  name,
  onMove,
  onRemove,
}: {
  busy: boolean;
  index: number;
  length: number;
  /** What one item is called in the labels ("image", "phone screen"). */
  name: string;
  onMove: (from: number, to: number, refocus?: boolean) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <div className={styles.galleryActions}>
      <button
        type="button"
        className={styles.galleryAction}
        data-image-action="earlier"
        data-image-index={index}
        disabled={busy || index === 0}
        aria-label={`Move ${name} ${index + 1} earlier`}
        title="Move earlier"
        onClick={() => onMove(index, index - 1, true)}
      >
        <span aria-hidden="true">←</span>
      </button>
      <button
        type="button"
        className={styles.galleryAction}
        data-image-action="later"
        data-image-index={index}
        disabled={busy || index === length - 1}
        aria-label={`Move ${name} ${index + 1} later`}
        title="Move later"
        onClick={() => onMove(index, index + 1, true)}
      >
        <span aria-hidden="true">→</span>
      </button>
      <button
        type="button"
        className={styles.galleryAction}
        data-variant="remove"
        data-image-remove={index}
        disabled={busy}
        aria-label={`Remove ${name} ${index + 1}`}
        title="Remove image"
        onClick={() => onRemove(index)}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

function hasFiles(event: ReactDragEvent<HTMLElement>) {
  return Array.from(event.dataTransfer?.types ?? []).includes("Files");
}

function leavesContainer(event: ReactDragEvent<HTMLElement>) {
  const next = event.relatedTarget;
  return !(next instanceof Node && event.currentTarget.contains(next));
}

function describeSkipped(rejected: File[], overflow: number, limit: number, list: string) {
  const notes: string[] = [];
  if (rejected.length > 0) {
    const names = rejected
      .slice(0, 2)
      .map((file) => `“${file.name}”`)
      .join(", ");
    const more = rejected.length > 2 ? ` and ${rejected.length - 2} more` : "";
    notes.push(
      rejected.length === 1
        ? `${names} is not an image and was skipped.`
        : `${names}${more} are not images and were skipped.`,
    );
  }
  if (overflow > 0) {
    notes.push(`${plural(overflow, "image", "images")} skipped — ${list} holds up to ${limit}.`);
  }
  return notes.join(" ");
}

export function ProjectForm({ initial, projectId, usedTags, onSaved, onCancel }: Props) {
  // Editing an existing project keeps its slug unless the owner edits it directly.
  const [slugTouched, setSlugTouched] = useState(Boolean(projectId));
  const [notice, setNotice] = useState<Notice>(null);
  const [tagDraft, setTagDraft] = useState("");
  const [coverBusy, setCoverBusy] = useState(false);
  const [galleryBusy, setGalleryBusy] = useState<UploadProgress | null>(null);
  const [mobileBusy, setMobileBusy] = useState<UploadProgress | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [mobileError, setMobileError] = useState<string | null>(null);
  const [coverOver, setCoverOver] = useState(false);
  const [galleryOver, setGalleryOver] = useState(false);
  const [galleryDrag, setGalleryDrag] = useState<number | null>(null);
  const [galleryDragOver, setGalleryDragOver] = useState<number | null>(null);
  const [submittingAction, setSubmittingAction] = useState<"draft" | "publish" | null>(null);
  const [libraryFor, setLibraryFor] = useState<"cover" | "gallery" | "mobile_screens" | SingleImageField | null>(null);
  const [chapterBusy, setChapterBusy] = useState<SingleImageField | null>(null);
  const [chapterError, setChapterError] = useState<{ field: SingleImageField; message: string } | null>(null);
  const [library, setLibrary] = useState<LibraryImage[] | null>(null);
  const [libraryBusy, setLibraryBusy] = useState(false);
  const [libraryError, setLibraryError] = useState<string | null>(null);

  const coverInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const mobileInput = useRef<HTMLInputElement>(null);
  const problemImageInput = useRef<HTMLInputElement>(null);
  const solutionImageInput = useRef<HTMLInputElement>(null);
  const heroPhoneImageInput = useRef<HTMLInputElement>(null);
  const coverPicker = useRef<HTMLButtonElement>(null);
  const galleryPicker = useRef<HTMLButtonElement>(null);
  const mobilePicker = useRef<HTMLButtonElement>(null);
  const galleryGrid = useRef<HTMLUListElement>(null);
  const mobileGrid = useRef<HTMLUListElement>(null);
  /** One upload at a time, whichever field it is for. */
  const uploading = useRef(false);
  const submitLock = useRef(false);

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
  const title = watched.title ?? "";
  const tech = watched.tech ?? [];
  const gallery = watched.gallery ?? [];
  const mobileScreens = watched.mobile_screens ?? [];
  const featureValues = watched.features ?? [];
  const featureValuesAr = watched.features_ar ?? [];
  const progress = projectProgress({
    title,
    slug: watched.slug ?? "",
    tagline: watched.tagline ?? "",
    tech,
    cover_url: watched.cover_url ?? "",
  });
  const galleryFull = gallery.length >= MAX_GALLERY_IMAGES;
  const mobileFull = mobileScreens.length >= MAX_MOBILE_SCREENS;
  // The project page's chapters, from the same module the page uses: the preview
  // shows which ones this project will have.
  const pageFacts: ChapterFacts = {
    description: watched.description ?? "",
    problem: watched.problem ?? "",
    solution: watched.solution ?? "",
    features: featureValues,
    result: watched.result ?? "",
    tech,
    mobileScreens,
    gallery,
  };
  const pageChapters = CHAPTER_KEYS.map((key) => ({
    key,
    label: chapterLabel(UI.en.projects.details, key),
    filled: hasChapter(key, pageFacts),
  }));
  const busy =
    coverBusy ||
    galleryBusy !== null ||
    mobileBusy !== null ||
    chapterBusy !== null ||
    isSubmitting ||
    submittingAction !== null;
  const coverMessage = coverError ?? errors.cover_url?.message ?? null;
  const galleryMessage = galleryError ?? errors.gallery?.message ?? null;
  const mobileMessage = mobileError ?? errors.mobile_screens?.message ?? null;

  const coverDescribedBy = ids("cover-hint", coverMessage && "cover-url-error");
  const galleryDescribedBy = ids("gallery-hint", galleryMessage && "gallery-error");
  const mobileDescribedBy = ids("mobile-hint", mobileMessage && "mobile-error");

  useEffect(() => {
    if (!slugTouched) {
      setValue("slug", slugify(title), { shouldValidate: false });
    }
  }, [title, slugTouched, setValue]);

  async function uploadImage(file: File): Promise<UploadOutcome> {
    try {
      const compressed = await compressImage(file);
      const fd = new FormData();
      fd.set("file", compressed);
      const result = await uploadProjectImage(fd);
      if (!result.ok) {
        return { ok: false, error: uploadFailureMessage(result.error || "Upload failed") };
      }
      return { ok: true, url: result.url };
    } catch (error) {
      return {
        ok: false,
        error: uploadFailureMessage(error instanceof Error ? error.message : "Upload failed"),
      };
    }
  }

  async function onCover(files: File[] | FileList | null | undefined) {
    const file = files ? Array.from(files)[0] : undefined;
    if (!file || uploading.current) return;
    setCoverError(null);
    if (!isImageFile(file)) {
      setCoverError(`“${file.name}” is not an image. Choose a JPEG, PNG, WebP, GIF or AVIF file.`);
      return;
    }
    uploading.current = true;
    setCoverBusy(true);
    try {
      const result = await uploadImage(file);
      if (!result.ok) {
        setCoverError(`Couldn’t upload “${file.name}”. ${result.error}`);
        return;
      }
      setValue("cover_url", result.url, { shouldValidate: true, shouldDirty: true });
    } finally {
      uploading.current = false;
      setCoverBusy(false);
    }
  }

  function pickCover() {
    if (!busy) coverInput.current?.click();
  }

  function removeCover() {
    if (busy) return;
    setCoverError(null);
    setValue("cover_url", "", { shouldValidate: true, shouldDirty: true });
    afterPaint(() => coverPicker.current?.focus());
  }

  /** Upload the one screenshot shown inside a chapter, or overlapping the hero cover. */
  async function onChapterImage(
    field: SingleImageField,
    files: File[] | FileList | null | undefined,
  ) {
    const file = files ? Array.from(files)[0] : undefined;
    if (!file || uploading.current) return;
    setChapterError(null);
    if (!isImageFile(file)) {
      setChapterError({ field, message: `“${file.name}” is not an image. Choose a JPEG, PNG, WebP, GIF or AVIF file.` });
      return;
    }
    uploading.current = true;
    setChapterBusy(field);
    try {
      const result = await uploadImage(file);
      if (!result.ok) {
        setChapterError({ field, message: `Couldn’t upload “${file.name}”. ${result.error}` });
        return;
      }
      setValue(field, result.url, { shouldValidate: true, shouldDirty: true });
    } finally {
      uploading.current = false;
      setChapterBusy(null);
    }
  }

  function removeChapterImage(field: SingleImageField) {
    if (busy) return;
    setChapterError(null);
    setValue(field, "", { shouldValidate: true, shouldDirty: true });
  }

  /** Open the media library for one field; the listing is fetched once per form. */
  async function openLibrary(target: "cover" | "gallery" | "mobile_screens" | SingleImageField) {
    if (busy) return;
    setLibraryFor(target);
    setLibraryError(null);
    if (library) return;
    setLibraryBusy(true);
    const result = await listProjectImages();
    setLibraryBusy(false);
    if (!result.ok) {
      setLibraryError(result.error);
      return;
    }
    setLibrary(result.images);
  }

  /** Reuse an already-uploaded image: single-image fields replace, the gallery appends. */
  function pickFromLibrary(image: LibraryImage) {
    if (libraryFor === "cover") {
      setValue("cover_url", image.url, { shouldValidate: true, shouldDirty: true });
      setLibraryFor(null);
      afterPaint(() => coverPicker.current?.focus());
      return;
    }
    if (libraryFor === "problem_image" || libraryFor === "solution_image" || libraryFor === "hero_phone_image") {
      setValue(libraryFor, image.url, { shouldValidate: true, shouldDirty: true });
      setLibraryFor(null);
      return;
    }
    if (libraryFor === "gallery") {
      const current = form.getValues("gallery") ?? [];
      if (current.length >= MAX_GALLERY_IMAGES || current.some((screen) => screen.url === image.url)) return;
      setValue("gallery", [...current, { url: image.url, caption: "", captionAr: "" }], {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
    if (libraryFor === "mobile_screens") {
      const current = form.getValues("mobile_screens") ?? [];
      if (current.length >= MAX_MOBILE_SCREENS || current.some((screen) => screen.url === image.url)) return;
      setValue("mobile_screens", [...current, { url: image.url, caption: "", captionAr: "" }], {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
  }

  /**
   * Upload a selection into one image list, capped, one file at a time. The
   * caller says where the URL goes; the cover is single and keeps its own path.
   */
  async function uploadImages({
    files,
    limit,
    list,
    count,
    onUploaded,
    setBusy,
    setError,
  }: {
    files: File[] | FileList | null | undefined;
    limit: number;
    /** How the skip message names the list ("the gallery", "the phone strip"). */
    list: string;
    count: () => number;
    onUploaded: (url: string) => void;
    setBusy: (busy: UploadProgress | null) => void;
    setError: (message: string | null) => void;
  }) {
    if (!files || uploading.current) return;
    const incoming = Array.from(files);
    if (incoming.length === 0) return;

    setError(null);
    const plan = planImageUpload(incoming, count(), limit);
    const skipped = describeSkipped(plan.rejected, plan.overflow, limit, list);

    if (plan.accepted.length === 0) {
      setError(skipped || "No images to upload.");
      return;
    }

    uploading.current = true;
    const failed: Array<{ name: string; error: string }> = [];
    try {
      for (let i = 0; i < plan.accepted.length; i++) {
        const file = plan.accepted[i];
        setBusy({ index: i + 1, total: plan.accepted.length, name: file.name });
        const result = await uploadImage(file);
        if (!result.ok) {
          failed.push({ name: file.name, error: result.error });
          continue;
        }
        if (count() < limit) onUploaded(result.url);
      }
    } finally {
      uploading.current = false;
      setBusy(null);
    }

    const notes = [skipped];
    if (failed.length === 1) {
      notes.push(`Couldn’t upload “${failed[0].name}”. ${failed[0].error}`);
    } else if (failed.length > 1) {
      notes.push(`Couldn’t upload ${failed.length} images. “${failed[0].name}”: ${failed[0].error}`);
    }
    const message = notes.filter(Boolean).join(" ");
    if (message) setError(message);
  }

  function onGallery(files: File[] | FileList | null | undefined) {
    return uploadImages({
      files,
      limit: MAX_GALLERY_IMAGES,
      list: "the gallery",
      count: () => (form.getValues("gallery") ?? []).length,
      onUploaded: (url) =>
        setValue("gallery", [...(form.getValues("gallery") ?? []), { url, caption: "", captionAr: "" }], {
          shouldValidate: true,
          shouldDirty: true,
        }),
      setBusy: setGalleryBusy,
      setError: setGalleryError,
    });
  }

  function onMobileScreens(files: File[] | FileList | null | undefined) {
    return uploadImages({
      files,
      limit: MAX_MOBILE_SCREENS,
      list: "the phone strip",
      count: () => (form.getValues("mobile_screens") ?? []).length,
      onUploaded: (url) =>
        setValue("mobile_screens", [...(form.getValues("mobile_screens") ?? []), { url, caption: "", captionAr: "" }], {
          shouldValidate: true,
          shouldDirty: true,
        }),
      setBusy: setMobileBusy,
      setError: setMobileError,
    });
  }

  /** Move one item; the same array comes back when the move is a no-op. */
  function moved<T>(items: T[], from: number, to: number): T[] {
    if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
    const next = [...items];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    return next;
  }

  /** After a reorder, put focus on the moved item's button in the same image list. */
  function refocusImage(grid: HTMLUListElement | null, index: number, earlier: boolean) {
    const direction = earlier ? "earlier" : "later";
    const opposite = earlier ? "later" : "earlier";
    afterPaint(() => {
      const enabled = (action: string) =>
        grid?.querySelector<HTMLButtonElement>(
          `[data-image-action="${action}"][data-image-index="${index}"]:not(:disabled)`,
        );
      (enabled(direction) ?? enabled(opposite) ?? grid?.querySelector<HTMLButtonElement>(`[data-image-remove="${index}"]`))?.focus();
    });
  }

  function moveGallery(from: number, to: number, refocus = false) {
    if (busy) return;
    const current = form.getValues("gallery") ?? [];
    const next = moved(current, from, to);
    if (next === current) return;
    setGalleryError(null);
    setValue("gallery", next, { shouldValidate: true, shouldDirty: true });
    if (refocus) refocusImage(galleryGrid.current, to, to < from);
  }

  function removeGallery(index: number) {
    if (busy) return;
    const current = form.getValues("gallery") ?? [];
    const next = current.filter((_, j) => j !== index);
    setGalleryError(null);
    setValue("gallery", next, { shouldValidate: true, shouldDirty: true });
    afterPaint(() => {
      const target =
        galleryGrid.current?.querySelector<HTMLButtonElement>(`[data-image-remove="${Math.min(index, next.length - 1)}"]`) ??
        galleryPicker.current;
      target?.focus();
    });
  }

  function moveMobile(from: number, to: number, refocus = false) {
    if (busy) return;
    const current = form.getValues("mobile_screens") ?? [];
    const next = moved(current, from, to);
    if (next === current) return;
    setMobileError(null);
    setValue("mobile_screens", next, { shouldValidate: true, shouldDirty: true });
    if (refocus) refocusImage(mobileGrid.current, to, to < from);
  }

  function removeMobile(index: number) {
    if (busy) return;
    const current = form.getValues("mobile_screens") ?? [];
    const next = current.filter((_, j) => j !== index);
    setMobileError(null);
    setValue("mobile_screens", next, { shouldValidate: true, shouldDirty: true });
    afterPaint(() => {
      const target =
        mobileGrid.current?.querySelector<HTMLButtonElement>(`[data-image-remove="${Math.min(index, next.length - 1)}"]`) ??
        mobilePicker.current;
      target?.focus();
    });
  }

  function setGalleryCaption(index: number, caption: string) {
    const current = form.getValues("gallery") ?? [];
    setValue(
      "gallery",
      current.map((screen, j) => (j === index ? { ...screen, caption } : screen)),
      { shouldValidate: true, shouldDirty: true },
    );
  }

  function setMobileCaption(index: number, caption: string) {
    const current = form.getValues("mobile_screens") ?? [];
    setValue(
      "mobile_screens",
      current.map((screen, j) => (j === index ? { ...screen, caption } : screen)),
      { shouldValidate: true, shouldDirty: true },
    );
  }

  function setGalleryCaptionAr(index: number, captionAr: string) {
    const current = form.getValues("gallery") ?? [];
    setValue(
      "gallery",
      current.map((screen, j) => (j === index ? { ...screen, captionAr } : screen)),
      { shouldValidate: true, shouldDirty: true },
    );
  }

  function setMobileCaptionAr(index: number, captionAr: string) {
    const current = form.getValues("mobile_screens") ?? [];
    setValue(
      "mobile_screens",
      current.map((screen, j) => (j === index ? { ...screen, captionAr } : screen)),
      { shouldValidate: true, shouldDirty: true },
    );
  }

  function addTag(raw: string) {
    const tag = raw.trim();
    if (!tag || tech.includes(tag)) return;
    setValue("tech", [...tech, tag], { shouldValidate: true });
    setTagDraft("");
  }

  async function submit(published: boolean) {
    if (submitLock.current || busy) return;
    submitLock.current = true;
    setNotice(null);
    setSubmittingAction(published ? "publish" : "draft");
    try {
      setValue("published", published);
      await handleSubmit(
        async (values) => {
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
          onSaved?.(result.project);
        },
        (formErrors: FieldErrors<ProjectInput>) => {
          const first = (Object.keys(formErrors) as Array<keyof ProjectInput>).find((key) => formErrors[key]);
          if (first === "cover_url") afterPaint(() => coverPicker.current?.focus());
          if (first === "gallery") afterPaint(() => galleryPicker.current?.focus());
        },
      )();
    } finally {
      submitLock.current = false;
      setSubmittingAction(null);
    }
  }

  /** One optional single screenshot (chapter image or hero phone) with upload, library and remove. */
  function chapterImageBlock(field: SingleImageField, label: string, hint: string) {
    const url = watched[field] ?? "";
    const inputRef =
      field === "problem_image" ? problemImageInput : field === "solution_image" ? solutionImageInput : heroPhoneImageInput;
    return (
      <div className={styles.mediaBlock} role="group" aria-labelledby={`${field}-label`}>
        <span className={styles.mediaLabel} id={`${field}-label`}>
          {label}
        </span>
        <input
          ref={inputRef}
          id={field}
          type="file"
          accept="image/*"
          className={styles.fileInput}
          tabIndex={-1}
          aria-label={`Choose ${label.toLowerCase()}`}
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            e.target.value = "";
            void onChapterImage(field, file ? [file] : null);
          }}
        />
        {url ? (
          <div className={styles.coverPreview}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={styles.coverThumb}
              src={url}
              alt={`${label} preview for ${title || "this project"}`}
              width={320}
              height={200}
            />
            <div className={styles.coverMeta}>
              <p className={styles.coverName}>Current image</p>
              <p className={styles.hint}>{hint}</p>
              <div className={styles.coverActions}>
                <button
                  type="button"
                  className={`${styles.ghost} ${styles.small}`}
                  disabled={busy}
                  onClick={() => inputRef.current?.click()}
                >
                  Replace…
                </button>
                <button
                  type="button"
                  className={`${styles.ghost} ${styles.small}`}
                  disabled={busy}
                  onClick={() => removeChapterImage(field)}
                >
                  Remove image
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className={styles.coverDrop}
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            <span className={styles.coverPlus} aria-hidden="true">
              +
            </span>
            <strong>Add {label.toLowerCase()}</strong>
            <span className={styles.coverDropHint}>{hint}</span>
          </button>
        )}
        {chapterBusy === field ? (
          <p className={styles.uploadStatus} role="status">
            Uploading…
          </p>
        ) : null}
        {chapterError?.field === field ? (
          <p role="alert" className={styles.error}>
            {chapterError.message}
          </p>
        ) : null}
        <button
          type="button"
          className={`${styles.ghost} ${styles.small}`}
          disabled={busy}
          onClick={() => void openLibrary(field)}
        >
          Choose from library
        </button>
        {errors[field] ? (
          <p role="alert" className={styles.error}>
            {errors[field]?.message as string}
          </p>
        ) : null}
      </div>
    );
  }

  const err = (name: keyof ProjectInput) =>
    errors[name] ? (
      <p role="alert" className={styles.error}>
        {errors[name]?.message as string}
      </p>
    ) : null;

  return (
    <div className={styles.formGrid}>
      <form
        className={styles.form}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
        }}
      >
        <section className={styles.progress} aria-label="Required fields">
          <div className={styles.progressHead}>
            <p className={styles.progressValue}>
              {progress.percent}
              <span aria-hidden="true">%</span>
              <span className={styles.srOnly}> percent complete</span>
            </p>
            <p
              className={styles.progressStatus}
              data-ready={progress.publishReady ? "publish" : progress.draftReady ? "draft" : undefined}
            >
              {progress.publishReady
                ? "Ready to publish"
                : progress.draftReady
                  ? "Ready to save as draft"
                  : `${progress.done} of ${progress.total} required fields`}
            </p>
          </div>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-label="Project completeness"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            aria-valuetext={`${progress.done} of ${progress.total} required fields`}
          >
            {progress.requirements.map((requirement) => (
              <span key={requirement.key} className={styles.progressSegment} data-done={requirement.done} />
            ))}
          </div>
          <ul className={styles.progressList}>
            {progress.requirements.map((requirement) => (
              <li key={requirement.key} data-done={requirement.done} title={requirement.hint}>
                <span className={styles.progressDot} aria-hidden="true">
                  {requirement.done ? "✓" : ""}
                </span>
                {requirement.label}
                <span className={styles.srOnly}> {requirement.done ? "done" : "missing"}</span>
                {requirement.publishOnly ? <span className={styles.publishTag}>to publish</span> : null}
              </li>
            ))}
          </ul>
        </section>

        {notice && (
          <p
            role={notice.kind === "error" ? "alert" : "status"}
            className={`${styles.toast} ${notice.kind === "error" ? styles.toastError : ""}`}
          >
            {notice.text}
          </p>
        )}

        <section className={styles.section} aria-labelledby="sec-basics">
          <h3 id="sec-basics">Hero</h3>
          <div className={styles.fields}>
            <div className={styles.field}>
              <label htmlFor="title">Title *</label>
              <input id="title" data-autofocus className={styles.input} {...register("title")} />
              {err("title")}
            </div>
            <div className={styles.field}>
              <label htmlFor="title_ar">Title (Arabic)</label>
              <input id="title_ar" dir="auto" className={styles.input} {...register("title_ar")} />
              {err("title_ar")}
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
            <div className={styles.field}>
              <label htmlFor="tagline_ar">Tagline (Arabic)</label>
              <input id="tagline_ar" dir="auto" className={styles.input} {...register("tagline_ar")} />
              {err("tagline_ar")}
            </div>
            <div className={styles.field}>
              <label htmlFor="summary">Summary (one or two sentences under the title)</label>
              <textarea id="summary" className={styles.textarea} rows={3} {...register("summary")} />
              {err("summary")}
            </div>
            <div className={styles.field}>
              <label htmlFor="summary_ar">Summary (Arabic)</label>
              <textarea id="summary_ar" dir="auto" className={styles.textarea} rows={3} {...register("summary_ar")} />
              {err("summary_ar")}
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
          </div>
        </section>

        <section className={styles.section} aria-labelledby="sec-media" aria-describedby="media-hint">
          <h3 id="sec-media">Images by page section</h3>
          <p className={styles.sectionSub} id="media-hint">
            A cover is required to publish, and one phone screenshot can overlap it. The challenge and solution
            images sit inside their chapters (in the Case study section below); gallery images fill the
            page&apos;s screens list and phone screenshots its Mobile strip, each with an English and an
            Arabic caption.
          </p>
          <div className={styles.mediaStack}>
            <div className={styles.mediaBlock} role="group" aria-labelledby="cover-label">
              <span className={styles.mediaLabel} id="cover-label">
                Cover image
                <span className={styles.mediaPill}>Required to publish</span>
              </span>
              <input
                ref={coverInput}
                id="cover"
                type="file"
                accept="image/*"
                className={styles.fileInput}
                tabIndex={-1}
                aria-label="Choose cover image"
                aria-describedby={coverDescribedBy}
                aria-invalid={Boolean(coverMessage)}
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  e.target.value = "";
                  void onCover(file ? [file] : null);
                }}
              />
              <div
                className={styles.coverBox}
                data-over={coverOver}
                onDragOver={(e) => {
                  if (!hasFiles(e)) return;
                  e.preventDefault();
                  if (busy) return;
                  if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
                  setCoverOver(true);
                }}
                onDragLeave={(e) => {
                  if (leavesContainer(e)) setCoverOver(false);
                }}
                onDrop={(e) => {
                  if (!hasFiles(e)) return;
                  e.preventDefault();
                  setCoverOver(false);
                  if (!busy) void onCover(e.dataTransfer.files);
                }}
              >
                {watched.cover_url ? (
                  <div className={styles.coverPreview}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      className={styles.coverThumb}
                      src={watched.cover_url}
                      alt={`Cover preview for ${title || "this project"}`}
                      width={320}
                      height={200}
                    />
                    <div className={styles.coverMeta}>
                      <p className={styles.coverName}>Current cover</p>
                      <p className={styles.hint} id="cover-hint">
                        Shown on the project card and at the top of the details modal. Drop another image here to
                        replace it, or choose a file. Resized to 1600px and compressed before upload.
                      </p>
                      <div className={styles.coverActions}>
                        <button
                          type="button"
                          className={`${styles.ghost} ${styles.small}`}
                          disabled={busy}
                          aria-describedby={coverDescribedBy}
                          onClick={pickCover}
                        >
                          Replace…
                        </button>
                        <button
                          type="button"
                          className={`${styles.ghost} ${styles.small}`}
                          disabled={busy}
                          aria-describedby={coverDescribedBy}
                          onClick={removeCover}
                        >
                          Remove cover
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    ref={coverPicker}
                    type="button"
                    className={styles.coverDrop}
                    disabled={busy}
                    aria-describedby={coverDescribedBy}
                    onClick={pickCover}
                  >
                    <span className={styles.coverPlus} aria-hidden="true">
                      +
                    </span>
                    <strong>Add a cover image</strong>
                    <span className={styles.coverDropHint} id="cover-hint">
                      Drop an image here or browse. JPEG, PNG, WebP, GIF or AVIF — resized and compressed
                      automatically.
                    </span>
                  </button>
                )}
              </div>
              {coverBusy ? (
                <p className={styles.uploadStatus} role="status">
                  Uploading cover…
                </p>
              ) : null}
              <button
                type="button"
                className={`${styles.ghost} ${styles.small}`}
                disabled={busy}
                aria-describedby={coverDescribedBy}
                onClick={() => void openLibrary("cover")}
              >
                Choose cover from library
              </button>
              {coverMessage ? (
                <p id="cover-url-error" role="alert" className={styles.error}>
                  {coverMessage}
                </p>
              ) : null}
            </div>

            {chapterImageBlock(
              "hero_phone_image",
              "Hero phone image",
              "One phone screenshot overlapping the cover on the project page. Optional.",
            )}

            <div className={styles.mediaBlock} role="group" aria-labelledby="gallery-label">
              <div className={styles.mediaHead}>
                <span className={styles.mediaLabel} id="gallery-label">
                  Gallery
                </span>
                <span
                  className={`${styles.mediaCount} ${galleryFull ? styles.mediaCountFull : ""}`}
                  aria-label={`${gallery.length} of ${MAX_GALLERY_IMAGES} gallery images`}
                >
                  {gallery.length} / {MAX_GALLERY_IMAGES}
                </span>
              </div>
              <p className={styles.galleryHint} id="gallery-hint">
                Up to {MAX_GALLERY_IMAGES} images for the Screens section. Drag cards or use the arrows to
                reorder — the first image appears first. Each one takes an English and an Arabic caption.
              </p>
              {galleryFull ? (
                <p className={styles.galleryFull}>
                  <strong>Gallery is full.</strong> Remove an image below to add another.
                </p>
              ) : (
                <button
                  ref={galleryPicker}
                  type="button"
                  className={styles.galleryDrop}
                  data-over={galleryOver}
                  disabled={busy}
                  aria-describedby={galleryDescribedBy}
                  onClick={() => galleryInput.current?.click()}
                  onDragOver={(e) => {
                    if (!hasFiles(e)) return;
                    e.preventDefault();
                    if (busy) return;
                    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
                    setGalleryOver(true);
                  }}
                  onDragLeave={(e) => {
                    if (leavesContainer(e)) setGalleryOver(false);
                  }}
                  onDrop={(e) => {
                    if (!hasFiles(e)) return;
                    e.preventDefault();
                    setGalleryOver(false);
                    if (!busy) void onGallery(e.dataTransfer.files);
                  }}
                >
                  <span className={styles.galleryDropPlus} aria-hidden="true">
                    +
                  </span>
                  <span>
                    <strong>Add gallery images</strong> — drop them here or browse
                  </span>
                </button>
              )}
              <input
                ref={galleryInput}
                id="gallery"
                type="file"
                accept="image/*"
                multiple
                className={styles.fileInput}
                tabIndex={-1}
                aria-label="Choose gallery images"
                aria-describedby={galleryDescribedBy}
                aria-invalid={Boolean(galleryMessage)}
                disabled={busy || galleryFull}
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : null;
                  e.target.value = "";
                  void onGallery(files);
                }}
              />
              {galleryBusy ? (
                <p className={styles.uploadStatus} role="status">
                  Uploading {galleryBusy.index} of {galleryBusy.total}: {galleryBusy.name}…
                </p>
              ) : null}
              {galleryFull ? null : (
                <button
                  type="button"
                  className={`${styles.ghost} ${styles.small}`}
                  disabled={busy}
                  aria-describedby={galleryDescribedBy}
                  onClick={() => void openLibrary("gallery")}
                >
                  Add gallery images from library
                </button>
              )}
              {galleryMessage ? (
                <p id="gallery-error" role="alert" className={styles.error}>
                  {galleryMessage}
                </p>
              ) : null}

              {gallery.length > 0 ? (
                <ul
                  ref={galleryGrid}
                  className={styles.galleryGrid}
                  aria-label="Gallery images"
                  aria-describedby="gallery-hint"
                  data-over={galleryOver}
                  onDragOver={(e) => {
                    if (!hasFiles(e)) return;
                    e.preventDefault();
                    if (busy) return;
                    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
                    if (!galleryFull) setGalleryOver(true);
                  }}
                  onDragLeave={(e) => {
                    if (leavesContainer(e)) setGalleryOver(false);
                  }}
                  onDrop={(e) => {
                    if (!hasFiles(e)) return;
                    e.preventDefault();
                    setGalleryOver(false);
                    if (!busy) void onGallery(e.dataTransfer.files);
                  }}
                >
                  {gallery.map((screen, i) => (
                    <li
                      key={`${screen.url}-${i}`}
                      className={styles.galleryCard}
                      data-dragging={galleryDrag === i}
                      data-over={galleryDragOver === i && galleryDrag !== i}
                      draggable={gallery.length > 1 && !busy}
                      onDragStart={(e) => {
                        if (busy || gallery.length < 2) {
                          e.preventDefault();
                          return;
                        }
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", String(i));
                        setGalleryDrag(i);
                      }}
                      onDragEnd={() => {
                        setGalleryDrag(null);
                        setGalleryDragOver(null);
                      }}
                      onDragOver={(e) => {
                        if (hasFiles(e) || galleryDrag === null) return;
                        e.preventDefault();
                        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
                        if (galleryDrag !== i) {
                          setGalleryDragOver((previous) => (previous === i ? previous : i));
                        }
                      }}
                      onDrop={(e) => {
                        if (hasFiles(e)) return;
                        e.preventDefault();
                        e.stopPropagation();
                        const from = galleryDrag;
                        setGalleryDrag(null);
                        setGalleryDragOver(null);
                        if (from !== null && from !== i) moveGallery(from, i);
                      }}
                    >
                      <div className={styles.galleryMedia}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={screen.url}
                          alt={`Gallery image ${i + 1}`}
                          width={128}
                          height={96}
                          draggable={false}
                        />
                        <span className={styles.galleryIndex} aria-hidden="true">
                          {i + 1}
                        </span>
                        <span className={styles.galleryGrip} aria-hidden="true" title="Drag to reorder">
                          ⠿
                        </span>
                      </div>
                      <div className={styles.screenCaption}>
                        <input
                          className={styles.input}
                          aria-label={`Caption for gallery image ${i + 1}`}
                          placeholder="Caption (shown under the screenshot)"
                          maxLength={160}
                          value={screen.caption}
                          onChange={(e) => setGalleryCaption(i, e.target.value)}
                        />
                        <input
                          className={styles.input}
                          dir="auto"
                          aria-label={`Arabic caption for gallery image ${i + 1}`}
                          placeholder="Arabic caption (optional)"
                          maxLength={160}
                          value={screen.captionAr ?? ""}
                          onChange={(e) => setGalleryCaptionAr(i, e.target.value)}
                        />
                      </div>
                      <ImageActions
                        busy={busy}
                        index={i}
                        length={gallery.length}
                        name="image"
                        onMove={moveGallery}
                        onRemove={removeGallery}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <div className={styles.mediaBlock} role="group" aria-labelledby="mobile-label">
              <div className={styles.mediaHead}>
                <span className={styles.mediaLabel} id="mobile-label">
                  Phone screens
                </span>
                <span
                  className={`${styles.mediaCount} ${mobileFull ? styles.mediaCountFull : ""}`}
                  aria-label={`${mobileScreens.length} of ${MAX_MOBILE_SCREENS} phone screens`}
                >
                  {mobileScreens.length} / {MAX_MOBILE_SCREENS}
                </span>
              </div>
              <p className={styles.galleryHint} id="mobile-hint">
                Up to {MAX_MOBILE_SCREENS} screenshots for the project page&apos;s phone strip. Each one can take a
                caption; the arrows set their order.
              </p>
              {mobileFull ? (
                <p className={styles.galleryFull}>
                  <strong>Phone screens are full.</strong> Remove one below to add another.
                </p>
              ) : (
                <button
                  ref={mobilePicker}
                  type="button"
                  className={styles.galleryDrop}
                  disabled={busy}
                  aria-describedby={mobileDescribedBy}
                  onClick={() => mobileInput.current?.click()}
                >
                  <span className={styles.galleryDropPlus} aria-hidden="true">
                    +
                  </span>
                  <span>
                    <strong>Add phone screenshots</strong> — browse for images
                  </span>
                </button>
              )}
              <input
                ref={mobileInput}
                id="mobile_screens"
                type="file"
                accept="image/*"
                multiple
                className={styles.fileInput}
                tabIndex={-1}
                aria-label="Choose phone screenshots"
                aria-describedby={mobileDescribedBy}
                aria-invalid={Boolean(mobileMessage)}
                disabled={busy || mobileFull}
                onChange={(e) => {
                  const files = e.target.files ? Array.from(e.target.files) : null;
                  e.target.value = "";
                  void onMobileScreens(files);
                }}
              />
              {mobileBusy ? (
                <p className={styles.uploadStatus} role="status">
                  Uploading {mobileBusy.index} of {mobileBusy.total}: {mobileBusy.name}…
                </p>
              ) : null}
              {mobileFull ? null : (
                <button
                  type="button"
                  className={`${styles.ghost} ${styles.small}`}
                  disabled={busy}
                  aria-describedby={mobileDescribedBy}
                  onClick={() => void openLibrary("mobile_screens")}
                >
                  Add phone screenshots from library
                </button>
              )}
              {mobileMessage ? (
                <p id="mobile-error" role="alert" className={styles.error}>
                  {mobileMessage}
                </p>
              ) : null}

              {mobileScreens.length > 0 ? (
                <ul ref={mobileGrid} className={styles.galleryGrid} aria-label="Phone screenshots">
                  {mobileScreens.map((screen, i) => (
                    <li key={`${screen.url}-${i}`} className={styles.galleryCard}>
                      <div className={styles.galleryMedia}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={screen.url} alt={`Phone screen ${i + 1}`} width={128} height={96} />
                        <span className={styles.galleryIndex} aria-hidden="true">
                          {i + 1}
                        </span>
                      </div>
                      <div className={styles.screenCaption}>
                        <input
                          className={styles.input}
                          aria-label={`Caption for phone screen ${i + 1}`}
                          placeholder="Caption"
                          maxLength={160}
                          value={screen.caption}
                          onChange={(e) => setMobileCaption(i, e.target.value)}
                        />
                        <input
                          className={styles.input}
                          dir="auto"
                          aria-label={`Arabic caption for phone screen ${i + 1}`}
                          placeholder="Arabic caption (optional)"
                          maxLength={160}
                          value={screen.captionAr ?? ""}
                          onChange={(e) => setMobileCaptionAr(i, e.target.value)}
                        />
                      </div>
                      <ImageActions
                        busy={busy}
                        index={i}
                        length={mobileScreens.length}
                        name="phone screen"
                        onMove={moveMobile}
                        onRemove={removeMobile}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>

          {libraryFor ? (
            <div className={styles.library} role="group" aria-label="Media library">
              <div className={styles.libraryHead}>
                <span className={styles.mediaLabel}>Media library</span>
                <button
                  type="button"
                  className={`${styles.ghost} ${styles.small}`}
                  onClick={() => setLibraryFor(null)}
                >
                  Close library
                </button>
              </div>
              {libraryBusy ? (
                <p className={styles.uploadStatus} role="status">
                  Loading images…
                </p>
              ) : null}
              {libraryError ? (
                <p role="alert" className={styles.error}>
                  {libraryError}
                </p>
              ) : null}
              {library && library.length === 0 ? (
                <p className={styles.galleryHint}>
                  Nothing uploaded yet - upload an image and it shows up here.
                </p>
              ) : null}
              {library && library.length > 0 ? (
                <ul className={styles.libraryGrid} aria-label="Uploaded images">
                  {library.map((image) => (
                    <li key={image.name}>
                      <button
                        type="button"
                        className={styles.libraryItem}
                        aria-label={`Use ${image.name}`}
                        title={image.name}
                        onClick={() => pickFromLibrary(image)}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={image.url} alt="" width={96} height={72} loading="lazy" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </section>

        <section className={styles.section} aria-labelledby="sec-overview">
          <h3 id="sec-overview">Overview</h3>
          <div className={styles.field}>
            <label htmlFor="description">Description (markdown)</label>
            <textarea id="description" className={styles.textarea} rows={8} {...register("description")} />
            {err("description")}
          </div>
          <div className={styles.field}>
            <label htmlFor="description_ar">Description (Arabic, markdown)</label>
            <textarea id="description_ar" dir="auto" className={styles.textarea} rows={8} {...register("description_ar")} />
            {err("description_ar")}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="sec-case">
          <h3 id="sec-case">Case study</h3>
          <div className={styles.fields}>
            <p className={styles.mediaLabel}>Challenge</p>
            <div className={styles.field}>
              <label htmlFor="problem">Challenge text</label>
              <textarea id="problem" className={styles.textarea} {...register("problem")} />
              {err("problem")}
            </div>
            <div className={styles.field}>
              <label htmlFor="problem_ar">Challenge text (Arabic)</label>
              <textarea id="problem_ar" dir="auto" className={styles.textarea} {...register("problem_ar")} />
              {err("problem_ar")}
            </div>
            {chapterImageBlock(
              "problem_image",
              "Challenge image",
              "Shown inside the challenge chapter, under its text. Optional.",
            )}
            <p className={styles.mediaLabel}>Solution</p>
            <div className={styles.field}>
              <label htmlFor="solution">Solution text</label>
              <textarea id="solution" className={styles.textarea} {...register("solution")} />
              {err("solution")}
            </div>
            <div className={styles.field}>
              <label htmlFor="solution_ar">Solution text (Arabic)</label>
              <textarea id="solution_ar" dir="auto" className={styles.textarea} {...register("solution_ar")} />
              {err("solution_ar")}
            </div>
            <div className={styles.field}>
              <span>Key features</span>
              <div className={styles.fields}>
                {featureValues.map((value, i) => (
                  <div key={i} className={styles.featureRow}>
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
              <span>Key features (Arabic)</span>
              <div className={styles.fields}>
                {featureValuesAr.map((value, i) => (
                  <div key={i} className={styles.featureRow}>
                    <input
                      className={styles.input}
                      dir="auto"
                      aria-label={`Arabic feature ${i + 1}`}
                      value={value}
                      onChange={(e) =>
                        setValue(
                          "features_ar",
                          featureValuesAr.map((f, j) => (j === i ? e.target.value : f)),
                        )
                      }
                    />
                    <button
                      type="button"
                      className={styles.ghost + " " + styles.small}
                      onClick={() => setValue("features_ar", featureValuesAr.filter((_, j) => j !== i))}
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className={styles.ghost + " " + styles.small}
                  onClick={() => setValue("features_ar", [...featureValuesAr, ""])}
                >
                  Add Arabic feature
                </button>
              </div>
            </div>
            {chapterImageBlock(
              "solution_image",
              "Solution image",
              "Shown inside the solution chapter, under its text. Optional.",
            )}
            <div className={styles.field}>
              <label htmlFor="result">The result (shown at the end of the solution)</label>
              <textarea id="result" className={styles.textarea} {...register("result")} />
              {err("result")}
            </div>
            <div className={styles.field}>
              <label htmlFor="result_ar">The result (Arabic)</label>
              <textarea id="result_ar" dir="auto" className={styles.textarea} {...register("result_ar")} />
              {err("result_ar")}
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="sec-tech">
          <h3 id="sec-tech">Stack</h3>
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

        <section className={styles.section} aria-labelledby="sec-settings">
          <h3 id="sec-settings">Settings</h3>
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
          <p className={styles.formActionsNote}>
            {progress.publishReady
              ? "Everything a project needs is here."
              : progress.draftReady
                ? "A cover image is needed to publish."
                : "Title, tagline and one tech tag save a draft."}
          </p>
          <div className={styles.formActionsButtons}>
            {onCancel ? (
              <button type="button" className={styles.ghost} disabled={busy} onClick={onCancel}>
                Cancel
              </button>
            ) : null}
            <button type="button" className={styles.ghost} disabled={busy} onClick={() => void submit(false)}>
              {submittingAction === "draft" ? "Saving…" : "Save as draft"}
            </button>
            <button type="button" className={styles.primary} disabled={busy} onClick={() => void submit(true)}>
              {submittingAction === "publish" ? "Publishing…" : "Publish"}
            </button>
          </div>
        </div>
      </form>

      <aside className={styles.previewCol} aria-label="Live preview">
        <h3>Live preview</h3>
        <article className={styles.previewCard}>
          {watched.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={watched.cover_url} alt="" width={340} height={212} />
          ) : (
            <div className={styles.previewEmpty}>No cover yet</div>
          )}
          <div className={styles.previewBody}>
            <h4>{watched.title || "Untitled project"}</h4>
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
            <ul className={styles.previewChapters} aria-label="Project page chapters">
              {pageChapters.map((chapter) => (
                <li key={chapter.key} data-filled={chapter.filled}>
                  <span aria-hidden="true">{chapter.filled ? "●" : "○"}</span>
                  {chapter.label}
                  <span className={styles.srOnly}>{chapter.filled ? " filled" : " empty"}</span>
                </li>
              ))}
            </ul>
          </div>
        </article>
      </aside>
    </div>
  );
}
