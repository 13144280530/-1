import { createHash, randomUUID } from "node:crypto";

export type DeviceInfo = {
  id: string;
  ipUaHash: string;
  isNew: boolean;
};

export function getDeviceInfo(request: Request): DeviceInfo {
  const cookie = request.headers.get("cookie") ?? "";
  const match = cookie.match(/(?:^|;\s*)lg_device=([A-Za-z0-9-]+)/);
  const id = match?.[1] ?? randomUUID();

  const ip = (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || "local"
  );
  const userAgent = request.headers.get("user-agent") ?? "";
  const ipUaHash = createHash("sha256").update(`${ip}|${userAgent}`).digest("hex").slice(0, 32);

  return { id, ipUaHash, isNew: !match };
}

export function deviceCookie(id: string) {
  return `lg_device=${encodeURIComponent(id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000`;
}

export function withDeviceCookie(response: Response, device: DeviceInfo) {
  if (device.isNew) response.headers.append("Set-Cookie", deviceCookie(device.id));
  return response;
}
