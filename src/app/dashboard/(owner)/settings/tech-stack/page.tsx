import type { Metadata } from "next";
import { Suspense } from "react";
import { ItemsSection } from "@/components/dashboard/ItemsSection";
import { TableSkeleton } from "@/components/dashboard/Section";
import { getTechStack } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Tech stack | Dashboard", robots: { index: false, follow: false } };

export default function TechPage() {
  return (
    <Suspense fallback={<TableSkeleton title="Tech stack" icon="layers" back />}>
      <Items />
    </Suspense>
  );
}

async function Items() {
  const items = await getTechStack();
  return <ItemsSection kind="tech" items={items.map((t) => ({ id: t.id, name: t.name, used: t.used, image: t.icon_url, url: null }))} />;
}
