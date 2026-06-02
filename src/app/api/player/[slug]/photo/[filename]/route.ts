import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { readFile } from "fs/promises";
import path from "path";
import { getPhotosDir } from "@/lib/utils";

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string; filename: string } }
) {
  const device = await prisma.device.findUnique({
    where: { slug: params.slug },
    select: { albumId: true },
  });

  if (!device || !device.albumId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const photo = await prisma.photo.findFirst({
    where: {
      albumId: device.albumId,
      filename: params.filename,
    },
  });

  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  const PHOTOS_DIR = getPhotosDir();
  const filePath = path.join(PHOTOS_DIR, device.albumId, photo.filename);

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