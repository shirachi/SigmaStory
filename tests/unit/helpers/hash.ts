/**
 * A small, dependency-free 64-bit digest (two independent 32-bit streams) for fingerprints and traces.
 * It hashes integers only: round a float with `num(value, scale)` before it goes in, so the digest does not
 * depend on the last bits of a double.
 */
export class Hasher {
  private a = 0x811c9dc5 | 0; // FNV-1a over the four bytes of each integer
  private b = 0x2f0b4a13 | 0; // murmur3-style block mix

  /** Any number, truncated to a signed 32-bit integer. */
  int(value: number): this {
    const v = value | 0;
    let a = this.a;
    a = Math.imul(a ^ (v & 0xff), 0x01000193);
    a = Math.imul(a ^ ((v >>> 8) & 0xff), 0x01000193);
    a = Math.imul(a ^ ((v >>> 16) & 0xff), 0x01000193);
    a = Math.imul(a ^ (v >>> 24), 0x01000193);
    this.a = a;
    let k = Math.imul(v, 0xcc9e2d51 | 0);
    k = (k << 15) | (k >>> 17);
    k = Math.imul(k, 0x1b873593);
    let b = this.b ^ k;
    b = (b << 13) | (b >>> 19);
    this.b = (Math.imul(b, 5) + 0xe6546b64) | 0;
    return this;
  }

  /** A float rounded to 1/scale. NaN and the infinities hash as their own markers. */
  num(value: number, scale = 1000): this {
    if (Number.isNaN(value)) return this.int(0x7fc00001);
    if (!Number.isFinite(value)) return this.int(value > 0 ? 0x7f800001 : 0x7f800002);
    const scaled = Math.round(value * scale);
    // Keep values beyond 32 bits distinct instead of letting `| 0` fold them.
    return this.int(scaled).int(Math.floor(scaled / 4294967296));
  }

  bool(value: unknown): this {
    return this.int(value ? 1 : 2);
  }

  /** A string (or `undefined`, which hashes differently from the empty string). */
  str(value: string | undefined | null): this {
    if (value === undefined || value === null) return this.int(-1);
    this.int(value.length);
    for (let i = 0; i < value.length; i++) this.int(value.charCodeAt(i));
    return this;
  }

  /** 16 hex digits. */
  hex(): string {
    const part = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
    let b = this.b;
    b ^= b >>> 16;
    b = Math.imul(b, 0x85ebca6b | 0);
    b ^= b >>> 13;
    b = Math.imul(b, 0xc2b2ae35 | 0);
    b ^= b >>> 16;
    return part(this.a) + part(b);
  }
}

/** Digest of a list of strings in the given order. */
export function hashLines(lines: readonly string[]): string {
  const hasher = new Hasher();
  hasher.int(lines.length);
  for (const line of lines) hasher.str(line);
  return hasher.hex();
}

/** Rounds to a fixed number of decimals and drops negative zero, for readable pinned digests. */
export function round(value: number, decimals = 2): number {
  const scale = 10 ** decimals;
  const rounded = Math.round(value * scale) / scale;
  return rounded === 0 ? 0 : rounded;
}
