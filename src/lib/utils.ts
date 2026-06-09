import path from "path";
import fs from "fs";

export function getPhotosDir(): string {
  // Docker: /app/data/photos, dev: <cwd>/data/photos
  const base = process.env.PHOTOS_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "photos");
  if (!fs.existsSync(base)) {
    fs.mkdirSync(base, { recursive: true });
  }
  return base;
}

export function generateSlug(length: number = 12): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";
  const bytes = new Uint8Array(length);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  for (let i = 0; i < length; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

/**
 * Convert a string (including Vietnamese) to URL-safe slug.
 * Example: "Phòng Khách" -> "phong-khach"
 */
export function slugify(text: string): string {
  const map: Record<string, string> = {
    à: "a", á: "a", ả: "a", ã: "a", ạ: "a",
    ă: "a", ằ: "a", ắ: "a", ẳ: "a", ẵ: "a", ặ: "a",
    â: "a", ầ: "a", ấ: "a", ẩ: "a", ẫ: "a", ậ: "a",
    è: "e", é: "e", ẻ: "e", ẽ: "e", ẹ: "e",
    ê: "e", ề: "e", ế: "e", ể: "e", ễ: "e", ệ: "e",
    ì: "i", í: "i", ỉ: "i", ĩ: "i", ị: "i",
    ò: "o", ó: "o", ỏ: "o", õ: "o", ọ: "o",
    ô: "o", ồ: "o", ố: "o", ổ: "o", ỗ: "o", ộ: "o",
    ơ: "o", ờ: "o", ớ: "o", ở: "o", ỡ: "o", ợ: "o",
    ù: "u", ú: "u", ủ: "u", ũ: "u", ụ: "u",
    ư: "u", ừ: "u", ứ: "u", ử: "u", ữ: "u", ự: "u",
    ỳ: "y", ý: "y", ỷ: "y", ỹ: "y", ỵ: "y",
    đ: "d",
    À: "A", Á: "A", Ả: "A", Ã: "A", Ạ: "A",
    Ă: "A", Ằ: "A", Ắ: "A", Ẳ: "A", Ẵ: "A", Ặ: "A",
    Â: "A", Ầ: "A", Ấ: "A", Ẩ: "A", Ẫ: "A", Ậ: "A",
    È: "E", É: "E", Ẻ: "E", Ẽ: "E", Ẹ: "E",
    Ê: "E", Ề: "E", Ế: "E", Ể: "E", Ễ: "E", Ệ: "E",
    Ì: "I", Í: "I", Ỉ: "I", Ĩ: "I", Ị: "I",
    Ò: "O", Ó: "O", Ỏ: "O", Õ: "O", Ọ: "O",
    Ô: "O", Ồ: "O", Ố: "O", Ổ: "O", Ỗ: "O", Ộ: "O",
    Ơ: "O", Ờ: "O", Ớ: "O", Ở: "O", Ỡ: "O", Ợ: "O",
    Ù: "U", Ú: "U", Ủ: "U", Ũ: "U", Ụ: "U",
    Ư: "U", Ừ: "U", Ứ: "U", Ử: "U", Ữ: "U", Ự: "U",
    Ỳ: "Y", Ý: "Y", Ỷ: "Y", Ỹ: "Y", Ỵ: "Y",
    Đ: "D",
  };
  return text
    .split("")
    .map((ch) => map[ch] || ch)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

/**
 * Validate slug format: lowercase letters, numbers, hyphens, 2-60 chars.
 */
export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{0,58}[a-z0-9]$/.test(slug) || /^[a-z0-9]{1,2}$/.test(slug);
}
