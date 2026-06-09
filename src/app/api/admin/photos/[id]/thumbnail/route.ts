import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { resolveOriginalPath, resolveThumbnailPath } from "@/lib/photos";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const photo = await prisma.photo.findUnique({ where: { id: id } });
  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  const thumbnailPath = resolveThumbnailPath(photo);
  const originalPath = resolveOriginalPath(photo);

  for (const candidate of [
    thumbnailPath && { path: thumbnailPath, mimeType: "image/webp" },
    { path: originalPath, mimeType: photo.mimeType },
  ]) {
    if (!candidate) continue;
    try {
      const data = await readFile(candidate.path);
      return new NextResponse(data, {
        headers: {
          "Content-Type": candidate.mimeType,
          "Cache-Control": "public, max-age=3600",
        },
      });
    } catch {
      // Fall back to the original image when a thumbnail is missing on disk.
    }
  }

  return NextResponse.json({ error: "File not found" }, { status: 404 });
}
