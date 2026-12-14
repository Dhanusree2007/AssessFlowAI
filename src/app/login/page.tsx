import { redirect } from "next/navigation";
import { getDashboardPathForRole, getSessionUser } from "@/lib/auth";
import { LoginForm } from "@/components/auth/LoginForm";

export default async function LoginPage() {
  const session = await getSessionUser();
  if (session) {
    redirect(getDashboardPathForRole(session.role));
  }

  const showDemo = process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true";
  return <LoginForm showDemoAccounts={showDemo} />;
}
