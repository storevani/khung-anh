import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  const device = await prisma.device.findUnique({
    where: { slug: params.slug },
    include: {
      album: {
        include: {
          photos: {
            orderBy: { sortOrder: "asc" },
            select: { id: true, filename: true, originalName: true, sortOrder: true },
          },
        },
      },
    },
  });

  if (!device) {
    return NextResponse.json({ error: "Device not found" }, { status: 404 });
  }

  if (!device.album) {
    return NextResponse.json({
      device: {
        id: device.id,
        name: device.name,
        slug: device.slug,
      },
      album: null,
      photos: [],
    });
  }

  return NextResponse.json({
    device: {
      id: device.id,
      name: device.name,
      slug: device.slug,
      intervalSeconds: device.intervalSeconds,
      mode: device.mode,
      showClock: device.showClock,
      showCalendar: device.showCalendar,
      widgetPosition: device.widgetPosition,
    },
    album: {
      id: device.album.id,
      name: device.album.name,
    },
    photos: device.album.photos.map((p) => ({
      id: p.id,
      filename: p.filename,
      url: `/api/player/${params.slug}/photo/${p.filename}`,
    })),
  });
}