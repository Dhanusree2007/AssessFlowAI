import { redirect } from "next/navigation";
import { getDashboardPathForRole, getSessionUser } from "@/lib/auth";
import { HodDashboard } from "@/components/dashboards/HodDashboard";

export default async function HodPage() {
  const session = await getSessionUser();
  if (!session) redirect("/login");
  if (session.role !== "HOD" && session.role !== "ADMIN") {
    redirect(getDashboardPathForRole(session.role));
  }

  return <HodDashboard session={session} />;
}
