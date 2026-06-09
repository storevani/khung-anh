import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { processImageBufferToAlbum } from "@/lib/store-photo";
import { isHeicExtension } from "@/lib/validate";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
];

async function getValidToken(token: string) {
  const record = await prisma.uploadToken.findUnique({ where: { token } });
  if (!record) return null;
  if (record.expiresAt < new Date()) return null;
  return record;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{token: string}> }
) {
  const { token } = await params;
  const record = await prisma.uploadToken.findUnique({
    where: { token: token },
    include: { album: { select: { name: true } } },
  });

  if (!record) {
    return NextResponse.json({ error: "Token không hợp lệ" }, { status: 404 });
  }
  if (record.expiresAt < new Date()) {
    return NextResponse.json({ error: "Token đã hết hạn" }, { status: 410 });
  }

  return NextResponse.json({
    albumName: record.album.name,
    label: record.label,
    expiresAt: record.expiresAt.toISOString(),
    remaining: Math.max(0, record.maxUploads - record.usedCount),
    maxUploads: record.maxUploads,
    usedCount: record.usedCount,
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{token: string}> }
) {
  const { token } = await params;
  const record = await getValidToken(token);
  if (!record) {
    return NextResponse.json({ error: "Token không hợp lệ hoặc đã hết hạn" }, { status: 403 });
  }
  if (record.usedCount >= record.maxUploads) {
    return NextResponse.json({ error: "Đã đủ số lượng ảnh cho phép" }, { status: 429 });
  }

  const maxMb = Number(process.env.MAX_UPLOAD_MB) || 20;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Không đọc được form data" }, { status: 400 });
  }

  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "Không có file" }, { status: 400 });
  }

  if (file.size > maxMb * 1024 * 1024) {
    return NextResponse.json({ error: `File quá lớn (tối đa ${maxMb}MB)` }, { status: 413 });
  }

  const mimeType = file.type || "application/octet-stream";
  const isHeic = isHeicExtension(file.name);
  if (
    !ALLOWED_MIME_TYPES.includes(mimeType) &&
    !(mimeType === "application/octet-stream" && isHeic)
  ) {
    return NextResponse.json({ error: `Định dạng không hỗ trợ: ${mimeType}` }, { status: 415 });
  }

  // Atomic increment to claim a slot
  const updated = await prisma.uploadToken.updateMany({
    where: { id: record.id, usedCount: { lt: record.maxUploads } },
    data: { usedCount: { increment: 1 } },
  });

  if (updated.count === 0) {
    return NextResponse.json({ error: "Đã đủ số lượng ảnh cho phép" }, { status: 429 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const photo = await processImageBufferToAlbum({
      albumId: record.albumId,
      originalName: file.name,
      mimeType,
      buffer,
      sortOrder: record.usedCount,
    });
    return NextResponse.json({ success: true, photoId: photo.id }, { status: 201 });
  } catch (err) {
    // Rollback slot
    await prisma.uploadToken.update({
      where: { id: record.id },
      data: { usedCount: { decrement: 1 } },
    }).catch(() => undefined);
    const msg = err instanceof Error ? err.message : "Lỗi xử lý ảnh";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
