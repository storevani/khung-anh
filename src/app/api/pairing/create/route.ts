import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { generatePairingCode, PAIRING_TTL_MS } from "@/lib/pairing";

export async function POST() {
  const expiresAt = new Date(Date.now() + PAIRING_TTL_MS);

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const session = await prisma.pairingSession.create({
        data: { code: generatePairingCode(), expiresAt },
        select: { id: true, code: true, expiresAt: true },
      });
      return NextResponse.json(session, { status: 201 });
    } catch {
      // Retry the unlikely case of a unique code collision.
    }
  }

  return NextResponse.json({ error: "Could not create pairing code" }, { status: 500 });
}
