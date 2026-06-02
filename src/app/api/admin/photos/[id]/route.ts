import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { unlink } from "fs/promises";
import path from "path";
import { getPhotosDir } from "@/lib/utils";

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const photo = await prisma.photo.findUnique({ where: { id: params.id } });
  if (!photo) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const PHOTOS_DIR = getPhotosDir();
  const filePath = path.join(PHOTOS_DIR, photo.albumId, photo.filename);
  try {
    await unlink(filePath);
  } catch {
    // file might already be deleted
  }

  await prisma.photo.delete({ where: { id: params.id } });

  return NextResponse.json({ success: true });
}