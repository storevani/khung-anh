const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

export function isAllowedImageType(filename: string, mimeType: string): boolean {
  const ext = "." + filename.split(".").pop()?.toLowerCase();
  return ALLOWED_MIME_TYPES.includes(mimeType) && ALLOWED_EXTENSIONS.includes(ext);
}

export function getMaxUploadBytes(): number {
  const mb = parseInt(process.env.MAX_UPLOAD_MB || "20", 10);
  return mb * 1024 * 1024;
}

export function isBlockedFileType(filename: string): boolean {
  const blocked = [".svg", ".html", ".htm", ".js", ".ts", ".jsx", ".tsx", ".sh", ".bat", ".exe", ".php", ".py", ".rb"];
  const ext = "." + filename.split(".").pop()?.toLowerCase();
  return blocked.includes(ext);
}