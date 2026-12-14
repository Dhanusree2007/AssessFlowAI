import { redirect } from "next/navigation";
import { getDashboardPathForRole, getSessionUser } from "@/lib/auth";
import { AdminDashboard } from "@/components/dashboards/AdminDashboard";

export default async function AdminPage() {
  const session = await getSessionUser();
  if (!session) redirect("/login");
  if (session.role !== "ADMIN") redirect(getDashboardPathForRole(session.role));

  return <AdminDashboard session={session} />;
}
