import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { slugify, isValidSlug } from "@/lib/utils";
import {
  isValidDeviceMode,
  isValidImageFit,
  isValidWidgetPosition,
  parseIntervalSeconds,
} from "@/lib/device";

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const devices = await prisma.device.findMany({
    include: { album: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(devices);
}

export async function POST(req: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const {
    name,
    albumId,
    intervalSeconds = 10,
    mode = "sequential",
    showClock = true,
    showCalendar = false,
    widgetPosition = "top-right",
    imageFit = "blur-background",
    scheduleEnabled = false,
  } = body;

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  if (!isValidImageFit(imageFit)) {
    return NextResponse.json({ error: "Invalid imageFit" }, { status: 400 });
  }
  if (!isValidDeviceMode(mode)) {
    return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
  }
  if (!isValidWidgetPosition(widgetPosition)) {
    return NextResponse.json({ error: "Invalid widgetPosition" }, { status: 400 });
  }
  if (typeof showClock !== "boolean" || typeof showCalendar !== "boolean" || typeof scheduleEnabled !== "boolean") {
    return NextResponse.json({ error: "Display flags must be boolean" }, { status: 400 });
  }
  const parsedIntervalSeconds = parseIntervalSeconds(intervalSeconds);
  if (parsedIntervalSeconds === null) {
    return NextResponse.json({ error: "intervalSeconds must be between 5 and 3600" }, { status: 400 });
  }

  const normalizedAlbumId = typeof albumId === "string" && albumId.trim().length > 0 ? albumId.trim() : null;
  if (normalizedAlbumId && !(await prisma.album.findUnique({ where: { id: normalizedAlbumId } }))) {
    return NextResponse.json({ error: "Album not found" }, { status: 400 });
  }

  // Use custom slug if provided, otherwise generate from name
  let slug: string;
  if (body.slug && typeof body.slug === "string" && body.slug.trim().length > 0) {
    slug = body.slug.trim().toLowerCase();
  } else {
    slug = slugify(name);
  }

  if (!slug || !isValidSlug(slug)) {
    return NextResponse.json(
      { error: "Slug không hợp lệ. Chỉ dùng chữ thường, số và dấu gạch ngang (2-60 ký tự)." },
      { status: 400 }
    );
  }

  // Check slug uniqueness
  const existing = await prisma.device.findUnique({ where: { slug } });
  if (existing) {
    return NextResponse.json(
      { error: `Slug "${slug}" đã tồn tại. Vui lòng chọn slug khác.` },
      { status: 409 }
    );
  }

  const device = await prisma.device.create({
    data: {
      name: name.trim(),
      slug,
      albumId: normalizedAlbumId,
      intervalSeconds: parsedIntervalSeconds,
      mode,
      showClock,
      showCalendar,
      widgetPosition,
      imageFit,
      scheduleEnabled,
    },
    include: { album: true },
  });

  return NextResponse.json(device, { status: 201 });
}
