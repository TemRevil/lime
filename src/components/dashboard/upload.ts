import { uploadTicket } from "@/app/dashboard/(owner)/actions";

export const IMAGE_TYPES = "image/png,image/jpeg,image/webp,image/avif,image/gif,image/svg+xml";
const LARGEST = 10 * 1024 * 1024;

/** Why a file cannot be used, or an empty string. */
export function fileProblem(file: File): string {
  if (!IMAGE_TYPES.split(",").includes(file.type)) return `${file.name} is not an image we can use.`;
  if (file.size > LARGEST) return `${file.name} is over 10 MB.`;
  return "";
}

/** Sends one picture to storage and gives back its public address. */
export async function upload(folder: "projects" | "contributors" | "tech", file: File): Promise<string> {
  const ticket = await uploadTicket(folder, file.type);
  if (!ticket.ok) throw new Error(ticket.error);
  const answer = await fetch(ticket.uploadUrl, {
    method: "PUT",
    headers: { "content-type": file.type, "cache-control": "max-age=31536000" },
    body: file,
  });
  if (!answer.ok) throw new Error(`Could not upload ${file.name}. Try again.`);
  return ticket.url;
}
