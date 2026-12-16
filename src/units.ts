/**
 * Traffic units. The API speaks INTEGER BYTES everywhere (`traffic_limit`,
 * `used_traffic`, analytics bandwidth). A gigabyte is 10^9 bytes, never 1024^3.
 */

/** Gigabytes to bytes (decimal: 1 GB = 1_000_000_000 bytes). */
export function gb(n: number): number {
  return Math.round(n * 1e9);
}

/** Megabytes to bytes (decimal: 1 MB = 1_000_000 bytes). */
export function mb(n: number): number {
  return Math.round(n * 1e6);
}

/** Bytes to gigabytes (decimal), as a float. */
export function toGb(bytes: number): number {
  return bytes / 1e9;
}
