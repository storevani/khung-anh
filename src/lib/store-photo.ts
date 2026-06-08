import path from "path";
import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import { prisma } from "@/lib/db";
import {
  getOriginalRelativePath,
  getThumbnailRelativePath,
  resolveRelativePhotoPath,
} from "@/lib/photos";
import { isHeicExtension } from "@/lib/validate";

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
const HEIC_MIME_TYPES = [
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
];

type ProcessImageInput = {
  albumId: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  sortOrder: number;
  sourceProvider?: string;
  sourceId?: string;
};

type HeicConvert = (input: {
  buffer: Buffer;
  format: "JPEG";
  quality: number;
}) => Promise<Buffer | ArrayBuffer | Uint8Array>;

function isHeicInput(originalName: string, mimeType: string): boolean {
  const normalizedMimeType = mimeType.toLowerCase();
  return HEIC_MIME_TYPES.includes(normalizedMimeType) ||
    (normalizedMimeType === "application/octet-stream" && isHeicExtension(originalName)) ||
    isHeicExtension(originalName);
}

async function convertHeicToJpeg(buffer: Buffer): Promise<Buffer> {
  const sharp = (await import("sharp")).default;
  try {
    return await sharp(buffer).rotate().jpeg({ quality: 92 }).toBuffer();
  } catch {
    const requireRuntime = eval("require") as (name: string) => HeicConvert | { default: HeicConvert };
    const mod = requireRuntime("heic-convert");
    const convert = (typeof mod === "function" ? mod : mod.default) as HeicConvert;
    const output = await convert({
      buffer,
      format: "JPEG",
      quality: 0.92,
    });
    return Buffer.isBuffer(output) ? output : Buffer.from(new Uint8Array(output));
  }
}

export async function processImageBufferToAlbum({
  albumId,
  originalName,
  mimeType,
  buffer,
  sortOrder,
}: ProcessImageInput) {
  const sharp = (await import("sharp")).default;
  const inputBuffer = isHeicInput(originalName, mimeType)
    ? await convertHeicToJpeg(buffer)
    : buffer;

  let normalized;
  try {
    normalized = await sharp(inputBuffer).rotate().toBuffer({ resolveWithObject: true });
  } catch {
    throw new Error("Invalid or unsupported image");
  }

  const normalizedBuffer = normalized.data;
  const format = normalized.info.format;
  if (!ALLOWED_FORMATS.includes(format)) {
    throw new Error("Invalid or unsupported image format");
  }
  const ext = EXTENSIONS[format] || "jpg";
  const filename = `${Date.now()}-${sortOrder}-${randomUUID().slice(0, 8)}.${ext}`;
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
        mimeType: MIME_TYPES[format] || mimeType,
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

export async function storePhoto({
  sourceMimeType,
  ...input
}: Omit<ProcessImageInput, "mimeType"> & { sourceMimeType: string }) {
  return processImageBufferToAlbum({
    ...input,
    mimeType: sourceMimeType,
  });
}
