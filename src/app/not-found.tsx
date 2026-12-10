import type { Metadata } from "next";
import { ErrorScreen } from "@/components/errors/ErrorScreen";
import { ERRORS } from "@/lib/errors";

export const metadata: Metadata = { title: `${ERRORS[404].code} ${ERRORS[404].label}` };

/** Any address that matches nothing, and anything that calls `notFound()`. */
export default function NotFound() {
  return <ErrorScreen info={ERRORS[404]} />;
}
