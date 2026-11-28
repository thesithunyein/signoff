// Canonical JSON + SHA-256, identical in browser, server and scripts/verify-escrow.mjs.
// Uses Web Crypto, which exists in browsers and in Node 20+.

export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const hashJson = (value: unknown) => sha256Hex(canonical(value));

export function hexToBytes(hex: string): number[] {
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("expected 32-byte hex");
  const out: number[] = [];
  for (let i = 0; i < 64; i += 2) out.push(parseInt(hex.slice(i, i + 2), 16));
  return out;
}

export const bytesToHex = (bytes: ArrayLike<number>) =>
  Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
