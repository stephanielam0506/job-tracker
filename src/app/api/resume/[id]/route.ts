import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import { getSafeResumePath } from "@/lib/account/profile";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const resume = await prisma.resumeDocument.findFirst({
    where: { id, userId: user.id },
  });
  if (!resume) return NextResponse.json({ error: "Resume not found" }, { status: 404 });

  try {
    const file = await readFile(getSafeResumePath(resume.storageKey));
    return new NextResponse(file, {
      headers: {
        "Content-Type": resume.contentType,
        "Content-Disposition": `inline; filename="${resume.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Resume file is unavailable" }, { status: 404 });
  }
}
