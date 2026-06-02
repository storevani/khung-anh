export const IMAGE_FITS = ["contain", "cover", "blur-background"] as const;

export type ImageFit = (typeof IMAGE_FITS)[number];

export function isValidImageFit(value: unknown): value is ImageFit {
  return typeof value === "string" && IMAGE_FITS.includes(value as ImageFit);
}
