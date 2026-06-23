import path from "path";
import { createGzip } from "zlib";
import { createReadStream, createWriteStream } from "fs";
import { mkdir, readdir, stat, writeFile } from "fs/promises";
import { pipeline } from "stream/promises";

const BLOCK_SIZE = 512;

export function getBackupsDir(): string {
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "backups");
}

export function getDataDir(): string {
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "data");
}

function formatOctal(value: number, length: number): Buffer {
  const text = value.toString(8).padStart(length - 1, "0").slice(-(length - 1)) + "\0";
  return Buffer.from(text, "ascii");
}

function writeString(header: Buffer, offset: number, length: number, value: string) {
  header.write(value.slice(0, length), offset, length, "utf8");
}

function tarHeader(name: string, size: number, mtime: Date, type: "file" | "dir"): Buffer {
  const header = Buffer.alloc(BLOCK_SIZE, 0);
  writeString(header, 0, 100, name);
  formatOctal(type === "dir" ? 0o755 : 0o644, 8).copy(header, 100);
  formatOctal(0, 8).copy(header, 108);
  formatOctal(0, 8).copy(header, 116);
  formatOctal(size, 12).copy(header, 124);
  formatOctal(Math.floor(mtime.getTime() / 1000), 12).copy(header, 136);
  header.fill(" ", 148, 156);
  header.write(type === "dir" ? "5" : "0", 156, 1, "ascii");
  writeString(header, 257, 6, "ustar");
  writeString(header, 263, 2, "00");

  let checksum = 0;
  for (const byte of header) checksum += byte;
  formatOctal(checksum, 8).copy(header, 148);
  return header;
}

async function writeEntry(output: NodeJS.WritableStream, absolutePath: string, archiveName: string) {
  const info = await stat(absolutePath);
  const normalizedName = archiveName.replace(/\\/g, "/");

  if (info.isDirectory()) {
    const dirName = normalizedName.endsWith("/") ? normalizedName : `${normalizedName}/`;
    output.write(tarHeader(dirName, 0, info.mtime, "dir"));
    const entries = await readdir(absolutePath, { withFileTypes: true });
    for (const entry of entries) {
      await writeEntry(output, path.join(absolutePath, entry.name), path.posix.join(normalizedName, entry.name));
    }
    return;
  }

  if (!info.isFile()) return;

  output.write(tarHeader(normalizedName, info.size, info.mtime, "file"));
  await pipeline(createReadStream(absolutePath), output, { end: false });
  const padding = (BLOCK_SIZE - (info.size % BLOCK_SIZE)) % BLOCK_SIZE;
  if (padding > 0) output.write(Buffer.alloc(padding));
}

export async function createBackup(): Promise<{ filename: string; path: string; size: number; createdAt: Date }> {
  const dataDir = getDataDir();
  const backupsDir = getBackupsDir();
  await stat(dataDir);
  await mkdir(backupsDir, { recursive: true });

  const now = new Date();
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");
  const filename = `digital-photo-frame-backup-${stamp}.tar.gz`;
  const outputPath = path.join(backupsDir, filename);
  const gzip = createGzip({ level: 9 });
  const output = createWriteStream(outputPath);
  gzip.pipe(output);

  await writeEntry(gzip, dataDir, "data");
  gzip.write(Buffer.alloc(BLOCK_SIZE * 2));
  gzip.end();

  await new Promise<void>((resolve, reject) => {
    output.on("finish", resolve);
    output.on("error", reject);
    gzip.on("error", reject);
  });

  const info = await stat(outputPath);
  return { filename, path: outputPath, size: info.size, createdAt: now };
}

export async function listBackups(): Promise<Array<{ filename: string; size: number; createdAt: string }>> {
  const backupsDir = getBackupsDir();
  await mkdir(backupsDir, { recursive: true });
  const entries = await readdir(backupsDir, { withFileTypes: true });
  const backups = await Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".tar.gz"))
      .map(async (entry) => {
        const info = await stat(path.join(backupsDir, entry.name));
        return {
          filename: entry.name,
          size: info.size,
          createdAt: info.mtime.toISOString(),
        };
      })
  );
  return backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
