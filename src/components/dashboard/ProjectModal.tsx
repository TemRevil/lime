"use client";

/* eslint-disable @next/next/no-img-element -- see Marks.tsx */
import { useEffect, useRef, useState, useTransition, type DragEvent, type FormEvent, type ReactNode } from "react";
import { saveProject } from "@/app/dashboard/(owner)/actions";
import {
  checkDraft,
  draftOf,
  firstStepWith,
  hasDownload,
  KINDS,
  MAX_IMAGES,
  pickTech,
  STEP_IDS,
  type Issues,
  type ProjectDraft,
  type StepId,
} from "@/lib/dashboard/projectForm";
import type { Contributor, DashboardProject, Tech } from "@/lib/dashboard/types";
import { icons } from "./icons";
import { Avatar, TechMark } from "./Marks";
import { Modal } from "./Modal";
import { Picker } from "./Picker";
import { fileProblem, IMAGE_TYPES, upload } from "./upload";
import styles from "./dashboard.module.css";

const STEPS: Record<StepId, { label: string; icon: ReactNode; lead: string }> = {
  name: { label: "Name", icon: icons.name, lead: "What it is called, and what kind of thing it is." },
  images: { label: "Images", icon: icons.image, lead: "The first image is the cover." },
  contributors: { label: "Contributors", icon: icons.people, lead: "Everyone who worked on it." },
  description: { label: "Description", icon: icons.text, lead: "Its story in three parts: what it does, what wasn't working, what you built. Markdown works here." },
  links: { label: "Links", icon: icons.link, lead: "Leave out the ones it does not have." },
  tech: { label: "Tech stack", icon: icons.layers, lead: "What it is built with — and which of it clients see on the project page." },
};

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Adding or editing a project, one step at a time. Pictures are sent only when it is saved, so closing it leaves nothing behind. */
export function ProjectModal({
  project,
  contributors,
  tech,
  onClose,
}: {
  project: DashboardProject | null;
  contributors: Contributor[];
  tech: Tech[];
  onClose: () => void;
}) {
  const [start] = useState(() => draftOf(project));
  const [draft, setDraft] = useState(start);
  const [step, setStep] = useState<StepId>("name");
  const [issues, setIssues] = useState<Issues>({});
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const [leaving, setLeaving] = useState(false);
  const [busy, startSaving] = useTransition();
  /** The files behind the pictures not sent yet, by their local address. */
  const files = useRef(new Map<string, File>());
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const held = files.current;
    return () => held.forEach((_, url) => URL.revokeObjectURL(url));
  }, []);

  const at = STEP_IDS.indexOf(step);
  const last = at === STEP_IDS.length - 1;
  const set = (change: Partial<ProjectDraft>) => {
    setDraft((d) => ({ ...d, ...change }));
    setIssues({});
    setError("");
    setLeaving(false);
  };
  const go = (id: StepId) => {
    setStep(id);
    panel.current?.scrollTo(0, 0);
  };

  function close() {
    if (busy) return;
    if (JSON.stringify(draft) !== JSON.stringify(start)) setLeaving(true);
    else onClose();
  }

  function save() {
    const found = checkDraft(draft);
    const first = firstStepWith(found);
    setIssues(found);
    if (first) return go(first);
    startSaving(async () => {
      try {
        // Each picture swaps its local address for the stored one as it lands, so a retry sends only what is missing.
        const images = [...draft.images];
        const waiting = images.filter((i) => files.current.has(i.url)).length;
        let sent = 0;
        for (const [i, image] of images.entries()) {
          const file = files.current.get(image.url);
          if (!file) continue;
          setProgress(`Uploading ${++sent} of ${waiting}...`);
          const url = await upload("projects", file);
          files.current.delete(image.url);
          URL.revokeObjectURL(image.url);
          images[i] = { ...image, url };
          setDraft((d) => ({ ...d, images: [...images] }));
        }
        setProgress("Saving...");
        const result = await saveProject(project?.id ?? null, { ...draft, images });
        if (result.ok) onClose();
        else setError(result.error);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Could not save. Try again.");
      } finally {
        setProgress("");
      }
    });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (project || last) return save();
    // While adding, a step is left only once it is right.
    const found = checkDraft(draft);
    if (firstStepWith(found) === step) return setIssues(found);
    setIssues({});
    go(STEP_IDS[at + 1]);
  }

  // A name on the project but no longer on the list stays pickable, so saving never drops it silently.
  const techOptions = [
    ...tech.map((t) => ({ name: t.name, icon: t.icon_url })),
    ...start.tech.filter((name) => !tech.some((t) => same(t.name, name))).map((name) => ({ name, icon: null })),
  ];

  return (
    <Modal title={project ? `Edit ${project.title}` : "Add project"} size="large" onClose={close}>
      <form onSubmit={submit} className={styles.steps} noValidate>
        <ol className={styles.stepList} role="list">
          {STEP_IDS.map((id, i) => (
            <li key={id}>
              <button
                type="button"
                className={styles.step}
                aria-current={id === step ? "step" : undefined}
                data-done={i < at || undefined}
                disabled={busy}
                onClick={() => go(id)}
              >
                <span className={styles.stepIcon}>{STEPS[id].icon}</span>
                <span className={styles.stepLabel}>{STEPS[id].label}</span>
              </button>
            </li>
          ))}
        </ol>

        <div ref={panel} className={styles.stepPanel} role="group" aria-labelledby="step-title">
          <h3 id="step-title" className={styles.stepTitle}>
            {STEPS[step].label}
          </h3>
          <p className={styles.stepLead}>{STEPS[step].lead}</p>
          <fieldset disabled={busy} className={styles.stepFields}>
            {step === "name" ? (
              <>
                <Field label="Project name" issue={issues.title}>
                  <input className={styles.input} value={draft.title} onChange={(e) => set({ title: e.target.value })} autoFocus maxLength={120} />
                </Field>
                <fieldset className={styles.picker}>
                  <legend className={styles.legend}>Kind</legend>
                  <div className={styles.options}>
                    {KINDS.map((kind) => (
                      <label key={kind.value} className={styles.option}>
                        <input type="radio" name="kind" checked={draft.category === kind.value} onChange={() => set({ category: kind.value })} />
                        <span className={styles.optionLabel}>{kind.label}</span>
                        <span className={styles.tick}>{icons.check}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </>
            ) : null}

            {step === "images" ? (
              <Images
                images={draft.images}
                issue={issues.images}
                onChange={(images) => set({ images })}
                onFile={(file) => {
                  const url = URL.createObjectURL(file);
                  files.current.set(url, file);
                  return url;
                }}
              />
            ) : null}

            {step === "contributors" ? (
              <Picker
                legend="Contributors"
                options={contributors.map((c) => ({ value: c.id, label: c.name, mark: <Avatar name={c.name} src={c.avatar_url} /> }))}
                picked={draft.contributors}
                onChange={(picked) => set({ contributors: picked })}
                manage={{ href: "/dashboard/settings/contributors", label: "Manage contributors", empty: "There are no contributors yet. Add them in Settings, then come back here." }}
              />
            ) : null}

            {step === "description" ? (
              <>
                <Field label="Overview" hint="What it does, and for whom." issue={issues.description}>
                  <textarea className={styles.input} rows={6} value={draft.description} onChange={(e) => set({ description: e.target.value })} />
                </Field>
                <Field label="Challenge" hint="What wasn't working." issue={issues.problem}>
                  <textarea className={styles.input} rows={5} value={draft.problem} onChange={(e) => set({ problem: e.target.value })} />
                </Field>
                <Field label="Solution" hint="What I built." issue={issues.solution}>
                  <textarea className={styles.input} rows={5} value={draft.solution} onChange={(e) => set({ solution: e.target.value })} />
                </Field>
              </>
            ) : null}

            {step === "links" ? (
              <>
                <Field label="GitHub repo" issue={issues.repo_url}>
                  <input className={styles.input} inputMode="url" placeholder="github.com/name/repo" value={draft.repo_url} onChange={(e) => set({ repo_url: e.target.value })} />
                </Field>
                <Field label="Live site" issue={issues.live_url}>
                  <input className={styles.input} inputMode="url" placeholder="example.com" value={draft.live_url} onChange={(e) => set({ live_url: e.target.value })} />
                </Field>
                {hasDownload(draft.category) ? (
                  <Field label="Download" issue={issues.download_url}>
                    <input className={styles.input} inputMode="url" placeholder="Store page or file link" value={draft.download_url} onChange={(e) => set({ download_url: e.target.value })} />
                  </Field>
                ) : null}
              </>
            ) : null}

            {step === "tech" ? (
              <>
                <Picker
                  legend="Tech stack"
                  options={techOptions.map((t) => ({ value: t.name, label: t.name, mark: <TechMark name={t.name} icon={t.icon} /> }))}
                  picked={draft.tech.map((name) => techOptions.find((t) => same(t.name, name))?.name ?? name)}
                  onChange={(picked) => set(pickTech(draft.tech, draft.priorityTech, picked))}
                  manage={{ href: "/dashboard/settings/tech-stack", label: "Manage the tech stack", empty: "The list is empty. Add technologies in Settings, then come back here." }}
                />
                <fieldset className={styles.picker}>
                  <legend className={styles.legend}>Show on project page</legend>
                  <p className={styles.hint}>
                    Only the marked tech shows to clients on the project page. Unmarked tech stays in the stack above but is hidden there —
                    unmark everything and no tech shows.
                  </p>
                  {draft.tech.length === 0 ? (
                    <p className={styles.note}>Pick tech above first.</p>
                  ) : (
                    <div className={styles.options}>
                      {draft.tech.map((name) => {
                        const option = techOptions.find((t) => same(t.name, name));
                        const label = option?.name ?? name;
                        const shown = draft.priorityTech.some((p) => same(p, label));
                        return (
                          <label key={label} className={styles.option}>
                            <input
                              type="checkbox"
                              checked={shown}
                              aria-label={`Show ${label} on the project page`}
                              onChange={(e) =>
                                set({
                                  priorityTech: e.target.checked
                                    ? [...draft.priorityTech.filter((p) => !same(p, label)), label]
                                    : draft.priorityTech.filter((p) => !same(p, label)),
                                })
                              }
                            />
                            <TechMark name={label} icon={option?.icon ?? null} />
                            <span className={styles.optionLabel}>{label}</span>
                            <span className={styles.tick}>{icons.check}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </fieldset>
              </>
            ) : null}
          </fieldset>
        </div>

        {leaving ? (
          <footer className={styles.dialogFoot} role="alert">
            <p className={styles.footNote}>Close without saving? Your changes will be lost.</p>
            <button type="button" className={styles.secondary} onClick={() => setLeaving(false)}>
              Keep editing
            </button>
            <button type="button" className={styles.danger} onClick={onClose}>
              Close without saving
            </button>
          </footer>
        ) : (
          <footer className={styles.dialogFoot}>
            {error || progress ? (
              <p className={error ? styles.error : styles.footNote} role={error ? "alert" : "status"}>
                {error || progress}
              </p>
            ) : (
              <label className={styles.switch}>
                <input type="checkbox" role="switch" checked={draft.published} disabled={busy} onChange={(e) => set({ published: e.target.checked })} />
                <span className={styles.track} aria-hidden="true" />
                Show on the site
              </label>
            )}
            {at > 0 ? (
              <button type="button" className={styles.secondary} disabled={busy} onClick={() => go(STEP_IDS[at - 1])}>
                Back
              </button>
            ) : null}
            {project && !last ? (
              <button type="button" className={styles.secondary} disabled={busy} onClick={() => go(STEP_IDS[at + 1])}>
                Next
              </button>
            ) : null}
            <button type="submit" className={styles.primary} disabled={busy}>
              {project ? "Save changes" : last ? "Add project" : "Next"}
            </button>
          </footer>
        )}
      </form>
    </Modal>
  );
}

/** A labelled input; `hint` is the one-line note under the label. */
function Field({ label, hint, issue, children }: { label: string; hint?: string; issue?: string; children: ReactNode }) {
  return (
    <label className={styles.field} data-issue={issue ? "" : undefined}>
      {label}
      {hint ? <span className={styles.hint}>{hint}</span> : null}
      {children}
      {issue ? (
        <span className={styles.error} role="alert">
          {issue}
        </span>
      ) : null}
    </label>
  );
}

function Images({
  images,
  issue,
  onChange,
  onFile,
}: {
  images: ProjectDraft["images"];
  issue?: string;
  onChange: (images: ProjectDraft["images"]) => void;
  /** Keeps the file for later and gives back an address to show it by. */
  onFile: (file: File) => string;
}) {
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);

  function add(list: FileList | null) {
    const chosen = [...(list ?? [])];
    if (chosen.length === 0) return;
    const usable = chosen.filter((f) => !fileProblem(f));
    const room = MAX_IMAGES - images.length;
    setProblem(usable.length > room ? `A project holds ${MAX_IMAGES} images.` : (chosen.map(fileProblem).find(Boolean) ?? ""));
    onChange([...images, ...usable.slice(0, room).map((f) => ({ url: onFile(f), caption: "", captionAr: "" }))]);
  }

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    add(e.dataTransfer.files);
  };

  return (
    <>
      <label
        className={styles.dropzone}
        data-over={over || undefined}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={drop}
      >
        <input
          type="file"
          multiple
          accept={IMAGE_TYPES}
          onChange={(e) => {
            add(e.target.files);
            e.target.value = ""; // so the same file can be picked again after it was removed
          }}
        />
        <span className={styles.dropIcon}>{icons.upload}</span>
        <span>Choose images, or drop them here</span>
        <span className={styles.hint}>Up to 10 MB each</span>
      </label>
      {problem || issue ? (
        <p className={styles.error} role="alert">
          {problem || issue}
        </p>
      ) : null}
      {images.length > 0 ? (
        <ul className={styles.images} role="list">
          {images.map((image, i) => (
            <li key={image.url} className={styles.image}>
              <img src={image.url} alt={`Image ${i + 1}`} />
              {i === 0 ? (
                <span className={styles.badge}>Cover</span>
              ) : (
                <button type="button" className={styles.imageButton} onClick={() => onChange([image, ...images.filter((o) => o !== image)])}>
                  Make cover
                </button>
              )}
              <button type="button" className={styles.imageRemove} aria-label={`Remove image ${i + 1}`} onClick={() => onChange(images.filter((o) => o !== image))}>
                {icons.close}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
