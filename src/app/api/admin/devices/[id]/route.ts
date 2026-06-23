import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { isValidSlug } from "@/lib/utils";
import {
  isValidDeviceMode,
  isValidImageFit,
  isValidWidgetPosition,
  parseIntervalSeconds,
} from "@/lib/device";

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

  if (name !== undefined) {
    if (typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }
    data.name = name.trim();
  }
  if (albumId !== undefined) {
    const normalizedAlbumId = typeof albumId === "string" && albumId.trim().length > 0 ? albumId.trim() : null;
    if (normalizedAlbumId && !(await prisma.album.findUnique({ where: { id: normalizedAlbumId } }))) {
      return NextResponse.json({ error: "Album not found" }, { status: 400 });
    }
    data.albumId = normalizedAlbumId;
  }
  if (intervalSeconds !== undefined) {
    const parsedIntervalSeconds = parseIntervalSeconds(intervalSeconds, undefined);
    if (parsedIntervalSeconds === null) {
      return NextResponse.json({ error: "intervalSeconds must be between 5 and 3600" }, { status: 400 });
    }
    data.intervalSeconds = parsedIntervalSeconds;
  }
  if (mode !== undefined) {
    if (!isValidDeviceMode(mode)) {
      return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
    }
    data.mode = mode;
  }
  if (showClock !== undefined) {
    if (typeof showClock !== "boolean") {
      return NextResponse.json({ error: "showClock must be boolean" }, { status: 400 });
    }
    data.showClock = showClock;
  }
  if (showCalendar !== undefined) {
    if (typeof showCalendar !== "boolean") {
      return NextResponse.json({ error: "showCalendar must be boolean" }, { status: 400 });
    }
    data.showCalendar = showCalendar;
  }
  if (widgetPosition !== undefined) {
    if (!isValidWidgetPosition(widgetPosition)) {
      return NextResponse.json({ error: "Invalid widgetPosition" }, { status: 400 });
    }
    data.widgetPosition = widgetPosition;
  }
  if (imageFit !== undefined) {
    if (!isValidImageFit(imageFit)) {
      return NextResponse.json({ error: "Invalid imageFit" }, { status: 400 });
    }
    data.imageFit = imageFit;
  }
  if (scheduleEnabled !== undefined) {
    if (typeof scheduleEnabled !== "boolean") {
      return NextResponse.json({ error: "scheduleEnabled must be boolean" }, { status: 400 });
    }
    data.scheduleEnabled = scheduleEnabled;
  }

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
