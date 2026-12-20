import { createClient } from "@supabase/supabase-js";

export type Kind = "about" | "stack" | "project" | "testimonial";

export type Row = {
  kind: Kind;
  position: number;
  data: Record<string, unknown>;
  sample: boolean;
};

type Flagged = { sample: boolean };
export type About = Flagged & { name: string; role: string; intro: string; bio: string };
export type StackGroup = Flagged & { group: string; items: string[] };
export type Project = Flagged & { title: string; summary: string; year: string; tags: string[]; image?: string };
export type Testimonial = Flagged & { quote: string; author: string; role: string };

export type Content = {
  about: About;
  stack: StackGroup[];
  projects: Project[];
  testimonials: Testimonial[];
};

export class ContentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ContentError";
  }
}

function of<T>(rows: Row[], kind: Kind): (T & Flagged)[] {
  return rows
    .filter((r) => r.kind === kind)
    .sort((a, b) => a.position - b.position)
    .map((r) => ({ ...(r.data as T), sample: r.sample }));
}

export function buildContent(rows: Row[]): Content {
  const [about] = of<Omit<About, "sample">>(rows, "about");
  if (!about) throw new ContentError("No 'about' entry in the database");
  return {
    about,
    stack: of<Omit<StackGroup, "sample">>(rows, "stack"),
    projects: of<Omit<Project, "sample">>(rows, "project"),
    testimonials: of<Omit<Testimonial, "sample">>(rows, "testimonial"),
  };
}

type EntriesClient = {
  from: (table: "entries") => {
    select: (columns: string) => {
      order: (column: string) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>;
    };
  };
};

export async function getContent(client: EntriesClient = defaultClient()): Promise<Content> {
  const { data, error } = await client.from("entries").select("kind, position, data, sample").order("position");
  if (error) throw new ContentError(error.message);
  return buildContent(data ?? []);
}

function defaultClient(): EntriesClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Publishable keys are the recommended public key for client-side code.
  // The legacy anon key stays as a fallback for older local Supabase setups.
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new ContentError(
      "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be set (see .env.example)",
    );
  }
  return createClient(url, key) as unknown as EntriesClient;
}
