import { NextResponse } from "next/server";
import { handleApiError, requireApiAuth } from "@/lib/rbac";

export async function GET() {
  try {
    const user = await requireApiAuth();
    return NextResponse.json({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
