import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ErrorScreen } from "@/components/errors/ErrorScreen";
import { ERROR_CODES, errorFor } from "@/lib/errors";

type Props = PageProps<"/error/[code]">;

/**
 * Every status page, at an address of its own. The app can answer 404 and 500 itself; for the rest (400, 401, 403, 408, 429,
 * 502, 503, 504) a proxy or gateway in front of it is what sends the status, and these are the pages for it to show
 * (for example nginx `error_page 502 /error/502;`). Next serves them with a 200, so they are never indexed.
 */
export function generateStaticParams() {
  return ERROR_CODES.map((code) => ({ code: String(code) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const info = errorFor((await params).code);
  return info ? { title: `${info.code} ${info.label}`, robots: { index: false, follow: false } } : {};
}

export default async function ErrorPage({ params }: Props) {
  const info = errorFor((await params).code);
  if (!info) notFound();
  return <ErrorScreen info={info} />;
}
