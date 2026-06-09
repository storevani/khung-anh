import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { fetchPublicImage } from "@/lib/ssrf";
import { storePhoto } from "@/lib/store-photo";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const album = await prisma.album.findUnique({ where: { id: id } });
  if (!album) {
    return NextResponse.json({ error: "Album not found" }, { status: 404 });
  }

  const body: { urls?: unknown } = await req.json();
  const urls = Array.isArray(body.urls)
    ? body.urls.filter((url: unknown): url is string => typeof url === "string" && url.trim().length > 0)
    : [];
  if (urls.length === 0) {
    return NextResponse.json({ error: "Nhập ít nhất một URL" }, { status: 400 });
  }
  if (urls.length > 20) {
    return NextResponse.json({ error: "Tối đa 20 URL mỗi lần import" }, { status: 400 });
  }

  let sortOrder = await prisma.photo.count({ where: { albumId: id } });
  const imported = [];
  const failed: Array<{ url: string; reason: string }> = [];

  for (const value of urls) {
    const url = value.trim();
    try {
      const image = await fetchPublicImage(url);
      const originalName = path.basename(new URL(image.finalUrl).pathname) || `import-${sortOrder}`;
      const photo = await storePhoto({
        albumId: id,
        originalName,
        sourceMimeType: image.contentType,
        buffer: image.buffer,
        sortOrder,
      });
      imported.push({ url, photo });
      sortOrder++;
    } catch (error) {
      failed.push({ url, reason: error instanceof Error ? error.message : "Import thất bại" });
    }
  }

  return NextResponse.json({
    successCount: imported.length,
    failureCount: failed.length,
    imported,
    failed,
  });
}
