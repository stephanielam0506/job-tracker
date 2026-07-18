import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const syncState = await prisma.syncState.findUnique({
    where: { userId: session.user.id },
  });

  if (!syncState) {
    return NextResponse.json({
      status: "idle",
      phase: null,
      fetched: 0,
      total: 0,
      lastSyncedAt: null,
      lastError: null,
    });
  }

  return NextResponse.json({
    status: syncState.status,
    phase: syncState.progressPhase,
    fetched: syncState.progressFetched,
    total: syncState.progressTotal,
    lastSyncedAt: syncState.lastSyncedAt,
    lastError: syncState.lastError,
  });
}
