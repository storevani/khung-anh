import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { rm } from "fs/promises";
import { resolveRelativePhotoPath } from "@/lib/photos";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const album = await prisma.album.findUnique({
    where: { id: id },
    include: {
      photos: { orderBy: { sortOrder: "asc" } },
      _count: { select: { photos: true } },
    },
  });

  if (!album) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({
    ...album,
    photos: album.photos.map((photo) => ({
      ...photo,
      url: `/api/admin/albums/${id}/photo/${photo.filename}`,
      thumbnailUrl: photo.thumbnailPath
        ? `/api/admin/photos/${photo.id}/thumbnail`
        : null,
    })),
  });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { name } = body;

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const album = await prisma.album.update({
    where: { id: id },
    data: { name: name.trim() },
  });

  return NextResponse.json(album);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.album.delete({
    where: { id: id },
  });
  try {
    await rm(resolveRelativePhotoPath(id), { recursive: true, force: true });
  } catch {
    // Keep the DB deletion successful if the filesystem was already cleaned up or is read-only.
  }

  return NextResponse.json({ success: true });
}
