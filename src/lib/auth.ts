import { cookies } from "next/headers";
import crypto from "crypto";

const SESSION_COOKIE = "admin_session";
const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // 7 days

function hmac(data: string): string {
  const secret = process.env.ADMIN_SESSION_SECRET ||
    process.env.ADMIN_PASSWORD ||
    (process.env.NODE_ENV === "production" ? "" : "dev-session-secret");
  if (!secret) throw new Error("ADMIN_SESSION_SECRET or ADMIN_PASSWORD must be configured");
  return crypto.createHmac("sha256", secret).update(data).digest("hex");
}

export function createSessionToken(username: string): string {
  const payload = `${username}:${Date.now()}`;
  const signature = hmac(payload);
  return `${Buffer.from(payload).toString("base64")}.${signature}`;
}

export function verifySessionToken(token: string): boolean {
  try {
    const [payloadB64, signature] = token.split(".");
    if (!payloadB64 || !signature) return false;
    const payload = Buffer.from(payloadB64, "base64").toString();
    const timestamp = Number(payload.slice(payload.lastIndexOf(":") + 1));
    if (!Number.isFinite(timestamp) || Date.now() - timestamp > SESSION_MAX_AGE * 1000) return false;
    const expected = hmac(payload);
    const signatureBuffer = Buffer.from(signature, "hex");
    const expectedBuffer = Buffer.from(expected, "hex");
    return signatureBuffer.length === expectedBuffer.length &&
      crypto.timingSafeEqual(signatureBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

export async function setSessionCookie(token: string) {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.ADMIN_COOKIE_SECURE === "true",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function isAuthenticated(): Promise<boolean> {
  const token = await getSessionToken();
  if (!token) return false;
  return verifySessionToken(token);
}
