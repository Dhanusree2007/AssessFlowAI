import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  assertTeacherAssignedToSubject,
  handleApiError,
  requireApiAuth,
} from "@/lib/rbac";

export async function GET(
  request: Request,
  context: { params: Promise<{ labRecordId: string }> }
) {
  try {
    const user = await requireApiAuth(["STUDENT", "TEACHER", "HOD", "ADMIN"]);
    const { labRecordId } = await context.params;

    const lab = await prisma.labRecord.findUnique({
      where: { id: labRecordId },
      include: {
        subject: { select: { id: true, departmentId: true } },
      },
    });

    if (!lab || !lab.filePath) {
      return NextResponse.json({ error: "Lab PDF file not found" }, { status: 404 });
    }

    if (user.role === "STUDENT" && lab.studentId !== user.studentProfileId) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    } else if (user.role === "TEACHER") {
      await assertTeacherAssignedToSubject(user.teacherProfileId, lab.subjectId);
    } else if (user.role === "HOD" && lab.subject.departmentId !== user.departmentId) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    const resolvedPath = path.resolve(process.cwd(), lab.filePath);
    const uploadsRoot = path.resolve(process.cwd(), "uploads");
    if (!resolvedPath.startsWith(uploadsRoot)) {
      return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
    }

    const fileBuffer = await fs.readFile(resolvedPath);
    const url = new URL(request.url);
    const download = url.searchParams.get("download") === "1";
    const safeFileName = (lab.fileName ?? `lab-exp-${lab.experimentNo}.pdf`).replace(/"/g, "");

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeFileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
