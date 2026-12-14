import { redirect } from "next/navigation";
import { getDashboardPathForRole, getSessionUser } from "@/lib/auth";
import { TeacherDashboard } from "@/components/dashboards/TeacherDashboard";

export default async function TeacherPage() {
  const session = await getSessionUser();
  if (!session) redirect("/login");
  if (session.role !== "TEACHER") redirect(getDashboardPathForRole(session.role));

  return <TeacherDashboard session={session} />;
}
