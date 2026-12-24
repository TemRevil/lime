import { describe, expect, it } from "vitest";
import { libraryImages } from "./media";

describe("libraryImages", () => {
  const entry = (name: string, id: string | null = "file-id") => ({ name, id });
  const url = (name: string) => `https://cdn.example/${name}`;

  it("keeps real image files and gives each its public URL", () => {
    expect(libraryImages([entry("a.webp"), entry("b.png")], url)).toEqual([
      { name: "a.webp", url: "https://cdn.example/a.webp" },
      { name: "b.png", url: "https://cdn.example/b.png" },
    ]);
  });

  it("drops folder placeholders, storage bookkeeping and non-images", () => {
    const files = [entry("gallery", null), entry(".emptyFolderPlaceholder"), entry("notes.pdf"), entry("c.jpg")];
    expect(libraryImages(files, url).map((image) => image.name)).toEqual(["c.jpg"]);
  });

  it("keeps one entry per name", () => {
    expect(libraryImages([entry("a.webp"), entry("a.webp")], url)).toHaveLength(1);
  });
});
