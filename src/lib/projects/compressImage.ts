/**
 * Shrink an image on a canvas before upload: max 1600px on the long side,
 * WebP when available (JPEG fallback). Keeps server-action bodies well under
 * the 1MB cap and storage/Vercel bandwidth small.
 */
export async function compressImage(file: File, maxSide = 1600): Promise<File> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file; // browsers that cannot decode it pass it through; the server still checks type/size
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, "image/webp", 0.82);
  });
  if (!blob) {
    const fallback = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.85);
    });
    if (!fallback) return file;
    return new File([fallback], "cover.jpg", { type: "image/jpeg" });
  }
  return new File([blob], "cover.webp", { type: blob.type || "image/webp" });
}
