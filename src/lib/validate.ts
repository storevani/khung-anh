const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
];
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"];
const HEIC_EXTENSIONS = [".heic", ".heif"];

export function getFileExtension(filename: string): string {
  return "." + filename.split(".").pop()?.toLowerCase();
}

export function isHeicExtension(filename: string): boolean {
  return HEIC_EXTENSIONS.includes(getFileExtension(filename));
}

export function isAllowedImageType(filename: string, mimeType: string): boolean {
  const ext = getFileExtension(filename);
  const normalizedMimeType = mimeType.toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext)) return false;
  if (normalizedMimeType === "application/octet-stream") return isHeicExtension(filename);
  return ALLOWED_MIME_TYPES.includes(normalizedMimeType);
}

export function getMaxUploadBytes(): number {
  const mb = parseInt(process.env.MAX_UPLOAD_MB || "20", 10);
  return mb * 1024 * 1024;
}

export function isBlockedFileType(filename: string): boolean {
  const blocked = [".svg", ".html", ".htm", ".js", ".ts", ".jsx", ".tsx", ".sh", ".bat", ".exe", ".php", ".py", ".rb"];
  return blocked.includes(getFileExtension(filename));
}
