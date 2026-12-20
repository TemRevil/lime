import { Suspense } from "react";
import { Aside } from "@/components/dashboard/Aside";

/** The dashboard shell (liquid-glass aside) shared by every /dashboard route. */
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <>
      {/* usePathname inside Aside is runtime data under Cache Components: stream it in behind a boundary. */}
      <Suspense fallback={null}>
        <Aside />
      </Suspense>
      {children}
    </>
  );
}
