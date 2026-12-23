"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createTag, updateTag } from "@/app/dashboard/tags/actions";
import { HEX_COLOR, TAG_COLORS, normalizeTagInput, tagInputSchema, type Tag, type TagInput } from "@/lib/tags/schema";
import { TagMark } from "./TagMark";
import styles from "./tags.module.css";

type Props = {
  initial: TagInput;
  tagId?: string;
  /** Called with the saved row; the dashboard closes the dialog and updates its grid. */
  onSaved?: (tag: Tag) => void;
  /** Called from the form's Cancel button; omitted outside a dialog. */
  onCancel?: () => void;
};

const isHex = (value: string) => HEX_COLOR.test(value);

/**
 * The add/edit tag form: a name and one hex color, with the mark previewed live
 * (the mark itself comes from the name - a known technology gets its logo).
 */
export function TagForm({ initial, tagId, onSaved, onCancel }: Props) {
  const [notice, setNotice] = useState<string | null>(null);
  const form = useForm<TagInput>({
    resolver: zodResolver(tagInputSchema),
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
  const name = watched.name ?? "";
  const color = watched.color ?? initial.color;
  // The native picker only accepts a real hex value; the text field may be half-typed.
  const previewColor = isHex(color) ? color : initial.color;

  async function submit(values: TagInput) {
    setNotice(null);
    const payload = normalizeTagInput(values);
    const result = tagId ? await updateTag(tagId, payload) : await createTag(payload);
    if (!result.ok) {
      setNotice(result.error);
      if (result.issues) {
        for (const [field, message] of Object.entries(result.issues)) {
          setError(field as keyof TagInput, { type: "server", message });
        }
      }
      return;
    }
    onSaved?.(result.tag);
  }

  const err = (field: keyof TagInput) =>
    errors[field] ? (
      <p role="alert" className={styles.error}>
        {errors[field]?.message as string}
      </p>
    ) : null;

  return (
    <form className={styles.form} noValidate onSubmit={handleSubmit(submit)}>
      {notice ? (
        <p role="alert" className={styles.formNotice}>
          {notice}
        </p>
      ) : null}

      <div className={styles.field}>
        <label htmlFor="tag-name">Name *</label>
        <input
          id="tag-name"
          data-autofocus
          className={styles.input}
          placeholder="e.g. Next.js"
          autoComplete="off"
          {...register("name")}
        />
        {err("name")}
      </div>

      <div className={styles.field}>
        <label htmlFor="tag-color">Color *</label>
        <div className={styles.colorRow}>
          <span className={styles.colorPreview} style={{ background: previewColor }} aria-hidden="true" />
          <input
            type="color"
            className={styles.colorPicker}
            aria-label="Pick a color"
            value={previewColor.toLowerCase()}
            onChange={(event) =>
              setValue("color", event.target.value, { shouldValidate: true, shouldDirty: true })
            }
          />
          <input
            id="tag-color"
            className={styles.input}
            maxLength={7}
            spellCheck={false}
            placeholder="#cdff41"
            aria-describedby="tag-color-hint"
            {...register("color")}
          />
        </div>
        <p id="tag-color-hint" className={styles.hint}>
          One hex color, like #cdff41.
        </p>
        <div className={styles.swatches} role="group" aria-label="Suggested colors">
          {TAG_COLORS.map((swatch) => (
            <button
              key={swatch}
              type="button"
              className={styles.swatchButton}
              style={{ background: swatch }}
              aria-label={`Use ${swatch}`}
              aria-pressed={color.toLowerCase() === swatch}
              onClick={() => setValue("color", swatch, { shouldValidate: true, shouldDirty: true })}
            />
          ))}
        </div>
        {err("color")}
      </div>

      <div className={styles.previewBlock}>
        <p className={styles.previewLabel}>Preview</p>
        <div className={styles.previewCard}>
          <TagMark name={name || "New tag"} color={previewColor} />
          <p className={styles.previewName}>{name.trim() || "New tag"}</p>
          <p className={styles.tagColor}>
            <span className={styles.swatch} style={{ background: previewColor }} aria-hidden="true" />
            {previewColor.toLowerCase()}
          </p>
        </div>
      </div>

      <div className={styles.formActions}>
        {onCancel ? (
          <button type="button" className={styles.ghost} disabled={isSubmitting} onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        <button type="submit" className={styles.primary} disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : tagId ? "Save changes" : "Add tag"}
        </button>
      </div>
    </form>
  );
}
