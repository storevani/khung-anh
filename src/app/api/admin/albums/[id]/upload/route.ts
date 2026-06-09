import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { isAllowedImageType, getMaxUploadBytes, isBlockedFileType } from "@/lib/validate";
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

  const formData = await req.formData();
  const files = formData.getAll("files") as File[];

  if (!files || files.length === 0) {
    return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
  }

  const maxBytes = getMaxUploadBytes();
  const existingCount = await prisma.photo.count({
    where: { albumId: id },
  });

  let sortOrder = existingCount;
  const uploaded = [];

  for (const file of files) {
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File ${file.name} exceeds max size of ${process.env.MAX_UPLOAD_MB || 20}MB` },
        { status: 400 }
      );
    }

    if (isBlockedFileType(file.name)) {
      return NextResponse.json(
        { error: `File type not allowed: ${file.name}` },
        { status: 400 }
      );
    }

    if (!isAllowedImageType(file.name, file.type)) {
      return NextResponse.json(
        { error: `Invalid file type: ${file.name}. Only jpg, jpeg, png, webp, heic, heif allowed.` },
        { status: 400 }
      );
    }

    try {
      const photo = await storePhoto({
        albumId: id,
        originalName: file.name,
        sourceMimeType: file.type || "image/jpeg",
        buffer: Buffer.from(await file.arrayBuffer()),
        sortOrder,
      });
      uploaded.push(photo);
      sortOrder++;
    } catch {
      return NextResponse.json(
        { error: `Invalid or unsupported image: ${file.name}` },
        { status: 400 }
      );
    }

  }

  return NextResponse.json({ uploaded }, { status: 201 });
}
