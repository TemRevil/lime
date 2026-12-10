"use client";

import { useEffect } from "react";
import { ErrorScreen } from "@/components/errors/ErrorScreen";
import { ERRORS } from "@/lib/errors";

/** Something threw while a page rendered. The layout is still standing, so this fills the page and offers a retry. */
export default function RouteError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    document.title = `${ERRORS[500].code} ${ERRORS[500].label}`;
    console.error(error);
  }, [error]);

  return <ErrorScreen info={ERRORS[500]} retry={retry} detail={process.env.NODE_ENV === "development" ? error.message : undefined} />;
}
