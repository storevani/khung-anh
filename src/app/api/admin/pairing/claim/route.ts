import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { isValidImageFit, parseIntervalSeconds } from "@/lib/device";
import { normalizePairingCode, isValidPairingCode } from "@/lib/pairing";
import { generateSlug, slugify } from "@/lib/utils";

const VALID_MODES = ["sequential", "random"];
const VALID_POSITIONS = ["top-right", "top-left", "bottom-right", "bottom-left"];

export async function POST(req: NextRequest) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const code = normalizePairingCode(body.code);
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const albumId = typeof body.albumId === "string" && body.albumId ? body.albumId : null;
  const intervalSeconds = parseIntervalSeconds(body.intervalSeconds, 10);
  const mode = body.mode || "sequential";
  const imageFit = body.imageFit || "blur-background";
  const widgetPosition = body.widgetPosition || "top-right";

  if (!isValidPairingCode(code)) return NextResponse.json({ error: "Mã pairing không hợp lệ" }, { status: 400 });
  if (!name) return NextResponse.json({ error: "Tên thiết bị là bắt buộc" }, { status: 400 });
  if (intervalSeconds === null) return NextResponse.json({ error: "Interval không hợp lệ" }, { status: 400 });
  if (!VALID_MODES.includes(mode)) return NextResponse.json({ error: "Mode không hợp lệ" }, { status: 400 });
  if (!isValidImageFit(imageFit)) return NextResponse.json({ error: "Image fit không hợp lệ" }, { status: 400 });
  if (!VALID_POSITIONS.includes(widgetPosition)) return NextResponse.json({ error: "Vị trí widget không hợp lệ" }, { status: 400 });
  if (albumId && !(await prisma.album.findUnique({ where: { id: albumId } }))) {
    return NextResponse.json({ error: "Album không tồn tại" }, { status: 400 });
  }

  const pendingSession = await prisma.pairingSession.findUnique({ where: { code } });
  if (!pendingSession || pendingSession.status !== "PENDING") {
    return NextResponse.json({ error: "Mã pairing không tồn tại hoặc đã được sử dụng" }, { status: 409 });
  }
  if (pendingSession.expiresAt.getTime() <= Date.now()) {
    await prisma.pairingSession.update({ where: { id: pendingSession.id }, data: { status: "EXPIRED" } });
    return NextResponse.json({ error: "Mã pairing đã hết hạn" }, { status: 410 });
  }

  const baseSlug = slugify(name) || `device-${generateSlug(6).toLowerCase()}`;
  let slug = baseSlug;
  for (let attempt = 0; await prisma.device.findUnique({ where: { slug } }); attempt++) {
    slug = `${baseSlug}-${generateSlug(4).toLowerCase()}`;
    if (attempt >= 4) return NextResponse.json({ error: "Không thể tạo slug thiết bị" }, { status: 500 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const session = await tx.pairingSession.findUnique({ where: { code } });
      if (!session || session.status !== "PENDING") throw new Error("PAIRING_UNAVAILABLE");
      if (session.expiresAt.getTime() <= Date.now()) throw new Error("PAIRING_EXPIRED");
      const reserved = await tx.pairingSession.updateMany({
        where: { id: session.id, status: "PENDING", expiresAt: { gt: new Date() } },
        data: { status: "CLAIMED" },
      });
      if (reserved.count !== 1) throw new Error("PAIRING_UNAVAILABLE");

      const device = await tx.device.create({
        data: {
          name,
          slug,
          albumId,
          intervalSeconds,
          mode,
          imageFit,
          showClock: body.showClock !== false,
          showCalendar: body.showCalendar === true,
          widgetPosition,
        },
        include: { album: true },
      });
      await tx.pairingSession.update({
        where: { id: session.id },
        data: { deviceId: device.id },
      });
      return device;
    });

    return NextResponse.json({ device: result, playerUrl: `/play/${result.slug}` }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "PAIRING_EXPIRED") return NextResponse.json({ error: "Mã pairing đã hết hạn" }, { status: 410 });
    if (message === "PAIRING_UNAVAILABLE") return NextResponse.json({ error: "Mã pairing không tồn tại hoặc đã được sử dụng" }, { status: 409 });
    throw error;
  }
}
