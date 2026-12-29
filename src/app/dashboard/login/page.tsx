import type { Metadata } from "next";
import { SignInForm } from "@/components/dashboard/SignInForm";

export const metadata: Metadata = {
  title: "Sign in | Dashboard",
  robots: { index: false, follow: false },
};

export default function SignInPage() {
  return <SignInForm />;
}
