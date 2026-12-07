import AdminShell from '@/components/AdminShell';
import { requireAdmin } from '@/lib/admin';
import { dataClient } from '@/lib/supabase/data';
import { setTournamentStatus } from '@/app/admin/actions';

export const dynamic = 'force-dynamic';
const STATUSES = ['draft', 'drawn', 'locked', 'scored', 'finalised', 'archived'];

export default async function TournamentsPage({ searchParams }: { searchParams: { ok?: string } }) {
  const admin = await requireAdmin();
  const db = dataClient();
  const [{ data: tournaments }, { data: entries }] = await Promise.all([
    db.from('tournaments').select('*, centres(name)').order('held_on'),
    db.from('tournament_entries').select('tournament_id')
  ]);

  const counts: Record<string, number> = {};
  (entries ?? []).forEach((e: any) => {
    counts[e.tournament_id] = (counts[e.tournament_id] || 0) + 1;
  });

  return (
    <AdminShell email={admin.email} role={admin.role}>
      <h1 className="adm-h1">Tournaments</h1>
      <p className="adm-sub">The 2027 season as supplied. Status moves draft → drawn → locked → scored → finalised.</p>
      {searchParams?.ok && <div className="alert ok">Status updated.</div>}

      <div className="panel">
        <table className="t">
          <thead>
            <tr>
              <th>Round</th>
              <th>Date</th>
              <th>Venue</th>
              <th>Format</th>
              <th className="r">Entries</th>
              <th>Status</th>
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
                <td>{t.format}</td>
                <td className="r">{counts[t.id] || 0}</td>
                <td>
                  <form action={setTournamentStatus} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input type="hidden" name="id" value={t.id} />
                    <select className="in" name="status" defaultValue={t.status} style={{ width: 130, padding: '6px 8px' }}>
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button className="btn-sm" type="submit">
                      Set
                    </button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="note">
        Score entry, lane draw, averages and handicap are the next build. The calculation rules are recorded in
        <b> docs/workbook-data-model.md</b> in the repository, taken from the committee workbook.
      </p>
    </AdminShell>
  );
}
