import { redirect } from "next/navigation";

// Adding a project moved into a dialog on the projects list; keep old links working.
export default function Page() {
  redirect("/dashboard/projects");
}
