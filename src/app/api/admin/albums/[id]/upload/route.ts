import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { isAllowedImageType, getMaxUploadBytes, isBlockedFileType } from "@/lib/validate";
import { getPhotosDir } from "@/lib/utils";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

const PHOTOS_DIR = getPhotosDir();

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const album = await prisma.album.findUnique({ where: { id: params.id } });
  if (!album) {
    return NextResponse.json({ error: "Album not found" }, { status: 404 });
  }

  const formData = await req.formData();
  const files = formData.getAll("files") as File[];

  if (!files || files.length === 0) {
    return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
  }

  const maxBytes = getMaxUploadBytes();
  const albumDir = path.join(PHOTOS_DIR, params.id);
  await mkdir(albumDir, { recursive: true });

  const existingCount = await prisma.photo.count({
    where: { albumId: params.id },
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
        { error: `Invalid file type: ${file.name}. Only jpg, jpeg, png, webp allowed.` },
        { status: 400 }
      );
    }

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filename = `${Date.now()}-${sortOrder}.${ext}`;
    const filePath = path.join(albumDir, filename);

    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(filePath, buffer);

    let width: number | null = null;
    let height: number | null = null;

    try {
      const sharp = (await import("sharp")).default;
      const metadata = await sharp(buffer).metadata();
      width = metadata.width || null;
      height = metadata.height || null;
    } catch {
      // ignore metadata errors
    }

    const photo = await prisma.photo.create({
      data: {
        albumId: params.id,
        filename,
        originalName: file.name,
        mimeType: file.type || "image/jpeg",
        size: file.size,
        width,
        height,
        sortOrder,
      },
    });

    uploaded.push(photo);
    sortOrder++;
  }

  return NextResponse.json({ uploaded }, { status: 201 });
}