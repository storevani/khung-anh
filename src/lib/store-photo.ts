import path from "path";
import { mkdir, unlink, writeFile } from "fs/promises";
import { prisma } from "@/lib/db";
import {
  getOriginalRelativePath,
  getThumbnailRelativePath,
  resolveRelativePhotoPath,
} from "@/lib/photos";

const MIME_TYPES: Record<string, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const EXTENSIONS: Record<string, string> = {
  jpeg: "jpg",
  png: "png",
  webp: "webp",
};
const ALLOWED_FORMATS = ["jpeg", "png", "webp"];

export async function storePhoto({
  albumId,
  originalName,
  sourceMimeType,
  buffer,
  sortOrder,
}: {
  albumId: string;
  originalName: string;
  sourceMimeType: string;
  buffer: Buffer;
  sortOrder: number;
}) {
  const sharp = (await import("sharp")).default;
  let normalized;
  try {
    normalized = await sharp(buffer).rotate().toBuffer({ resolveWithObject: true });
  } catch {
    throw new Error("Invalid or unsupported image");
  }

  const normalizedBuffer = normalized.data;
  const format = normalized.info.format;
  if (!ALLOWED_FORMATS.includes(format)) {
    throw new Error("Invalid or unsupported image format");
  }
  const ext = EXTENSIONS[format] || "jpg";
  const filename = `${Date.now()}-${sortOrder}.${ext}`;
  const filePath = getOriginalRelativePath(albumId, filename);
  const thumbnailPath = getThumbnailRelativePath(albumId, filename);
  const originalOutputPath = resolveRelativePhotoPath(filePath);
  const thumbnailOutputPath = resolveRelativePhotoPath(thumbnailPath);

  try {
    await mkdir(path.dirname(originalOutputPath), { recursive: true });
    await mkdir(path.dirname(thumbnailOutputPath), { recursive: true });
    await writeFile(originalOutputPath, normalizedBuffer);
    await sharp(normalizedBuffer)
      .resize({ width: 400, height: 400, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(thumbnailOutputPath);

    return await prisma.photo.create({
      data: {
        albumId,
        filename,
        filePath,
        thumbnailPath,
        originalName,
        mimeType: MIME_TYPES[format] || sourceMimeType,
        size: normalizedBuffer.length,
        width: normalized.info.width,
        height: normalized.info.height,
        sortOrder,
      },
    });
  } catch (error) {
    await Promise.all([
      unlink(originalOutputPath).catch(() => undefined),
      unlink(thumbnailOutputPath).catch(() => undefined),
    ]);
    throw error;
  }
}
