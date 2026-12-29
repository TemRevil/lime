import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Aside } from "@/components/dashboard/Aside";
import styles from "@/components/dashboard/dashboard.module.css";
import { getMember } from "@/lib/auth/session";

/** Everything in the dashboard but the sign-in page: nothing of it is sent until the person is known to be an owner. */
export default function OwnerLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Owner>{children}</Owner>
    </Suspense>
  );
}

async function Owner({ children }: { children: ReactNode }) {
  if (!(await getMember())) redirect("/dashboard/login");
  return (
    <>
      <Aside />
      <main id="main" className={styles.main}>
        {children}
      </main>
    </>
  );
}
