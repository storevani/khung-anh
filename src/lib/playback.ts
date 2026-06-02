import { prisma } from "@/lib/db";
import { findMatchingSchedule } from "@/lib/schedule";

export async function getEffectivePlaybackForSlug(slug: string) {
  const device = await prisma.device.findUnique({
    where: { slug },
    include: {
      schedules: {
        where: { enabled: true },
        orderBy: [{ startTime: "asc" }, { createdAt: "asc" }],
      },
    },
  });

  if (!device) return null;

  const schedule = device.scheduleEnabled
    ? findMatchingSchedule(device.schedules)
    : null;

  if (schedule?.action === "SLEEP") {
    return { device, state: "sleep" as const, albumId: null, schedule };
  }

  return {
    device,
    state: "play" as const,
    albumId: schedule?.action === "PLAY_ALBUM" ? schedule.albumId : device.albumId,
    schedule,
  };
}
