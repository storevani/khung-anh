import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Pairing id is required" }, { status: 400 });
  }

  const session = await prisma.pairingSession.findUnique({
    where: { id },
    include: { device: { select: { slug: true } } },
  });
  if (!session) {
    return NextResponse.json({ error: "Pairing session not found" }, { status: 404 });
  }

  if (session.status === "PENDING" && session.expiresAt.getTime() <= Date.now()) {
    await prisma.pairingSession.update({
      where: { id: session.id },
      data: { status: "EXPIRED" },
    });
    return NextResponse.json({ status: "EXPIRED", expiresAt: session.expiresAt });
  }

  return NextResponse.json({
    status: session.status,
    expiresAt: session.expiresAt,
    deviceSlug: session.status === "CLAIMED" ? session.device?.slug || null : undefined,
  });
}
