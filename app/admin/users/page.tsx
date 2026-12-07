import AdminShell from '@/components/AdminShell';
import { requireAdmin } from '@/lib/admin';
import { dataClient } from '@/lib/supabase/data';
import { sendPasswordReset } from '@/app/admin/actions';

export const dynamic = 'force-dynamic';

export default async function UsersPage({ searchParams }: { searchParams: { ok?: string; error?: string } }) {
  const admin = await requireAdmin();
  const db = dataClient();
  const { data: users } = await db.from('admin_users').select('*').order('granted_at');

  return (
    <AdminShell email={admin.email} role={admin.role}>
      <h1 className="adm-h1">Admin users</h1>
      <p className="adm-sub">
        Committee access is separate from member accounts. Only the custodian of the workbook may change the
        calculations.
      </p>

      {searchParams?.ok === 'reset' && <div className="alert ok">Reset email sent.</div>}
      {searchParams?.error && <div className="alert err">{decodeURIComponent(searchParams.error)}</div>}

      <div className="panel">
        <table className="t">
          <thead>
            <tr>
              <th>Email</th>
              <th>Role</th>
              <th>Workbook</th>
              <th>Last sign in</th>
              <th className="r">Password</th>
            </tr>
          </thead>
          <tbody>
            {(users ?? []).map((u: any) => (
              <tr key={u.id}>
                <td>
                  <b>{u.email}</b>
                </td>
                <td>
                  <span className="pill">{u.role.replace('_', ' ')}</span>
                </td>
                <td>
                  {u.can_edit_workbook ? (
                    <span className="pill ok">Custodian</span>
                  ) : (
                    <span className="pill off">No</span>
                  )}
                </td>
                <td style={{ color: '#5C6B7A' }}>
                  {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleString('en-AU') : 'Never'}
                </td>
                <td className="r">
                  <form action={sendPasswordReset} style={{ display: 'inline' }}>
                    <input type="hidden" name="email" value={u.email} />
                    <button className="btn-sm" type="submit">
                      Send reset link
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h2>Roles</h2>
        <p className="note">
          <b>super admin</b> manages everything including admin users. <b>tournament director</b> runs draws,
          scores and finalising. <b>treasurer</b> sees payments and reads results. <b>read only</b> can look but not
          change. The workbook custodian flag is what allows the source spreadsheet and the calculation rules to be
          changed, and every change is written to the audit log.
        </p>
      </div>
    </AdminShell>
  );
}
