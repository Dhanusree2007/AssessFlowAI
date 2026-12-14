import { redirect } from "next/navigation";
import { getDashboardPathForRole, getSessionUser } from "@/lib/auth";
import { StudentDashboard } from "@/components/dashboards/StudentDashboard";

export default async function StudentPage() {
  const session = await getSessionUser();
  if (!session) redirect("/login");
  if (session.role !== "STUDENT") redirect(getDashboardPathForRole(session.role));

  return <StudentDashboard session={session} />;
}
