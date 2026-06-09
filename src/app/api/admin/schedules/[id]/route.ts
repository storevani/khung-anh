import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { hasScheduleOverlap, validateScheduleInput } from "@/lib/schedule";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const current = await prisma.schedule.findUnique({ where: { id: id } });
  if (!current) {
    return NextResponse.json({ error: "Schedule not found" }, { status: 404 });
  }

  const input = validateScheduleInput(await req.json());
  if (typeof input === "string") {
    return NextResponse.json({ error: input }, { status: 400 });
  }

  if (input.albumId && !(await prisma.album.findUnique({ where: { id: input.albumId } }))) {
    return NextResponse.json({ error: "Album not found" }, { status: 400 });
  }

  const existing = await prisma.schedule.findMany({
    where: { deviceId: current.deviceId, enabled: true },
  });
  const daysOfWeek = JSON.stringify(input.daysOfWeek);
  if (input.enabled && hasScheduleOverlap(existing, { id: current.id, ...input, daysOfWeek }, current.id)) {
    return NextResponse.json({ error: "Schedule overlaps an existing enabled schedule" }, { status: 409 });
  }

  const schedule = await prisma.schedule.update({
    where: { id: id },
    data: { ...input, daysOfWeek },
    include: { album: true },
  });
  return NextResponse.json(schedule);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.schedule.delete({ where: { id: id } });
  return NextResponse.json({ success: true });
}
