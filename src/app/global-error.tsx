"use client";

import { useEffect } from "react";
import { ErrorScreen } from "@/components/errors/ErrorScreen";
import { ERRORS } from "@/lib/errors";
import { interTight } from "./fonts";
import "./globals.css";

/** The root layout itself failed. This replaces it, so it brings its own document, styles and font. */
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en" className={interTight.variable}>
      <head>
        <title>{`${ERRORS[500].code} ${ERRORS[500].label}`}</title>
      </head>
      <body>
        <ErrorScreen info={ERRORS[500]} retry={retry} />
      </body>
    </html>
  );
}
