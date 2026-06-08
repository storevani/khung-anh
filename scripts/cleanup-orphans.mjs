#!/usr/bin/env node
import fs from "fs/promises";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const photosDir = path.resolve(
  process.env.PHOTOS_DIR || path.join(process.cwd(), "data", "photos")
);
const isDryRun = !process.argv.includes("--delete");

async function walkDir(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkDir(fullPath)));
    } else {
      files.push(fullPath);
    }
  }
  return files;
}

async function main() {
  console.log(`📁 Photos dir: ${photosDir}`);
  console.log(`🔍 Mode: ${isDryRun ? "Dry-run (không xóa)" : "DELETE mode"}\n`);

  // Collect all known file paths from DB
  const photos = await prisma.photo.findMany({
    select: { albumId: true, filename: true, filePath: true, thumbnailPath: true },
  });

  const knownPaths = new Set();
  for (const photo of photos) {
    const originalRel = photo.filePath || path.join(photo.albumId, photo.filename);
    knownPaths.add(path.resolve(photosDir, originalRel.replace(/\\/g, path.sep).replace(/^[\\/]/, "")));
    if (photo.thumbnailPath) {
      knownPaths.add(path.resolve(photosDir, photo.thumbnailPath.replace(/\\/g, path.sep).replace(/^[\\/]/, "")));
    }
  }

  console.log(`📊 DB: ${photos.length} ảnh, ${knownPaths.size} file paths được biết.`);

  // Walk filesystem
  let allFiles;
  try {
    allFiles = await walkDir(photosDir);
  } catch {
    console.error(`❌ Không đọc được thư mục: ${photosDir}`);
    process.exit(1);
  }

  const orphans = allFiles.filter((f) => !knownPaths.has(f));

  if (orphans.length === 0) {
    console.log("✅ Không có file mồ côi nào.");
    return;
  }

  let totalSize = 0;
  console.log(`\n⚠️  Tìm thấy ${orphans.length} file mồ côi:`);
  for (const file of orphans) {
    const rel = path.relative(photosDir, file);
    const stat = await fs.stat(file).catch(() => null);
    const size = stat?.size ?? 0;
    totalSize += size;
    const sizeStr = size > 0 ? `(${(size / 1024).toFixed(1)} KB)` : "";
    console.log(`  ${rel} ${sizeStr}`);
  }
  console.log(`\n  Tổng: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);

  if (isDryRun) {
    console.log(`\n💡 Dry-run mode. Chạy với --delete để xóa thật.`);
    console.log(`   node scripts/cleanup-orphans.mjs --delete`);
  } else {
    console.log(`\n🗑️  Đang xóa...`);
    let deleted = 0;
    let errors = 0;
    for (const file of orphans) {
      try {
        await fs.unlink(file);
        deleted++;
      } catch (e) {
        console.error(`  Lỗi khi xóa ${file}: ${e.message}`);
        errors++;
      }
    }
    console.log(`\n✅ Đã xóa ${deleted} file${errors > 0 ? `, ${errors} lỗi` : ""}.`);
  }
}

main().finally(() => prisma.$disconnect());
