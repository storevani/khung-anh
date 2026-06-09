import { NextRequest, NextResponse } from "next/server";
import { readFile } from "fs/promises";
import { prisma } from "@/lib/db";
import { resolveOriginalPath, resolveThumbnailPath } from "@/lib/photos";
import { getEffectivePlaybackForSlug } from "@/lib/playback";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{slug: string; id: string}> }
) {
  const { slug, id } = await params;
  const playback = await getEffectivePlaybackForSlug(slug);

  if (!playback?.albumId || playback.state !== "play") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const photo = await prisma.photo.findFirst({
    where: { id: id, albumId: playback.albumId },
  });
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
