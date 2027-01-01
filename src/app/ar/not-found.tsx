import type { Metadata } from "next";
import { ErrorScreen } from "@/components/errors/ErrorScreen";
import { ERRORS } from "@/lib/errors";

export const metadata: Metadata = { title: `${ERRORS[404].code} ${ERRORS[404].label}` };

/**
 * Unknown `/ar/...` addresses render the same error layout (its copy stays English site-wide) but the
 * home action returns to the Arabic home instead of the English one. It sits inside the Arabic layout,
 * so the wrapper still supplies `lang="ar" dir="rtl"` and the Arabic font.
 */
export default function ArNotFound() {
  return <ErrorScreen info={ERRORS[404]} homeHref="/ar" />;
}
