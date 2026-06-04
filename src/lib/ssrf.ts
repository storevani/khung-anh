import dns from "dns/promises";
import http from "http";
import https from "https";
import net from "net";
import type { IncomingMessage } from "http";
import { getMaxUploadBytes, isHeicExtension } from "@/lib/validate";

const ALLOWED_CONTENT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
];
const MAX_REDIRECTS = 5;

function ipv4ToNumber(address: string): number {
  return address.split(".").reduce((result, part) => (result << 8) + Number(part), 0) >>> 0;
}

function isIpv4InRange(address: string, base: string, prefix: number): boolean {
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  return (ipv4ToNumber(address) & mask) === (ipv4ToNumber(base) & mask);
}

export function isBlockedIp(address: string): boolean {
  const normalized = address.toLowerCase().split("%")[0];
  const mappedIpv4 = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (mappedIpv4) return isBlockedIp(mappedIpv4);
  if (net.isIPv4(normalized)) {
    return [
      ["0.0.0.0", 8],
      ["127.0.0.0", 8],
      ["10.0.0.0", 8],
      ["172.16.0.0", 12],
      ["192.168.0.0", 16],
      ["169.254.0.0", 16],
    ].some(([base, prefix]) => isIpv4InRange(normalized, String(base), Number(prefix)));
  }
  if (net.isIPv6(normalized)) {
    return normalized === "::" ||
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      /^fe[89ab]/.test(normalized);
  }
  return true;
}

interface PublicTarget {
  url: URL;
  address: string;
  family: number;
}

async function resolvePublicTarget(value: string): Promise<PublicTarget> {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("URL không hợp lệ");
  }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Chỉ cho phép URL http/https");
  if (url.username || url.password) throw new Error("URL không được chứa thông tin đăng nhập");
  if (url.hostname.toLowerCase() === "localhost") throw new Error("Không cho phép localhost");

  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = net.isIP(hostname)
    ? [{ address: hostname }]
    : await dns.lookup(hostname, { all: true });
  if (addresses.length === 0 || addresses.some(({ address }) => isBlockedIp(address))) {
    throw new Error("URL trỏ tới địa chỉ private hoặc local");
  }
  const selected = addresses[0];
  return { url, address: selected.address, family: "family" in selected ? selected.family : net.isIP(selected.address) };
}

export async function validatePublicUrl(value: string): Promise<URL> {
  return (await resolvePublicTarget(value)).url;
}

async function requestTarget(target: PublicTarget): Promise<IncomingMessage> {
  const client = target.url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const request = client.get(target.url, {
      lookup: ((_hostname: string, options: { all?: boolean }, callback: (...args: unknown[]) => void) => {
        if (options?.all) {
          callback(null, [{ address: target.address, family: target.family }]);
        } else {
          callback(null, target.address, target.family);
        }
      }) as typeof dns.lookup,
    }, resolve);
    const absoluteTimeout = setTimeout(() => request.destroy(new Error("Tải ảnh quá thời gian 10 giây")), 10000);
    request.on("close", () => clearTimeout(absoluteTimeout));
    request.setTimeout(10000, () => request.destroy(new Error("Tải ảnh quá thời gian 10 giây")));
    request.on("error", reject);
  });
}

async function readLimitedBody(response: IncomingMessage, maxBytes: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > maxBytes) {
      response.destroy();
      throw new Error("Ảnh vượt quá giới hạn dung lượng");
    }
    chunks.push(buffer);
  }
  return Buffer.concat(chunks);
}

export async function fetchPublicImage(value: string): Promise<{ buffer: Buffer; contentType: string; finalUrl: string }> {
  let target = await resolvePublicTarget(value);
  for (let redirect = 0; redirect <= MAX_REDIRECTS; redirect++) {
    let response: IncomingMessage;
    try {
      response = await requestTarget(target);
    } catch (error) {
      throw new Error(error instanceof Error ? error.message : "Không thể tải URL");
    }

    const status = Number(response.statusCode || 0);
    if (status >= 300 && status < 400) {
      const location = response.headers.location;
      if (!location) throw new Error("Redirect thiếu địa chỉ đích");
      if (redirect === MAX_REDIRECTS) throw new Error("Quá nhiều redirect");
      response.resume();
      target = await resolvePublicTarget(new URL(location, target.url).toString());
      continue;
    }
    if (status < 200 || status >= 300) {
      response.destroy();
      throw new Error(`HTTP ${status}`);
    }

    const contentType = response.headers["content-type"]?.split(";")[0].trim().toLowerCase() || "";
    const isOctetStreamHeic = contentType === "application/octet-stream" && isHeicExtension(target.url.pathname);
    if (!ALLOWED_CONTENT_TYPES.includes(contentType) && !isOctetStreamHeic) {
      response.destroy();
      throw new Error("Content-Type không phải JPEG, PNG, WebP hoặc HEIC/HEIF");
    }
    const contentLength = Number(response.headers["content-length"] || 0);
    const maxBytes = getMaxUploadBytes();
    if (contentLength > maxBytes) {
      response.destroy();
      throw new Error("Ảnh vượt quá giới hạn dung lượng");
    }

    return {
      buffer: await readLimitedBody(response, maxBytes),
      contentType,
      finalUrl: target.url.toString(),
    };
  }
  throw new Error("Không thể tải URL");
}
