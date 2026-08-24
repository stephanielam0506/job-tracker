import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/session";
import {
  getSafeResumePath,
  RESUME_STORAGE_ROOT,
  sanitizeFileName,
  validateResumeFile,
} from "@/lib/account/profile";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let storagePath: string | null = null;
  try {
    const formData = await request.formData();
    const file = formData.get("resume");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose a resume file to upload." }, { status: 400 });
    }

    validateResumeFile(file);
    const id = randomUUID();
    const storageKey = path.posix.join(user.id, id);
    storagePath = getSafeResumePath(storageKey);
    await mkdir(RESUME_STORAGE_ROOT, { recursive: true });
    await mkdir(path.dirname(storagePath), { recursive: true });
    await writeFile(storagePath, Buffer.from(await file.arrayBuffer()), { flag: "wx" });

    const resume = await prisma.$transaction(async (tx) => {
      const existingDocumentCount = await tx.candidateDocument.count({ where: { userId: user.id } });
      await tx.resumeDocument.updateMany({
        where: { userId: user.id, isCurrent: true },
        data: { isCurrent: false },
      });
      const resume = await tx.resumeDocument.create({
        data: {
          id,
          userId: user.id,
          storageKey,
          fileName: sanitizeFileName(file.name),
          contentType: file.type,
          sizeBytes: file.size,
          isCurrent: true,
        },
      });
      await tx.candidateDocument.create({
        data: {
          userId: user.id,
          resumeDocumentId: resume.id,
          fileName: resume.fileName,
          storageKey: resume.storageKey,
          documentType: resume.contentType,
          version: existingDocumentCount + 1,
          extractionStatus: "PENDING",
        },
      });
      return resume;
    });

    return NextResponse.json({
      resume: {
        id: resume.id,
        fileName: resume.fileName,
        contentType: resume.contentType,
        sizeBytes: resume.sizeBytes,
        uploadedAt: resume.uploadedAt,
        isCurrent: resume.isCurrent,
      },
    });
  } catch (error) {
    if (storagePath) await unlink(storagePath).catch(() => undefined);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not upload this resume." },
      { status: 400 }
    );
  }
}
