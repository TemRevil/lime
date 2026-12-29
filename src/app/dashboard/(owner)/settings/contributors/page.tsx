import type { Metadata } from "next";
import { Suspense } from "react";
import { ItemsSection } from "@/components/dashboard/ItemsSection";
import { TableSkeleton } from "@/components/dashboard/Section";
import { getContributors } from "@/lib/dashboard/queries";

export const metadata: Metadata = { title: "Contributors | Dashboard", robots: { index: false, follow: false } };

export default function ContributorsPage() {
  return (
    <Suspense fallback={<TableSkeleton title="Contributors" icon="people" back />}>
      <Items />
    </Suspense>
  );
}

async function Items() {
  const items = await getContributors();
  return <ItemsSection kind="contributor" items={items.map((t) => ({ id: t.id, name: t.name, used: t.used, image: t.avatar_url, url: t.url }))} />;
}
