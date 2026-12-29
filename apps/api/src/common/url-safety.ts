import dns from 'node:dns/promises';
import net from 'node:net';
import { BadRequestException } from '@nestjs/common';

export function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const low = ip.toLowerCase();
    return low === '::1' || low === '::' || low.startsWith('fe80:') || low.startsWith('fc') || low.startsWith('fd');
  }
  return true;
}

export function isLocalConnectorsAllowed(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.ALLOW_LOCAL_CONNECTORS === 'true';
}

export interface UrlSafetyOptions {
  /** Allow loopback/local targets ONLY when explicitly opt-in in non-production dev environments. */
  allowLocalDev?: boolean;
}

/** Validates URL syntax, protocol (http/https), and rejects local/private hostnames unless explicitly allowed in dev. */
export function parseSafeHttpUrl(urlStr: string, options?: UrlSafetyOptions): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlStr.trim());
  } catch {
    throw new BadRequestException('Invalid URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BadRequestException('Only http(s) URLs are supported');
  }

  const allowLocal = Boolean(options?.allowLocalDev && isLocalConnectorsAllowed());
  const host = parsed.hostname.toLowerCase();
  if (!allowLocal && (host === 'localhost' || host.endsWith('.local') || (net.isIP(host) && isPrivateIp(host)))) {
    throw new BadRequestException('Private or local network URLs cannot be accessed');
  }
  return parsed;
}

/** Performs DNS resolution and enforces private-IP SSRF protection. Throws BadRequestException on restricted IP. */
export async function assertSafeResolvedHost(hostname: string, options?: UrlSafetyOptions): Promise<void> {
  const allowLocal = Boolean(options?.allowLocalDev && isLocalConnectorsAllowed());
  if (allowLocal) return;

  const records = await dns.lookup(hostname.toLowerCase(), { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new BadRequestException('Target host resolves to a restricted network address');
  }
}
