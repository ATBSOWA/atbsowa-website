import AdminShell from '@/components/AdminShell';
import { requireAdmin } from '@/lib/admin';
import { dataClient } from '@/lib/supabase/data';

export const dynamic = 'force-dynamic';

export default async function AuditPage() {
  const admin = await requireAdmin();
  const db = dataClient();
  const { data: rows } = await db.from('audit_log').select('*').order('at', { ascending: false }).limit(150);

  return (
    <AdminShell email={admin.email} role={admin.role}>
      <h1 className="adm-h1">Audit log</h1>
      <p className="adm-sub">Every admin action is recorded here, including imports, member changes and sign-ins.</p>
      <div className="panel">
        <table className="t">
          <thead>
            <tr>
              <th>When</th>
              <th>Who</th>
              <th>Action</th>
              <th>Table</th>
            </tr>
          </thead>
          <tbody>
            {(rows ?? []).map((r: any) => (
              <tr key={r.id}>
                <td style={{ whiteSpace: 'nowrap', color: '#5C6B7A' }}>
                  {new Date(r.at).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                </td>
                <td>{r.actor_email ?? '-'}</td>
                <td>{r.action}</td>
                <td style={{ color: '#5C6B7A' }}>{r.table_name ?? '-'}</td>
              </tr>
            ))}
            {(rows ?? []).length === 0 && (
              <tr>
                <td colSpan={4} className="note">
                  Nothing logged yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
