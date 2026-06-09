import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{slug: string}> }
) {
  const { slug } = await params;
  const device = await prisma.device.findUnique({
    where: { slug: slug },
    select: { id: true, pendingCommand: true, commandVersion: true },
  });

  if (!device) {
    return NextResponse.json({ error: "Device not found" }, { status: 404 });
  }

  const command = device.pendingCommand;

  // Update lastSeenAt and clear delivered command in one write
  await prisma.device.update({
    where: { id: device.id },
    data: {
      lastSeenAt: new Date(),
      pendingCommand: null,
    },
  });

  return NextResponse.json({
    ok: true,
    command: command ?? null,
    commandVersion: device.commandVersion,
  });
}