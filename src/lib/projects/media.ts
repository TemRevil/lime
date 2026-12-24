const IMAGE_EXTENSION = /\.(avif|bmp|gif|jpe?g|png|svg|webp)$/i;

/** One image already in the project-images bucket, ready to reuse. */
type LibraryImage = { url: string; name: string };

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
