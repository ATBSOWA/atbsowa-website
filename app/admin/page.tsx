import Link from 'next/link';
import AdminShell from '@/components/AdminShell';
import { requireAdmin } from '@/lib/admin';
import { dataClient } from '@/lib/supabase/data';

export const dynamic = 'force-dynamic';

export default async function Dashboard() {
  const admin = await requireAdmin();
  const db = dataClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ count: memberCount }, { count: activeCount }, { data: tournaments }, { data: recent }, { count: importCount }] =
    await Promise.all([
      db.from('members').select('*', { count: 'exact', head: true }),
      db.from('members').select('*', { count: 'exact', head: true }).eq('status', 'Active'),
      db.from('tournaments').select('*, centres(name)').gte('held_on', today).order('held_on').limit(4),
      db.from('audit_log').select('*').order('at', { ascending: false }).limit(8),
      db.from('import_runs').select('*', { count: 'exact', head: true })
    ]);

  const { count: entryCount } = await db.from('tournament_entries').select('*', { count: 'exact', head: true });

  return (
    <AdminShell email={admin.email} role={admin.role}>
      <h1 className="adm-h1">Dashboard</h1>
      <p className="adm-sub">Season 2027 is seeded from the supplied information. Results, averages and handicap come next.</p>

      <div className="adm-cards">
        <div className="adm-card">
          <div className="n">{memberCount ?? 0}</div>
          <div className="l">Members</div>
        </div>
        <div className="adm-card">
          <div className="n">{activeCount ?? 0}</div>
          <div className="l">Active members</div>
        </div>
        <div className="adm-card">
          <div className="n">{entryCount ?? 0}</div>
          <div className="l">Tournament entries</div>
        </div>
        <div className="adm-card">
          <div className="n">{importCount ?? 0}</div>
          <div className="l">Workbook imports</div>
        </div>
      </div>

      <div className="panel">
        <h2>Next rounds</h2>
        <table className="t">
          <thead>
            <tr>
              <th>Round</th>
              <th>Date</th>
              <th>Venue</th>
              <th>Status</th>
              <th className="r">Entry</th>
            </tr>
          </thead>
          <tbody>
            {(tournaments ?? []).map((t: any) => (
              <tr key={t.id}>
                <td>
                  <b>{t.code}</b> {t.name}
                </td>
                <td>{new Date(t.held_on + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                <td>{t.centres?.name ?? t.venue_note ?? 'TBC'}</td>
                <td>
                  <span className="pill off">{t.status}</span>
                </td>
                <td className="r">{t.entry_fee_cents ? '$' + (t.entry_fee_cents / 100).toFixed(2) : t.fee_note ?? 'TBC'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <h2>Recent activity</h2>
        {(recent ?? []).length === 0 ? (
          <p className="note">Nothing logged yet.</p>
        ) : (
          <table className="t">
            <tbody>
              {(recent ?? []).map((r: any) => (
                <tr key={r.id}>
                  <td style={{ width: 150, color: '#5C6B7A' }}>
                    {new Date(r.at).toLocaleString('en-AU', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                  </td>
                  <td>{r.action}</td>
                  <td style={{ color: '#5C6B7A' }}>{r.actor_email}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="note">
        Members are imported from the committee workbook: <Link href="/admin/import">upload it here</Link>. Nothing is
        written until the preview is confirmed.
      </p>
    </AdminShell>
  );
}
