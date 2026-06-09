import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getEffectivePlaybackForSlug } from "@/lib/playback";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{slug: string}> }
) {
  const { slug } = await params;
  const playback = await getEffectivePlaybackForSlug(slug);
  if (!playback) {
    return NextResponse.json({ error: "Device not found" }, { status: 404 });
  }

  const { device, state, albumId, schedule } = playback;
  const album = albumId
    ? await prisma.album.findUnique({
        where: { id: albumId },
        include: {
          photos: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              filename: true,
              originalName: true,
              thumbnailPath: true,
              sortOrder: true,
            },
          },
        },
      })
    : null;

  return NextResponse.json({
    state,
    activeSchedule: schedule
      ? { id: schedule.id, name: schedule.name, action: schedule.action }
      : null,
    device: {
      id: device.id,
      name: device.name,
      slug: device.slug,
      intervalSeconds: device.intervalSeconds,
      mode: device.mode,
      showClock: device.showClock,
      showCalendar: device.showCalendar,
      widgetPosition: device.widgetPosition,
      imageFit: device.imageFit,
      scheduleEnabled: device.scheduleEnabled,
    },
    album: album ? { id: album.id, name: album.name } : null,
    photos: album
      ? album.photos.map((photo) => ({
          id: photo.id,
          filename: photo.filename,
          url: `/api/player/${slug}/photo/${photo.filename}`,
          thumbnailUrl: photo.thumbnailPath
            ? `/api/player/${slug}/thumbnail/${photo.id}`
            : null,
        }))
      : [],
  });
}
