import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { readFile } from "fs/promises";
import { isAuthenticated } from "@/lib/auth";
import { resolveOriginalPath } from "@/lib/photos";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{id: string; filename: string}> }
) {
  const { id, filename } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const photo = await prisma.photo.findFirst({
    where: {
      albumId: id,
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
