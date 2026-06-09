import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { hasScheduleOverlap, validateScheduleInput } from "@/lib/schedule";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const schedules = await prisma.schedule.findMany({
    where: { deviceId: id },
    include: { album: true },
    orderBy: [{ startTime: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json(schedules);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const device = await prisma.device.findUnique({ where: { id: id } });
  if (!device) {
    return NextResponse.json({ error: "Device not found" }, { status: 404 });
  }

  const input = validateScheduleInput(await req.json());
  if (typeof input === "string") {
    return NextResponse.json({ error: input }, { status: 400 });
  }

  if (input.albumId && !(await prisma.album.findUnique({ where: { id: input.albumId } }))) {
    return NextResponse.json({ error: "Album not found" }, { status: 400 });
  }

  const existing = await prisma.schedule.findMany({
    where: { deviceId: id, enabled: true },
  });
  const daysOfWeek = JSON.stringify(input.daysOfWeek);
  if (input.enabled && hasScheduleOverlap(existing, { id: "", ...input, daysOfWeek })) {
    return NextResponse.json({ error: "Schedule overlaps an existing enabled schedule" }, { status: 409 });
  }

  const schedule = await prisma.schedule.create({
    data: { ...input, daysOfWeek, deviceId: id },
    include: { album: true },
  });
  return NextResponse.json(schedule, { status: 201 });
}
