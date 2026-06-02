import fs from "fs/promises";
import path from "path";
import { PrismaClient } from "@prisma/client";
import sharp from "sharp";

const prisma = new PrismaClient();
const photosDir = path.resolve(process.env.PHOTOS_DIR || path.join(process.cwd(), "data", "photos"));

function resolveStoredPath(relativePath) {
  const resolvedPath = path.resolve(photosDir, relativePath);
  if (resolvedPath !== photosDir && !resolvedPath.startsWith(`${photosDir}${path.sep}`)) {
    throw new Error("Invalid photo path");
  }
  return resolvedPath;
}

async function main() {
  const photos = await prisma.photo.findMany({ where: { thumbnailPath: null } });
  let generated = 0;
  let skipped = 0;

  for (const photo of photos) {
    const originalPath = resolveStoredPath(photo.filePath || path.join(photo.albumId, photo.filename));
    const thumbnailPath = path.join(photo.albumId, "thumbs", `${path.parse(photo.filename).name}.webp`);
    const outputPath = resolveStoredPath(thumbnailPath);

    try {
      await fs.mkdir(path.dirname(outputPath), { recursive: true });
      await sharp(originalPath)
        .rotate()
        .resize({ width: 400, height: 400, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(outputPath);
      await prisma.photo.update({ where: { id: photo.id }, data: { thumbnailPath } });
      generated++;
    } catch (error) {
      skipped++;
      console.warn(`Skipped ${photo.id}: ${error instanceof Error ? error.message : error}`);
    }
  }

  console.log(`Generated ${generated} thumbnail(s), skipped ${skipped}.`);
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  });
