import { ProxyHatError } from "../errors.js";

/**
 * Encode one value for use as a URL path segment. `../x` or `a/b` can never
 * escape the segment, and "", "." and ".." (which URL parsing would collapse)
 * are rejected.
 */
export function seg(value: string | number): string {
  const s = String(value);
  if (s === "" || s === "." || s === "..") {
    throw new ProxyHatError(`Invalid path parameter: "${s}"`);
  }
  return encodeURIComponent(s);
}
