import { MAX_GALLERY_IMAGES } from "./schema";

const IMAGE_EXTENSION = /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i;

/** Browsers occasionally leave `File.type` empty (notably for dropped files); fall back to the extension. */
export function isImageFile(file: File): boolean {
  if (file.type) return file.type.startsWith("image/");
  return IMAGE_EXTENSION.test(file.name);
}

export type GalleryUploadPlan = {
  accepted: File[];
  rejected: File[];
  overflow: number;
};

/** Split a gallery selection into images to upload, non-images, and images beyond the gallery limit. */
export function planGalleryUpload(
  files: File[],
  existingCount: number,
  limit = MAX_GALLERY_IMAGES,
): GalleryUploadPlan {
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
