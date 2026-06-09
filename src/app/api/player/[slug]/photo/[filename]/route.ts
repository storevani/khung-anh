import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { readFile } from "fs/promises";
import { resolveOriginalPath } from "@/lib/photos";
import { getEffectivePlaybackForSlug } from "@/lib/playback";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{slug: string; filename: string}> }
) {
  const { slug, filename } = await params;
  const playback = await getEffectivePlaybackForSlug(slug);

  if (!playback?.albumId || playback.state !== "play") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const photo = await prisma.photo.findFirst({
    where: {
      albumId: playback.albumId,
      filename: filename,
    },
  });

  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  const filePath = resolveOriginalPath(photo);

  try {
    const data = await readFile(filePath);
    return new NextResponse(data, {
      headers: {
        "Content-Type": photo.mimeType,
        "Cache-Control": "public, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
