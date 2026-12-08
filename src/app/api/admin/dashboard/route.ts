import { ok } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { dashboardStats } from '@/features/admin/queries';

export const GET = adminRoute('dashboard:view', async () => ok(await dashboardStats()));
