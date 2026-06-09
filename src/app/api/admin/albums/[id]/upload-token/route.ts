import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import crypto from "crypto";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const tokens = await prisma.uploadToken.findMany({
    where: { albumId: id, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(tokens);
}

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

  const body = await req.json().catch(() => ({}));
  const ttlHours = Math.max(1, Math.min(24, Number(body.ttlHours) || 4));
  const maxUploads = Math.max(1, Math.min(200, Number(body.maxUploads) || 50));
  const label = typeof body.label === "string" ? body.label.slice(0, 100).trim() : "";

  const token = crypto.randomBytes(24).toString("hex");
  const expiresAt = new Date(Date.now() + ttlHours * 3600 * 1000);

  const uploadToken = await prisma.uploadToken.create({
    data: { token, albumId: id, expiresAt, maxUploads, label },
  });

  return NextResponse.json(uploadToken, { status: 201 });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const tokenId = typeof body.tokenId === "string" ? body.tokenId : null;
  if (!tokenId) {
    return NextResponse.json({ error: "tokenId required" }, { status: 400 });
  }

  await prisma.uploadToken.deleteMany({
    where: { id: tokenId, albumId: id },
  });

  return NextResponse.json({ success: true });
}
