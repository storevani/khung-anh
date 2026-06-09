import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";

const VALID_COMMANDS = ["next", "prev", "pause", "resume", "reload", "clear_cache"] as const;
type Command = (typeof VALID_COMMANDS)[number];

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{id: string}> }
) {
  const { id } = await params;
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const action = body.action as string;

  if (!VALID_COMMANDS.includes(action as Command)) {
    return NextResponse.json(
      { error: `Invalid command. Valid: ${VALID_COMMANDS.join(", ")}` },
      { status: 400 }
    );
  }

  const device = await prisma.device.findUnique({ where: { id: id }, select: { id: true } });
  if (!device) {
    return NextResponse.json({ error: "Device not found" }, { status: 404 });
  }

  await prisma.device.update({
    where: { id: id },
    data: {
      pendingCommand: action,
      commandVersion: { increment: 1 },
    },
  });

  return NextResponse.json({ success: true, command: action });
}
