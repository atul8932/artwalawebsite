/**
 * Identify uploads by their actual bytes ("magic numbers"), never by the file name or the browser's
 * claimed MIME type, and read image dimensions from the header. Only these formats are accepted.
 */
export type DetectedType = { kind: 'IMAGE' | 'VIDEO'; mime: string; ext: string };

const ascii = (b: Uint8Array, start: number, len: number) =>
  String.fromCharCode(...b.subarray(start, start + len));

export function detectFileType(b: Uint8Array): DetectedType | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return { kind: 'IMAGE', mime: 'image/jpeg', ext: 'jpg' };
  if (b[0] === 0x89 && ascii(b, 1, 3) === 'PNG') return { kind: 'IMAGE', mime: 'image/png', ext: 'png' };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP')
    return { kind: 'IMAGE', mime: 'image/webp', ext: 'webp' };
  if (ascii(b, 0, 4) === 'GIF8') return { kind: 'IMAGE', mime: 'image/gif', ext: 'gif' };
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3)
    return { kind: 'VIDEO', mime: 'video/webm', ext: 'webm' };
  if (ascii(b, 4, 4) === 'ftyp') {
    const brand = ascii(b, 8, 4);
    if (brand === 'avif' || brand === 'avis') return { kind: 'IMAGE', mime: 'image/avif', ext: 'avif' };
    if (brand === 'qt  ') return { kind: 'VIDEO', mime: 'video/quicktime', ext: 'mov' };
    if (/^(isom|iso[2-9]|mp41|mp42|avc1|M4V |dash|MSNV|3gp\d|3g2\w)$/.test(brand))
      return { kind: 'VIDEO', mime: 'video/mp4', ext: 'mp4' };
  }
  return null; // SVG, HTML, PDF, executables… are all rejected
}

/** Width/height for PNG, JPEG, GIF and WebP (VP8/VP8L/VP8X). Returns null when unknown. */
export function imageSize(b: Uint8Array, mime: string): { width: number; height: number } | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    if (mime === 'image/png') return { width: dv.getUint32(16), height: dv.getUint32(20) };
    if (mime === 'image/gif') return { width: dv.getUint16(6, true), height: dv.getUint16(8, true) };
    if (mime === 'image/webp') {
      const chunk = ascii(b, 12, 4);
      if (chunk === 'VP8 ')
        return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff };
      if (chunk === 'VP8L') {
        const bits = dv.getUint32(21, true);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
      if (chunk === 'VP8X')
        return {
          width: 1 + (b[24]! | (b[25]! << 8) | (b[26]! << 16)),
          height: 1 + (b[27]! | (b[28]! << 8) | (b[29]! << 16)),
        };
    }
    if (mime === 'image/jpeg') {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) return null;
        const marker = b[i + 1]!;
        const len = dv.getUint16(i + 2);
        // SOF0..SOF15 except DHT(C4), JPG(C8), DAC(CC)
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
          return { height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) };
        i += 2 + len;
      }
    }
  } catch {
    /* truncated header */
  }
  return null;
}
