import { describe, expect, it } from 'vitest';
import { detectFileType, imageSize } from '@/lib/media/file-type';
import { mediaUrlSchema } from '@/lib/media/url';
import { png } from '../helpers/media-bytes';

const jpeg = () => {
  // SOI, APP0 (len 4), SOF0 (h=50, w=80)
  return new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0, 0, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x32, 0x00, 0x50, 3,
  ]);
};
const mp4 = () => new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0]);

describe('file type detection (by content, not by name)', () => {
  it('recognises real images and videos', () => {
    expect(detectFileType(png())).toMatchObject({ kind: 'IMAGE', mime: 'image/png', ext: 'png' });
    expect(detectFileType(jpeg())).toMatchObject({ kind: 'IMAGE', ext: 'jpg' });
    expect(detectFileType(mp4())).toMatchObject({ kind: 'VIDEO', ext: 'mp4' });
    expect(detectFileType(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]))).toMatchObject({
      kind: 'VIDEO',
      ext: 'webm',
    });
  });
  it('rejects SVG, HTML, scripts and unknown bytes', () => {
    const t = (s: string) => detectFileType(new TextEncoder().encode(s));
    expect(t('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')).toBeNull();
    expect(t('<!doctype html><html></html>')).toBeNull();
    expect(t('#!/bin/sh\nrm -rf /')).toBeNull();
    expect(detectFileType(new Uint8Array([1, 2, 3]))).toBeNull();
  });
  it('reads image dimensions', () => {
    expect(imageSize(png(640, 480), 'image/png')).toEqual({ width: 640, height: 480 });
    expect(imageSize(jpeg(), 'image/jpeg')).toEqual({ width: 80, height: 50 });
  });
});

describe('media URL validation', () => {
  const ok = (u: string) => mediaUrlSchema.safeParse(u).success;
  it('accepts https links and files from this site’s /media folder', () => {
    expect(ok('https://youtu.be/abc123')).toBe(true);
    expect(ok('/media/2026/12/4f1c.webp')).toBe(true);
  });
  it('rejects http, javascript:, data: and path traversal', () => {
    expect(ok('http://example.com/a.jpg')).toBe(false);
    expect(ok('javascript:alert(1)')).toBe(false);
    expect(ok('data:image/png;base64,AAAA')).toBe(false);
    expect(ok('/media/../.env')).toBe(false);
    expect(ok('/etc/passwd')).toBe(false);
  });
});
