import Link from 'next/link';
import { signOut } from '@/app/admin/actions';

export default function AdminShell({
  email,
  role,
  children
}: {
  email: string;
  role: string;
  children: React.ReactNode;
}) {
  return (
    <div className="adm">
      <div className="adm-bar">
        <div className="wrap">
          <div className="brand">
            ATBSOWA <span>admin</span>
          </div>
          <nav>
            <Link href="/admin">Dashboard</Link>
            <Link href="/admin/members">Members</Link>
            <Link href="/admin/tournaments">Tournaments</Link>
            <Link href="/admin/import">Workbook import</Link>
            <Link href="/admin/users">Admin users</Link>
            <Link href="/admin/audit">Audit log</Link>
            <Link href="/" target="_blank">
              View site
            </Link>
          </nav>
          <form action={signOut}>
            <button className="btn-sm" style={{ background: 'transparent', color: '#fff', borderColor: '#5C7A99' }} type="submit">
              Sign out
            </button>
          </form>
        </div>
      </div>
      <div className="adm-main">
        <div className="wrap">
          <div style={{ fontSize: 12.5, color: '#5C6B7A', marginBottom: 18 }}>
            Signed in as <b>{email}</b> · {role.replace('_', ' ')}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
