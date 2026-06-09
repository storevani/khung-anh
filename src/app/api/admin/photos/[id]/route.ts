import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { unlink } from "fs/promises";
import { resolveOriginalPath, resolveThumbnailPath } from "@/lib/photos";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const photo = await prisma.photo.findUnique({ where: { id: id } });
  if (!photo) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const filePaths = [resolveOriginalPath(photo), resolveThumbnailPath(photo)].filter(
    (filePath): filePath is string => Boolean(filePath)
  );
  for (const filePath of filePaths) {
    try {
      await unlink(filePath);
    } catch {
      // file might already be deleted
    }
  }

  await prisma.photo.delete({ where: { id: id } });

  return NextResponse.json({ success: true });
}
