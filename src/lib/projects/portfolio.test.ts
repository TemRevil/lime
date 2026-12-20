import { describe, expect, it } from "vitest";
import { AR_CONTENT } from "@/lib/i18n";
import { staticProjectCards, toProjectCard, type ProjectRecord } from "./portfolio";

const row: ProjectRecord = {
  id: "3f0c6f4e-0000-4000-8000-000000000001",
  title: "Lime Portfolio",
  tagline: "A calm one-page portfolio.",
  description: "## What it is\n\nA **calm** portfolio.",
  cover_url: "https://example.supabase.co/storage/v1/object/public/project-images/cover.webp",
  gallery: ["https://example.supabase.co/storage/v1/object/public/project-images/a.webp", " "],
  category: "web",
  tech: ["Next.js", "Supabase"],
  status: "live",
  live_url: "https://example.com",
  repo_url: "https://github.com/example/lime",
  role: "Designer & developer",
  year: "2026",
  problem: "Too many templates.",
  solution: "One calm page.",
  features: ["Water transitions", "Dashboard"],
  learnings: "Ship small.",
};

describe("toProjectCard", () => {
  it("maps a dashboard row to the card and modal view model", () => {
    expect(toProjectCard(row)).toEqual({
      id: row.id,
      title: "Lime Portfolio",
      tagline: "A calm one-page portfolio.",
      year: "2026",
      tech: ["Next.js", "Supabase"],
      coverUrl: row.cover_url,
      details: {
        category: "web",
        status: "live",
        description: row.description,
        gallery: [row.gallery[0]],
        liveUrl: "https://example.com",
        repoUrl: "https://github.com/example/lime",
        role: "Designer & developer",
        problem: "Too many templates.",
        solution: "One calm page.",
        features: ["Water transitions", "Dashboard"],
        learnings: "Ship small.",
      },
    });
  });

  it("turns empty optional fields into nulls and keeps blank covers absent", () => {
    const card = toProjectCard({ ...row, cover_url: "  ", live_url: null, repo_url: "", role: "", gallery: [] });
    expect(card.coverUrl).toBeNull();
    expect(card.details?.liveUrl).toBeNull();
    expect(card.details?.repoUrl).toBeNull();
    expect(card.details?.role).toBe("");
    expect(card.details?.gallery).toEqual([]);
    expect(card.details).toBeDefined();
  });
});

describe("staticProjectCards", () => {
  it("maps the hand-written Arabic projects to plain cards with no modal details", () => {
    const cards = staticProjectCards(AR_CONTENT.projects);
    expect(cards).toHaveLength(AR_CONTENT.projects.length);
    expect(cards[0]).toMatchObject({
      title: AR_CONTENT.projects[0].title,
      tagline: AR_CONTENT.projects[0].summary,
      year: AR_CONTENT.projects[0].year,
      tech: AR_CONTENT.projects[0].tags,
      coverUrl: null,
    });
    for (const card of cards) expect(card.details).toBeUndefined();
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
  });

  it("keeps an image as the cover when the content project has one", () => {
    const [card] = staticProjectCards([
      { title: "T", summary: "S", year: "2025", tags: [], image: "https://example.com/x.webp", sample: true },
    ]);
    expect(card.coverUrl).toBe("https://example.com/x.webp");
  });
});
