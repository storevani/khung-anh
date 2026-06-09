import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isAuthenticated } from "@/lib/auth";
import { getPhotosDir } from "@/lib/utils";
import fs from "fs/promises";
import path from "path";

// Cache directory size for 60 seconds to avoid blocking every request
let dirSizeCache: { bytes: number; at: number } | null = null;

async function getDirSize(dir: string): Promise<number> {
  if (dirSizeCache && Date.now() - dirSizeCache.at < 60_000) {
    return dirSizeCache.bytes;
  }
  let total = 0;
  async function walk(d: string) {
    const entries = await fs.readdir(d, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else {
        const stat = await fs.stat(full).catch(() => null);
        if (stat) total += stat.size;
      }
    }
  }
  await walk(dir);
  dirSizeCache = { bytes: total, at: Date.now() };
  return total;
}

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const onlineThreshold = new Date(Date.now() - 45_000);

  const [albumCount, photoCount, deviceCount, onlineCount] = await Promise.all([
    prisma.album.count(),
    prisma.photo.count(),
    prisma.device.count(),
    prisma.device.count({ where: { lastSeenAt: { gte: onlineThreshold } } }),
  ]);

  const photosDir = getPhotosDir();
  const [photosDirSize, writeable] = await Promise.all([
    getDirSize(photosDir).catch(() => 0),
    fs.access(photosDir, fs.constants.W_OK).then(() => true).catch(() => false),
  ]);

  // Resolve DB path from DATABASE_URL env
  const rawDbUrl = process.env.DATABASE_URL || "file:./data/app.db";
  const dbRelPath = rawDbUrl.replace(/^file:/, "");
  const dbAbsPath = path.isAbsolute(dbRelPath)
    ? dbRelPath
    : path.resolve(/*turbopackIgnore: true*/ process.cwd(), dbRelPath);
  const dbStat = await fs.stat(dbAbsPath).catch(() => null);

  return NextResponse.json({
    albums: albumCount,
    photos: photoCount,
    devices: { total: deviceCount, online: onlineCount },
    storage: {
      dbSizeBytes: dbStat?.size ?? 0,
      photosDirSizeBytes: photosDirSize,
      writeable,
    },
    serverTime: new Date().toISOString(),
  });
}
