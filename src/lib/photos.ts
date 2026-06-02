import path from "path";
import { getPhotosDir } from "@/lib/utils";

interface StoredPhoto {
  albumId: string;
  filename: string;
  filePath: string | null;
  thumbnailPath: string | null;
}

function resolveStoredPath(relativePath: string): string {
  const photosDir = path.resolve(getPhotosDir());
  const resolvedPath = path.resolve(photosDir, relativePath);

  if (resolvedPath !== photosDir && !resolvedPath.startsWith(`${photosDir}${path.sep}`)) {
    throw new Error("Invalid photo path");
  }

  return resolvedPath;
}

export function getOriginalRelativePath(albumId: string, filename: string): string {
  return path.join(albumId, "original", filename);
}

export function getThumbnailRelativePath(albumId: string, filename: string): string {
  const basename = path.parse(filename).name;
  return path.join(albumId, "thumbs", `${basename}.webp`);
}

export function resolveOriginalPath(photo: StoredPhoto): string {
  return resolveStoredPath(photo.filePath || path.join(photo.albumId, photo.filename));
}

export function resolveThumbnailPath(photo: StoredPhoto): string | null {
  return photo.thumbnailPath ? resolveStoredPath(photo.thumbnailPath) : null;
}

export function resolveRelativePhotoPath(relativePath: string): string {
  return resolveStoredPath(relativePath);
}
