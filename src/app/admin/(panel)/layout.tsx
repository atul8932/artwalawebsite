import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import { LogoutButton } from '@/components/admin/ActionButton';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdminPage('dashboard:view');
  const links = [
    { href: '/admin', label: 'Dashboard', perm: 'dashboard:view' as const },
    { href: '/admin/students', label: 'Students', perm: 'students:view' as const },
    { href: '/admin/leads', label: 'Leads', perm: 'leads:view' as const },
    { href: '/admin/payments', label: 'Payments', perm: 'payments:view' as const },
    { href: '/admin/batches', label: 'Batches', perm: 'batches:view' as const },
    { href: '/admin/content', label: 'Content', perm: 'content:manage' as const },
    { href: '/admin/media', label: 'Photos & videos', perm: 'content:manage' as const },
    { href: '/admin/settings', label: 'Settings', perm: 'security:manage' as const },
  ].filter((l) => hasPermission(admin.role, l.perm));
  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <strong style={{ fontFamily: 'var(--display)', padding: '4px 12px 10px' }}>
          <span
            style={{
              background: 'var(--amber)',
              color: 'var(--purple)',
              borderRadius: 6,
              padding: '1px 6px',
            }}
          >
            ART
          </span>{' '}
          WALA
        </strong>
        {links.map((l) => (
          <Link key={l.href} href={l.href}>
            {l.label}
          </Link>
        ))}
        <Link href="/admin/security">Security</Link>
        <div className="who">
          {admin.name} · {admin.role}
          <br />
          <LogoutButton />
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  );
}
