import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const photoIds: string[] = Array.isArray(body.photoIds)
    ? body.photoIds.filter((photoId: unknown): photoId is string => typeof photoId === "string")
    : [];

  if (photoIds.length === 0) {
    return NextResponse.json({ error: "photoIds is required" }, { status: 400 });
  }

  const uniqueIds = new Set(photoIds);
  if (uniqueIds.size !== photoIds.length) {
    return NextResponse.json({ error: "Duplicate photo id" }, { status: 400 });
  }

  const existing = await prisma.photo.findMany({
    where: { albumId: id },
    select: { id: true },
  });
  const existingIds = new Set(existing.map((photo) => photo.id));

  if (existing.length !== photoIds.length || photoIds.some((photoId) => !existingIds.has(photoId))) {
    return NextResponse.json({ error: "Photo list does not match album" }, { status: 400 });
  }

  await prisma.$transaction(
    photoIds.map((photoId, index) =>
      prisma.photo.update({
        where: { id: photoId },
        data: { sortOrder: index },
      })
    )
  );

  return NextResponse.json({ success: true });
}
