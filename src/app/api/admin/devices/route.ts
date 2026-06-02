import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { generateSlug } from "@/lib/utils";

export async function GET() {
  if (!isAuthenticated()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const devices = await prisma.device.findMany({
    include: { album: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(devices);
}

export async function POST(req: NextRequest) {
  if (!isAuthenticated()) {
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
  } = body;

  if (!name || typeof name !== "string" || name.trim().length === 0) {
    return NextResponse.json({ error: "Name is required" }, { status: 400 });
  }

  const slug = generateSlug(12);

  const device = await prisma.device.create({
    data: {
      name: name.trim(),
      slug,
      albumId: albumId || null,
      intervalSeconds: parseInt(intervalSeconds, 10) || 10,
      mode,
      showClock,
      showCalendar,
      widgetPosition,
    },
    include: { album: true },
  });

  return NextResponse.json(device, { status: 201 });
}