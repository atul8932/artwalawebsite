import { revalidatePath } from 'next/cache';
import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { db } from '@/lib/database/prisma';
import {
  applyCollectionOp,
  bulkCreateArtworks,
  collectionRequestSchema,
  reorderCollection,
} from '@/features/admin/mutations';

export const GET = adminRoute('content:manage', async () => {
  const [testimonials, artworks, mentors] = await Promise.all([
    db().testimonial.findMany({ orderBy: { sortOrder: 'asc' } }),
    db().studentArtwork.findMany({ orderBy: [{ kind: 'asc' }, { sortOrder: 'asc' }] }),
    db().mentor.findMany({ orderBy: { sortOrder: 'asc' } }),
  ]);
  return ok({ testimonials, artworks, mentors });
});

/** create / update / delete one item, reorder a list, or add many artworks at once. */
export const POST = adminRoute(
  'content:manage',
  async (req, { admin }) => {
    const op = await parseJson(req, collectionRequestSchema, 256_000);
    const r =
      op.action === 'reorder'
        ? await reorderCollection(op, admin)
        : op.action === 'bulkCreate'
          ? await bulkCreateArtworks(op, admin)
          : await applyCollectionOp(op, admin);
    revalidatePath('/');
    return ok(r);
  },
  { mutating: true },
);
