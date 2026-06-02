import crypto from "crypto";

const PAIRING_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const PAIRING_TTL_MS = 10 * 60 * 1000;

export function generatePairingCode(length: number = 6): string {
  const bytes = crypto.randomBytes(length);
  return Array.from(bytes, (byte) => PAIRING_CHARS[byte % PAIRING_CHARS.length]).join("");
}

export function normalizePairingCode(value: unknown): string {
  return typeof value === "string" ? value.trim().toUpperCase().replace(/\s+/g, "") : "";
}

export function isValidPairingCode(value: string): boolean {
  return new RegExp(`^[${PAIRING_CHARS}]{6}$`).test(value);
}
