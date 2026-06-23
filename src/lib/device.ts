export const IMAGE_FITS = ["contain", "cover", "blur-background"] as const;
export const DEVICE_MODES = ["sequential", "random"] as const;
export const WIDGET_POSITIONS = ["top-right", "top-left", "bottom-right", "bottom-left"] as const;

export type ImageFit = (typeof IMAGE_FITS)[number];
export type DeviceMode = (typeof DEVICE_MODES)[number];
export type WidgetPosition = (typeof WIDGET_POSITIONS)[number];

export function isValidImageFit(value: unknown): value is ImageFit {
  return typeof value === "string" && IMAGE_FITS.includes(value as ImageFit);
}

export function isValidDeviceMode(value: unknown): value is DeviceMode {
  return typeof value === "string" && DEVICE_MODES.includes(value as DeviceMode);
}

export function isValidWidgetPosition(value: unknown): value is WidgetPosition {
  return typeof value === "string" && WIDGET_POSITIONS.includes(value as WidgetPosition);
}

export function parseIntervalSeconds(value: unknown, fallback?: number): number | null {
  if (value === undefined || value === null || value === "") return fallback ?? null;
  const parsed = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isInteger(parsed) || parsed < 5 || parsed > 3600) return null;
  return parsed;
}
