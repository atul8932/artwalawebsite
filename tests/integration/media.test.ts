/** Media library: local uploads, serving (with Range), "where is it used", safe delete, reorder and bulk add. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { NextRequest } from 'next/server';

const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => void jar.set(n, v),
    delete: (n: string) => void jar.delete(n),
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));

import { db } from '@/lib/database/prisma';
import { memoryKV, __setKV } from '@/lib/redis';
import { hashPassword } from '@/lib/auth/password';
import { __resetEnvCache } from '@/config/env';
import { body, ctx, req, resetDb } from '../helpers/db';
import { POST as login } from '@/app/api/admin/auth/login/route';
import { GET as listMediaApi, POST as uploadApi } from '@/app/api/admin/media/route';
import { DELETE as deleteApi, PATCH as patchApi } from '@/app/api/admin/media/[id]/route';
import { PATCH as contentPatch } from '@/app/api/admin/content/route';
import { POST as collections } from '@/app/api/admin/content/collections/route';
import { GET as serveMedia } from '@/app/media/[...path]/route';
import { loadPublishedArtworks } from '@/features/content/service';
import { png } from '../helpers/media-bytes';

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'artwala-media-'));
  process.env.MEDIA_LOCAL_DIR = dir;
  __resetEnvCache();
});
afterAll(async () => {
  delete process.env.MEDIA_LOCAL_DIR;
  __resetEnvCache();
  await rm(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  jar.clear();
  memoryKV().clear();
  __setKV(memoryKV());
  await resetDb();
  await db().adminUser.create({
    data: {
      email: 'owner@artwala.test',
      name: 'Owner',
      role: 'OWNER',
      passwordHash: await hashPassword('correct horse battery'),
    },
  });
  expect(
    (
      await login(
        req('/api/admin/auth/login', {
          body: { email: 'owner@artwala.test', password: 'correct horse battery' },
        }),
        ctx(),
      )
    ).status,
  ).toBe(200);
});

function upload(bytes: Uint8Array<ArrayBuffer>, name: string, kind = 'image') {
  const fd = new FormData();
  fd.append('file', new File([new Uint8Array(bytes)], name));
  fd.append('kind', kind);
  return uploadApi(
    new NextRequest('http://localhost:3000/api/admin/media', {
      method: 'POST',
      body: fd,
      headers: { origin: 'http://localhost:3000', host: 'localhost:3000' },
    }),
    ctx(),
  );
}

describe('media library', () => {
  it('stores a real image under a random name, records size and serves it with Range support', async () => {
    const r = await body(await upload(png(640, 480), 'riya portrait.png'));
    expect(r.status).toBe(201);
    const a = r.json.data;
    expect(a).toMatchObject({
      kind: 'IMAGE',
      mimeType: 'image/png',
      width: 640,
      height: 480,
      originalName: 'riya portrait.png',
    });
    expect(a.url).toMatch(/^\/media\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.png$/);

    const key = a.url.replace('/media/', '').split('/');
    const full = await serveMedia(new Request('http://localhost' + a.url), ctx({ path: key }));
    expect(full.status).toBe(200);
    expect(full.headers.get('content-type')).toBe('image/png');
    expect(full.headers.get('x-content-type-options')).toBe('nosniff');
    const part = await serveMedia(
      new Request('http://localhost' + a.url, { headers: { range: 'bytes=0-7' } }),
      ctx({ path: key }),
    );
    expect(part.status).toBe(206);
    expect(new Uint8Array(await part.arrayBuffer())).toEqual(png().slice(0, 8));
    expect(
      (await serveMedia(new Request('http://x/media/../x.png'), ctx({ path: ['..', '..', 'package.json'] })))
        .status,
    ).toBe(404);
  });

  it('rejects files that are not real images or videos, whatever their name', async () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
    expect((await upload(svg, 'photo.png')).status).toBe(422);
    expect((await upload(png(), 'clip.mp4', 'video')).status).toBe(422); // an image uploaded as a video
    expect(await db().mediaAsset.count()).toBe(0);
  });

  it('shows where a file is used and refuses to delete it until it is removed from the site', async () => {
    const a = (await body(await upload(png(), 'poster.png'))).json.data;
    const patch = await contentPatch(
      req('/api/admin/content', { method: 'PATCH', body: { media: { heroPosterUrl: a.url } } }),
      ctx(),
    );
    expect(patch.status).toBe(200);
    const list = (await body(await listMediaApi(req('/api/admin/media'), ctx()))).json.data;
    expect(list.rows[0].usedIn).toEqual([expect.objectContaining({ label: expect.stringMatching(/hero/i) })]);

    const blocked = await body(
      await deleteApi(req(`/api/admin/media/${a.id}`, { method: 'DELETE' }), ctx({ id: a.id })),
    );
    expect(blocked.status).toBe(409);
    expect(JSON.stringify(blocked.json)).toMatch(/hero/i);

    await contentPatch(
      req('/api/admin/content', { method: 'PATCH', body: { media: { heroPosterUrl: null } } }),
      ctx(),
    );
    expect(
      (await deleteApi(req(`/api/admin/media/${a.id}`, { method: 'DELETE' }), ctx({ id: a.id }))).status,
    ).toBe(200);
    expect(await db().mediaAsset.count()).toBe(0);
    const files = await readdir(dir, { recursive: true });
    expect(files.some((f) => a.url.endsWith(f.split(path.sep).slice(-1)[0]!))).toBe(false); // file removed from disk
  });

  it('edits alt text, and requires same-origin for writes', async () => {
    const a = (await body(await upload(png(), 'x.png'))).json.data;
    const r = await body(
      await patchApi(
        req(`/api/admin/media/${a.id}`, { method: 'PATCH', body: { alt: 'Riya ka portrait' } }),
        ctx({ id: a.id }),
      ),
    );
    expect(r.json.data.alt).toBe('Riya ka portrait');
    const evil = await patchApi(
      req(`/api/admin/media/${a.id}`, {
        method: 'PATCH',
        body: { alt: 'x' },
        headers: { origin: 'https://evil.example' },
      }),
      ctx({ id: a.id }),
    );
    expect(evil.status).toBe(403);
  });

  it('adds many artworks at once and keeps the order chosen in the admin', async () => {
    const urls = [];
    for (const n of ['a', 'b', 'c']) urls.push((await body(await upload(png(), n + '.png'))).json.data.url);
    const item = (name: string, url: string) => ({
      kind: 'MASTERPIECE',
      studentName: name,
      age: null,
      city: null,
      batchLabel: 'Batch 3',
      imageUrl: url,
      beforeImageUrl: null,
      imageAlt: null,
      consentConfirmed: true,
      sortOrder: 0,
      isPublished: true,
    });
    const created = await body(
      await collections(
        req('/api/admin/content/collections', {
          body: { action: 'bulkCreate', collection: 'artworks', items: urls.map((u, i) => item('S' + i, u)) },
        }),
        ctx(),
      ),
    );
    expect(created.status).toBe(200);
    expect(created.json.data.created).toBe(3);
    const ids: string[] = created.json.data.ids;
    expect((await loadPublishedArtworks()).masterpieces.map((m) => m.studentName)).toEqual([
      'S0',
      'S1',
      'S2',
    ]);

    const r = await collections(
      req('/api/admin/content/collections', {
        body: { action: 'reorder', collection: 'artworks', ids: [ids[2], ids[0], ids[1]] },
      }),
      ctx(),
    );
    expect(r.status).toBe(200);
    expect((await loadPublishedArtworks()).masterpieces.map((m) => m.studentName)).toEqual([
      'S2',
      'S0',
      'S1',
    ]);

    // publishing without the student's consent is still refused in bulk
    const bad = await collections(
      req('/api/admin/content/collections', {
        body: {
          action: 'bulkCreate',
          collection: 'artworks',
          items: [{ ...item('X', urls[0]!), consentConfirmed: false }],
        },
      }),
      ctx(),
    );
    expect(bad.status).toBe(422);
  });
});
