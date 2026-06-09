import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { isValidSlug } from "@/lib/utils";
import { isValidImageFit } from "@/lib/device";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const device = await prisma.device.findUnique({
    where: { id: id },
    include: { album: true },
  });

  if (!device) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(device);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const {
    name,
    slug,
    albumId,
    intervalSeconds,
    mode,
    showClock,
    showCalendar,
    widgetPosition,
    imageFit,
    scheduleEnabled,
  } = body;

  const data: Record<string, unknown> = {};

  if (name !== undefined) data.name = name.trim();
  if (albumId !== undefined) data.albumId = albumId || null;
  if (intervalSeconds !== undefined) data.intervalSeconds = parseInt(intervalSeconds, 10);
  if (mode !== undefined) data.mode = mode;
  if (showClock !== undefined) data.showClock = showClock;
  if (showCalendar !== undefined) data.showCalendar = showCalendar;
  if (widgetPosition !== undefined) data.widgetPosition = widgetPosition;
  if (imageFit !== undefined) {
    if (!isValidImageFit(imageFit)) {
      return NextResponse.json({ error: "Invalid imageFit" }, { status: 400 });
    }
    data.imageFit = imageFit;
  }
  if (scheduleEnabled !== undefined) data.scheduleEnabled = Boolean(scheduleEnabled);

  if (slug !== undefined && typeof slug === "string" && slug.trim().length > 0) {
    const newSlug = slug.trim().toLowerCase();
    if (!isValidSlug(newSlug)) {
      return NextResponse.json(
        { error: "Slug không hợp lệ. Chỉ dùng chữ thường, số và dấu gạch ngang (2-60 ký tự)." },
        { status: 400 }
      );
    }
    const existing = await prisma.device.findUnique({ where: { slug: newSlug } });
    if (existing && existing.id !== id) {
      return NextResponse.json(
        { error: `Slug "${newSlug}" đã tồn tại.` },
        { status: 409 }
      );
    }
    data.slug = newSlug;
  }

  const device = await prisma.device.update({
    where: { id: id },
    data,
    include: { album: true },
  });

  return NextResponse.json(device);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.device.delete({ where: { id: id } });

  return NextResponse.json({ success: true });
}
