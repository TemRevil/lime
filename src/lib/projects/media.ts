const IMAGE_EXTENSION = /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i;

/** Browsers occasionally leave `File.type` empty (notably for dropped files); fall back to the extension. */
export function isImageFile(file: File): boolean {
  if (file.type) return file.type.startsWith("image/");
  return IMAGE_EXTENSION.test(file.name);
}

export type ImageUploadPlan = {
  accepted: File[];
  rejected: File[];
  overflow: number;
};

/** Split an image selection into images to upload, non-images, and images beyond the limit. */
export function planImageUpload(files: File[], existingCount: number, limit: number): ImageUploadPlan {
  const room = Math.max(0, limit - Math.max(0, existingCount));
  const rejected = files.filter((file) => !isImageFile(file));
  const images = files.filter(isImageFile);
  return {
    accepted: images.slice(0, room),
    rejected,
    overflow: Math.max(0, images.length - room),
  };
}

/** Turn server/transport failures into a next step; an RLS rejection usually means the secret key is misconfigured. */
export function uploadFailureMessage(reason: string): string {
  const message = reason.trim();
  if (/row[- ]level security|\brls\b/i.test(message)) {
    return "Supabase rejected the upload. Make sure SUPABASE_SECRET_KEY is the secret (service role) key, not the publishable one, and that the project-images bucket exists.";
  }
  if (/too large/i.test(message)) {
    return "The image is still too large after compression. Try a smaller file.";
  }
  return message || "Upload failed. Try again.";
}

/** One image already in the project-images bucket, ready to reuse. */
export type LibraryImage = { url: string; name: string };

/** A Supabase Storage listing entry: `id` is null for a folder placeholder. */
type StorageEntry = { name: string; id: string | null };

/**
 * The usable images of a bucket listing, newest first as the listing comes.
 *
 * Folders (`id` null), storage's own dot files and non-images are dropped, and
 * a name seen twice is kept once. `publicUrl` builds the URL, so this stays pure.
 */
export function libraryImages(files: readonly StorageEntry[], publicUrl: (name: string) => string): LibraryImage[] {
  const seen = new Set<string>();
  const images: LibraryImage[] = [];
  for (const file of files) {
    if (!file || typeof file.name !== "string" || !file.id) continue;
    if (file.name.startsWith(".") || !IMAGE_EXTENSION.test(file.name) || seen.has(file.name)) continue;
    seen.add(file.name);
    images.push({ url: publicUrl(file.name), name: file.name });
  }
  return images;
}
