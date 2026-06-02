import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const device = await prisma.device.findUnique({
    where: { id: params.id },
    include: { album: true },
  });

  if (!device) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(device);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const {
    name,
    albumId,
    intervalSeconds,
    mode,
    showClock,
    showCalendar,
    widgetPosition,
  } = body;

  const data: Record<string, unknown> = {};

  if (name !== undefined) data.name = name.trim();
  if (albumId !== undefined) data.albumId = albumId || null;
  if (intervalSeconds !== undefined) data.intervalSeconds = parseInt(intervalSeconds, 10);
  if (mode !== undefined) data.mode = mode;
  if (showClock !== undefined) data.showClock = showClock;
  if (showCalendar !== undefined) data.showCalendar = showCalendar;
  if (widgetPosition !== undefined) data.widgetPosition = widgetPosition;

  const device = await prisma.device.update({
    where: { id: params.id },
    data,
    include: { album: true },
  });

  return NextResponse.json(device);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!isAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.device.delete({ where: { id: params.id } });

  return NextResponse.json({ success: true });
}